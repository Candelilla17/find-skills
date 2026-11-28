/* Controlador: estado de la vista, eventos y acciones. Es el único que cambia datos. */
(function () {
    'use strict';

    var EXPORT_PREFIX = 'CHARLA1:';
    var EXPORT_AAD = 'charla-export:v1';
    var LIMITS = CharlaStore.LIMITS;

    var app = document.getElementById('app');
    var modalRoot = document.getElementById('modal-root');

    function freshSession() {
        return {
            draftNickname: '',
            error: '',
            roomId: null,
            draft: '',
            sendError: '',
            secretMode: false,
            secretPass: '',
            unlocked: {},
            unlockErrors: {},
            modal: null,
            scrollEnd: false
        };
    }

    var session = freshSession();

    function errorMessage(err) {
        return err && err.message ? err.message : 'Algo salió mal. Inténtalo de nuevo.';
    }

    function field(form, name) {
        var el = form.elements.namedItem(name);
        return el ? String(el.value) : '';
    }

    function clear(node) {
        while (node.firstChild) node.removeChild(node.firstChild);
    }

    function currentRoom() {
        return session.roomId ? CharlaStore.getRoom(session.roomId) : null;
    }

    /* ---------- Render ---------- */
    function render() {
        clear(app);
        var nickname = CharlaStore.nickname();
        var room = currentRoom();

        if (!nickname) {
            session.roomId = null;
            app.appendChild(CharlaUI.welcomeView(session));
        } else if (room) {
            app.appendChild(CharlaUI.roomView(room, {
                nickname: nickname,
                unlocked: session.unlocked,
                unlockErrors: session.unlockErrors,
                secretMode: session.secretMode,
                secretPass: session.secretPass,
                draft: session.draft,
                sendError: session.sendError
            }));
        } else {
            session.roomId = null;
            app.appendChild(CharlaUI.homeView({
                nickname: nickname,
                rooms: CharlaStore.listRooms(),
                stats: CharlaStore.stats()
            }));
        }

        renderModal();

        if (session.scrollEnd) {
            session.scrollEnd = false;
            window.scrollTo(0, document.body.scrollHeight);
        }
    }

    function renderModal() {
        clear(modalRoot);
        var node = CharlaUI.modalView(session.modal, { nickname: CharlaStore.nickname() });
        if (node) modalRoot.appendChild(node);
    }

    /* ---------- Navegación ---------- */
    function openRoom(id) {
        session.roomId = id;
        session.draft = '';
        session.sendError = '';
        session.scrollEnd = true;
        render();
    }

    function goHome() {
        session.roomId = null;
        session.draft = '';
        session.sendError = '';
        session.secretPass = '';
        session.secretMode = false;
        render();
    }

    function closeModal() {
        session.modal = null;
        renderModal();
    }

    /* ---------- Acciones ---------- */
    function completeOnboarding(form) {
        var nick = field(form, 'nickname');
        try {
            CharlaStore.setNickname(nick);
            session.error = '';
            session.draftNickname = '';
            CharlaUI.toast('Bienvenida/o, ' + CharlaStore.nickname());
            render();
        } catch (err) {
            session.error = errorMessage(err);
            session.draftNickname = nick;
            render();
        }
    }

    function createRoomFromForm(form) {
        try {
            var id = CharlaStore.createRoom(field(form, 'name'));
            session.modal = null;
            CharlaUI.toast('Sala creada');
            openRoom(id);
        } catch (err) {
            session.modal.error = errorMessage(err);
            renderModal();
        }
    }

    function finishSend() {
        session.draft = '';
        session.sendError = '';
        session.scrollEnd = true;
        render();
    }

    function sendMessage() {
        var text = session.draft.trim();
        var roomId = session.roomId;
        var author = CharlaStore.nickname();
        if (!text || !roomId) return;

        if (text.length > LIMITS.textMax) {
            session.sendError = 'El mensaje no puede superar ' + LIMITS.textMax + ' caracteres';
            return render();
        }

        if (!session.secretMode) {
            try {
                CharlaStore.addMessage(roomId, { id: CharlaCrypto.randomId(), author: author, at: Date.now(), kind: 'text', text: text });
                finishSend();
            } catch (err) {
                session.sendError = errorMessage(err);
                render();
            }
            return;
        }

        if (session.secretPass.length < LIMITS.passMin) {
            session.sendError = 'La contraseña del mensaje necesita al menos ' + LIMITS.passMin + ' caracteres';
            return render();
        }

        CharlaCrypto.seal(text, session.secretPass, 'msg:' + roomId)
            .then(function (enc) {
                var id = CharlaCrypto.randomId();
                CharlaStore.addMessage(roomId, { id: id, author: author, at: Date.now(), kind: 'secret', enc: enc });
                session.unlocked[id] = text;
                finishSend();
            })
            .catch(function (err) {
                session.sendError = errorMessage(err);
                render();
            });
    }

    function unlockMessage(form) {
        var id = form.getAttribute('data-id');
        var room = currentRoom();
        var message = null;
        if (room) {
            room.messages.some(function (m) {
                if (m.id === id) message = m;
                return message !== null;
            });
        }
        var pass = field(form, 'pass');
        if (!message || message.kind !== 'secret' || !pass) return;

        CharlaCrypto.open(message.enc, pass, 'msg:' + room.id)
            .then(function (text) {
                session.unlocked[id] = text;
                delete session.unlockErrors[id];
                render();
            })
            .catch(function (err) {
                session.unlockErrors[id] = errorMessage(err);
                render();
            });
    }

    function exportCode(form) {
        var pass = field(form, 'pass');
        var pass2 = field(form, 'pass2');
        var roomId = session.modal.roomId;

        if (pass.length < LIMITS.passMin) {
            session.modal.error = 'La contraseña necesita al menos ' + LIMITS.passMin + ' caracteres';
            return renderModal();
        }
        if (pass !== pass2) {
            session.modal.error = 'Las contraseñas no coinciden';
            return renderModal();
        }

        var json = JSON.stringify(CharlaStore.exportPayload(roomId));
        CharlaCrypto.seal(json, pass, EXPORT_AAD)
            .then(function (sealed) {
                if (!session.modal) return;
                session.modal.code = EXPORT_PREFIX + btoa(JSON.stringify(sealed));
                session.modal.error = '';
                renderModal();
            })
            .catch(function (err) {
                if (!session.modal) return;
                session.modal.error = errorMessage(err);
                renderModal();
            });
    }

    function importCode(form) {
        var raw = field(form, 'code').replace(/\s+/g, '');
        var pass = field(form, 'pass');

        if (raw.indexOf(EXPORT_PREFIX) !== 0) {
            session.modal.error = 'El código debe empezar por ' + EXPORT_PREFIX;
            return renderModal();
        }
        if (!pass) {
            session.modal.error = 'Escribe la contraseña del código';
            return renderModal();
        }

        var sealed;
        try {
            sealed = JSON.parse(atob(raw.slice(EXPORT_PREFIX.length)));
        } catch (err) {
            session.modal.error = 'El código está incompleto o dañado';
            return renderModal();
        }

        CharlaCrypto.open(sealed, pass, EXPORT_AAD)
            .then(function (json) {
                var result = CharlaStore.importPayload(JSON.parse(json));
                session.modal = null;
                renderModal();
                var text = result.created
                    ? 'Sala "' + result.name + '" importada con ' + result.added + ' mensajes'
                    : 'Sala "' + result.name + '" actualizada: ' + result.added + ' mensajes nuevos';
                CharlaUI.toast(text);
                render();
            })
            .catch(function (err) {
                if (!session.modal) return;
                session.modal.error = errorMessage(err);
                renderModal();
            });
    }

    function saveNickname(form) {
        try {
            CharlaStore.setNickname(field(form, 'nickname'));
            session.modal = null;
            CharlaUI.toast('Apodo actualizado');
            render();
        } catch (err) {
            session.modal.error = errorMessage(err);
            renderModal();
        }
    }

    function deleteRoom(id) {
        try {
            CharlaStore.deleteRoom(id);
            if (session.roomId === id) session.roomId = null;
            session.modal = null;
            CharlaUI.toast('Sala borrada');
            render();
        } catch (err) {
            CharlaUI.toast(errorMessage(err), 'error');
            render();
        }
    }

    function wipeAll() {
        CharlaStore.wipe();
        session = freshSession();
        CharlaUI.toast('Datos borrados de este dispositivo');
        render();
    }

    function copyText(text, doneMessage) {
        if (window.CharlaNative && typeof window.CharlaNative.copy === 'function') {
            window.CharlaNative.copy(text);
            CharlaUI.toast(doneMessage);
            return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(
                function () { CharlaUI.toast(doneMessage); },
                function () { CharlaUI.toast('No se pudo copiar. Selecciona el código y cópialo.', 'error'); }
            );
            return;
        }
        CharlaUI.toast('No se pudo copiar. Selecciona el código y cópialo.', 'error');
    }

    function shareCode(code) {
        if (window.CharlaNative && typeof window.CharlaNative.share === 'function') {
            window.CharlaNative.share('Sala de Charla', code);
            return;
        }
        copyText(code, 'Código copiado. Pégalo en la app que quieras.');
    }

    /* ---------- Eventos ---------- */
    function onClick(event) {
        var target = event.target;
        if (target.hasAttribute && target.hasAttribute('data-backdrop')) {
            return closeModal();
        }
        var button = target.closest ? target.closest('[data-act]') : null;
        if (!button) return;

        var act = button.getAttribute('data-act');
        var id = button.getAttribute('data-id');

        switch (act) {
            case 'home':
                return goHome();
            case 'open-room':
                return openRoom(id);
            case 'new-room':
                session.modal = { type: 'new-room', error: '' };
                return renderModal();
            case 'import-room':
                session.modal = { type: 'import', error: '' };
                return renderModal();
            case 'open-settings':
                session.modal = { type: 'settings', error: '' };
                return renderModal();
            case 'share-room':
                session.modal = { type: 'export', roomId: session.roomId, code: null, error: '' };
                return renderModal();
            case 'delete-room':
                session.modal = { type: 'confirm-delete', roomId: session.roomId };
                return renderModal();
            case 'confirm-delete':
                return deleteRoom(id);
            case 'toggle-secret':
                session.secretMode = !session.secretMode;
                return render();
            case 'copy-code':
                return copyText(session.modal.code, 'Código copiado');
            case 'share-code':
                return shareCode(session.modal.code);
            case 'close-modal':
                return closeModal();
            case 'confirm-wipe-open':
                session.modal = { type: 'confirm-wipe' };
                return renderModal();
            case 'wipe':
                return wipeAll();
        }
    }

    function onSubmit(event) {
        event.preventDefault();
        var form = event.target;
        var kind = form.getAttribute('data-form');

        switch (kind) {
            case 'onboard':
                return completeOnboarding(form);
            case 'new-room':
                return createRoomFromForm(form);
            case 'send':
                return sendMessage();
            case 'unlock':
                return unlockMessage(form);
            case 'export':
                return exportCode(form);
            case 'import':
                return importCode(form);
            case 'settings':
                return saveNickname(form);
        }
    }

    function onInput(event) {
        var target = event.target;
        var name = target.getAttribute ? target.getAttribute('data-field') : null;
        if (name === 'draft') {
            session.draft = target.value;
            var counter = document.querySelector('.counter');
            if (counter) counter.textContent = target.value.length + ' / ' + LIMITS.textMax;
        } else if (name === 'secretPass') {
            session.secretPass = target.value;
        }
    }

    /* ---------- Puente de Android: el botón atrás ---------- */
    window.charlaBack = function () {
        if (session.modal) {
            closeModal();
            return true;
        }
        if (session.roomId) {
            goHome();
            return true;
        }
        return false;
    };

    window.addEventListener('error', function (event) {
        CharlaUI.toast('Error inesperado: ' + (event.message || 'desconocido'), 'error');
    });

    window.addEventListener('unhandledrejection', function (event) {
        CharlaUI.toast(errorMessage(event.reason), 'error');
    });

    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('input', onInput);

    try {
        CharlaStore.load();
    } catch (err) {
        CharlaUI.toast(errorMessage(err), 'error');
    }
    render();
})();
