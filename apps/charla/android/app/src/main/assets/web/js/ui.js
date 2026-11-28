/* Construcción de pantallas y hojas. Los datos del usuario entran siempre con textContent. */
var CharlaUI = (function () {
    'use strict';

    var NS = 'http://www.w3.org/2000/svg';

    var PATHS = {
        back: ['M19 12H5', 'M12 19l-7-7 7-7'],
        plus: ['M12 5v14', 'M5 12h14'],
        lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'],
        unlock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 7.7-1.5'],
        send: ['M22 2L11 13', 'M22 2l-7 20-4-9-9-4 20-7z'],
        share: ['M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7', 'M16 6l-4-4-4 4', 'M12 2v13'],
        download: ['M12 3v12', 'M7 10l5 5 5-5', 'M5 21h14'],
        trash: ['M3 6h18', 'M8 6V4h8v2', 'M6 6l1 14h10l1-14'],
        settings: ['M4 21v-7', 'M4 10V3', 'M12 21v-9', 'M12 8V3', 'M20 21v-5', 'M20 12V3', 'M1 14h6', 'M9 8h6', 'M17 16h6'],
        chat: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
        copy: ['M9 9h11v11H9z', 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'],
        close: ['M18 6L6 18', 'M6 6l12 12'],
        shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z']
    };

    /** Crea un elemento. Los hijos de texto se insertan como nodos de texto, nunca como HTML. */
    function h(tag, props, children) {
        var el = document.createElement(tag);
        if (props) {
            Object.keys(props).forEach(function (key) {
                var value = props[key];
                if (value === null || value === undefined || value === false) return;
                if (key === 'className') el.className = value;
                else if (key === 'text') el.textContent = String(value);
                else el.setAttribute(key, value === true ? '' : String(value));
            });
        }
        [].concat(children || []).forEach(function (child) {
            if (child === null || child === undefined || child === false) return;
            el.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
        });
        return el;
    }

    function icon(name) {
        var svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('class', 'icon');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        (PATHS[name] || []).forEach(function (d) {
            var path = document.createElementNS(NS, 'path');
            path.setAttribute('d', d);
            svg.appendChild(path);
        });
        return svg;
    }

    function pad(n) {
        return n < 10 ? '0' + n : String(n);
    }

    function formatTime(at) {
        var d = new Date(at);
        return pad(d.getHours()) + ':' + pad(d.getMinutes());
    }

    function statusPill() {
        return h('span', { className: 'status', text: 'LOCAL · AES-256' });
    }

    function iconButton(name, act, label, extra) {
        var attrs = { className: 'btn btn--icon btn--ghost', 'data-act': act, 'aria-label': label, type: 'button' };
        if (extra) Object.keys(extra).forEach(function (k) { attrs[k] = extra[k]; });
        return h('button', attrs, [icon(name)]);
    }

    function fieldError(message) {
        return message ? h('p', { className: 'error', role: 'alert', text: message }) : null;
    }

    /* ---------- Bienvenida ---------- */
    function welcomeView(ctx) {
        return h('section', { className: 'welcome' }, [
            h('div', { className: 'logo', text: '>_' }),
            h('div', null, [
                h('p', { className: 'kicker', text: 'Chat cifrado · sin servidor' }),
                h('h1', { text: 'Charla' }),
                h('p', { text: 'Tus mensajes viven en este dispositivo. Cifra los que quieras y comparte salas con un código.' })
            ]),
            h('form', { 'data-form': 'onboard', className: 'card', novalidate: true }, [
                h('label', { className: 'label', 'for': 'nickname', text: 'Tu apodo' }),
                h('input', {
                    id: 'nickname',
                    name: 'nickname',
                    className: 'field',
                    type: 'text',
                    maxlength: CharlaStore.LIMITS.nickMax,
                    placeholder: 'Ej. Ana',
                    autocomplete: 'off',
                    required: true,
                    value: ctx.draftNickname || ''
                }),
                fieldError(ctx.error),
                h('p', { className: 'hint', text: 'Solo se guarda en este teléfono. Lo puedes cambiar en ajustes.' }),
                h('button', { className: 'btn btn--primary btn--block', type: 'submit', text: 'Entrar al chat' })
            ])
        ]);
    }

    /* ---------- Salas ---------- */
    function roomPreview(room) {
        var last = room.messages[room.messages.length - 1];
        if (!last) return 'Sin mensajes todavía';
        if (last.kind === 'secret') return last.author + ': mensaje cifrado';
        return last.author + ': ' + last.text;
    }

    function roomItem(room) {
        var count = room.messages.length;
        return h('li', null, [
            h('button', { className: 'room', type: 'button', 'data-act': 'open-room', 'data-id': room.id }, [
                h('span', { className: 'room__avatar', 'aria-hidden': 'true', text: room.name.charAt(0).toUpperCase() }),
                h('span', { className: 'room__body' }, [
                    h('span', { className: 'room__name', text: room.name }),
                    h('span', { className: 'room__preview', text: roomPreview(room) })
                ]),
                h('span', { className: 'room__meta' }, [
                    h('span', { text: formatTime(CharlaStore.lastAt(room)) }),
                    h('br'),
                    h('span', { text: count + (count === 1 ? ' msg' : ' msgs') })
                ])
            ])
        ]);
    }

    function homeView(ctx) {
        var rooms = ctx.rooms;
        var list = rooms.length
            ? h('ul', { className: 'room-list' }, rooms.map(roomItem))
            : h('div', { className: 'empty' }, [
                h('p', { className: 'empty__glyph', text: '//' }),
                h('p', { text: 'Aún no tienes salas. Crea una o importa un código de un amigo.' })
            ]);

        return h('section', { className: 'home' }, [
            h('header', { className: 'topbar' }, [
                h('div', { className: 'topbar__title' }, [
                    h('p', { className: 'kicker', text: 'Charla // v2' }),
                    h('p', { className: 'title', text: 'Hola, ' + ctx.nickname })
                ]),
                statusPill(),
                iconButton('settings', 'open-settings', 'Ajustes')
            ]),
            h('div', { className: 'card' }, [
                h('div', { className: 'stats' }, [
                    h('div', { className: 'stat' }, [
                        h('div', { className: 'stat__value', text: String(ctx.stats.rooms) }),
                        h('div', { className: 'stat__label', text: 'Salas' })
                    ]),
                    h('div', { className: 'stat' }, [
                        h('div', { className: 'stat__value', text: String(ctx.stats.messages) }),
                        h('div', { className: 'stat__label', text: 'Mensajes' })
                    ])
                ])
            ]),
            h('div', { className: 'actions' }, [
                h('button', { className: 'btn btn--primary', type: 'button', 'data-act': 'new-room' }, [icon('plus'), 'Nueva sala']),
                h('button', { className: 'btn btn--ghost', type: 'button', 'data-act': 'import-room' }, [icon('download'), 'Importar código'])
            ]),
            h('p', { className: 'section-title', text: 'Salas' }),
            list
        ]);
    }

    /* ---------- Sala ---------- */
    function messageView(message, roomId, ctx) {
        var mine = message.author === ctx.nickname;
        var classes = 'msg ' + (mine ? 'msg--mine' : 'msg--theirs');
        var meta = h('div', { className: 'msg__meta' }, [
            h('span', { text: mine ? 'TÚ' : message.author }),
            h('span', { text: formatTime(message.at) })
        ]);

        if (message.kind === 'text') {
            return h('article', { className: classes }, [meta, h('p', { className: 'msg__text', text: message.text })]);
        }

        var plain = ctx.unlocked[message.id];
        if (plain !== undefined) {
            return h('article', { className: classes + ' msg--secret' }, [
                meta,
                h('span', { className: 'lock-badge' }, [icon('unlock'), 'Cifrado · abierto']),
                h('p', { className: 'msg__text', text: plain })
            ]);
        }

        return h('article', { className: classes + ' msg--secret' }, [
            meta,
            h('span', { className: 'lock-badge' }, [icon('lock'), 'Mensaje cifrado']),
            h('form', { className: 'unlock', 'data-form': 'unlock', 'data-id': message.id, novalidate: true }, [
                h('input', {
                    className: 'field',
                    type: 'password',
                    name: 'pass',
                    placeholder: 'Contraseña',
                    'aria-label': 'Contraseña para abrir el mensaje',
                    autocomplete: 'off',
                    required: true
                }),
                h('button', { className: 'btn btn--ghost', type: 'submit', text: 'Abrir' })
            ]),
            fieldError(ctx.unlockErrors[message.id])
        ]);
    }

    function roomView(room, ctx) {
        var messages = room.messages.length
            ? room.messages.map(function (m) { return messageView(m, room.id, ctx); })
            : [h('div', { className: 'empty' }, [h('p', { className: 'empty__glyph', text: '>_' }), h('p', { text: 'Sin mensajes. Escribe el primero.' })])];

        var secretRow = ctx.secretMode
            ? h('div', { className: 'composer__secret' }, [
                h('input', {
                    className: 'field',
                    type: 'password',
                    name: 'secretPass',
                    'data-field': 'secretPass',
                    placeholder: 'Contraseña de este mensaje (mín. 4)',
                    'aria-label': 'Contraseña del mensaje cifrado',
                    autocomplete: 'off',
                    value: ctx.secretPass || ''
                })
            ])
            : null;

        return h('section', { className: 'room-view' }, [
            h('header', { className: 'topbar room-head' }, [
                iconButton('back', 'home', 'Volver a salas'),
                h('div', { className: 'topbar__title' }, [
                    h('p', { className: 'kicker', text: 'Sala' }),
                    h('p', { className: 'title', text: '# ' + room.name })
                ]),
                iconButton('share', 'share-room', 'Compartir sala'),
                iconButton('trash', 'delete-room', 'Borrar sala')
            ]),
            h('div', { className: 'messages', id: 'messages' }, messages),
            h('form', { className: 'composer', 'data-form': 'send', novalidate: true }, [
                h('div', { className: 'composer__toggle-row' }, [
                    h('button', {
                        type: 'button',
                        className: 'btn btn--pill btn--ghost',
                        'data-act': 'toggle-secret',
                        'aria-pressed': ctx.secretMode ? 'true' : 'false'
                    }, [icon('lock'), ctx.secretMode ? 'Cifrado' : 'Normal']),
                    h('span', { className: 'counter', text: (ctx.draft || '').length + ' / ' + CharlaStore.LIMITS.textMax })
                ]),
                secretRow,
                h('div', { className: 'composer__row' }, [
                    h('textarea', {
                        className: 'field',
                        name: 'text',
                        'data-field': 'draft',
                        rows: 1,
                        maxlength: CharlaStore.LIMITS.textMax,
                        placeholder: ctx.secretMode ? 'Mensaje privado…' : 'Escribe un mensaje…',
                        'aria-label': 'Mensaje'
                    }, [ctx.draft || '']),
                    h('button', { className: 'btn btn--primary composer__send', type: 'submit', 'aria-label': 'Enviar' }, [icon('send')])
                ]),
                fieldError(ctx.sendError)
            ])
        ]);
    }

    /* ---------- Hojas ---------- */
    function sheet(title, body) {
        return h('div', { className: 'modal', 'data-backdrop': true }, [
            h('div', { className: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sheet-title' }, [
                h('div', { className: 'sheet__grip' }),
                h('div', { className: 'sheet__head' }, [
                    h('h2', { className: 'sheet__title', id: 'sheet-title', text: title }),
                    iconButton('close', 'close-modal', 'Cerrar')
                ]),
                h('div', { className: 'sheet__body' }, body)
            ])
        ]);
    }

    function modalView(modal, ctx) {
        if (!modal) return null;
        var action;

        if (modal.type === 'new-room') {
            return sheet('Nueva sala', [
                h('form', { 'data-form': 'new-room', className: 'sheet__body', novalidate: true }, [
                    h('label', { className: 'label', 'for': 'room-name', text: 'Nombre' }),
                    h('input', {
                        id: 'room-name',
                        name: 'name',
                        className: 'field',
                        type: 'text',
                        maxlength: CharlaStore.LIMITS.roomMax,
                        placeholder: 'Ej. Familia',
                        autocomplete: 'off',
                        autofocus: true
                    }),
                    fieldError(modal.error),
                    h('button', { className: 'btn btn--primary btn--block', type: 'submit', text: 'Crear sala' })
                ])
            ]);
        }

        if (modal.type === 'export') {
            var codeBlock = modal.code
                ? [
                    h('p', { className: 'hint', text: 'Envía este código y la contraseña por separado. Cualquier persona con ambas podrá importar la sala.' }),
                    h('pre', { className: 'code', text: modal.code }),
                    h('div', { className: 'sheet__actions' }, [
                        h('button', { className: 'btn btn--primary', type: 'button', 'data-act': 'copy-code' }, [icon('copy'), 'Copiar código']),
                        h('button', { className: 'btn btn--ghost', type: 'button', 'data-act': 'share-code' }, [icon('share'), 'Compartir por otra app'])
                    ])
                ]
                : [
                    h('form', { 'data-form': 'export', className: 'sheet__body', novalidate: true }, [
                        h('label', { className: 'label', 'for': 'export-pass', text: 'Contraseña del código (mín. 4)' }),
                        h('input', { id: 'export-pass', name: 'pass', className: 'field', type: 'password', autocomplete: 'off', required: true }),
                        h('label', { className: 'label', 'for': 'export-pass2', text: 'Repite la contraseña' }),
                        h('input', { id: 'export-pass2', name: 'pass2', className: 'field', type: 'password', autocomplete: 'off', required: true }),
                        fieldError(modal.error),
                        h('button', { className: 'btn btn--primary btn--block', type: 'submit', text: 'Generar código' })
                    ])
                ];
            return sheet('Compartir sala', [h('div', { className: 'sheet__body' }, codeBlock)]);
        }

        if (modal.type === 'import') {
            return sheet('Importar sala', [
                h('form', { 'data-form': 'import', className: 'sheet__body', novalidate: true }, [
                    h('label', { className: 'label', 'for': 'import-code', text: 'Código CHARLA1' }),
                    h('textarea', { id: 'import-code', name: 'code', className: 'field', rows: 4, placeholder: 'Pega aquí el código', autocomplete: 'off' }),
                    h('label', { className: 'label', 'for': 'import-pass', text: 'Contraseña del código' }),
                    h('input', { id: 'import-pass', name: 'pass', className: 'field', type: 'password', autocomplete: 'off', required: true }),
                    fieldError(modal.error),
                    h('button', { className: 'btn btn--primary btn--block', type: 'submit', text: 'Importar sala' })
                ])
            ]);
        }

        if (modal.type === 'confirm-delete') {
            return sheet('Borrar sala', [
                h('p', { text: 'Se borrará la sala de este dispositivo, con todos sus mensajes. Esta acción no se puede deshacer.' }),
                h('div', { className: 'sheet__actions' }, [
                    h('button', { className: 'btn btn--danger btn--block', type: 'button', 'data-act': 'confirm-delete', 'data-id': modal.roomId, text: 'Sí, borrar sala' }),
                    h('button', { className: 'btn btn--ghost btn--block', type: 'button', 'data-act': 'close-modal', text: 'Cancelar' })
                ])
            ]);
        }

        if (modal.type === 'settings') {
            return sheet('Ajustes', [
                h('form', { 'data-form': 'settings', className: 'sheet__body', novalidate: true }, [
                    h('label', { className: 'label', 'for': 'settings-nick', text: 'Tu apodo' }),
                    h('input', {
                        id: 'settings-nick',
                        name: 'nickname',
                        className: 'field',
                        type: 'text',
                        maxlength: CharlaStore.LIMITS.nickMax,
                        autocomplete: 'off',
                        value: ctx.nickname
                    }),
                    fieldError(modal.error),
                    h('button', { className: 'btn btn--primary btn--block', type: 'submit', text: 'Guardar apodo' })
                ]),
                h('div', { className: 'card' }, [
                    h('p', { className: 'label', text: 'Privacidad' }),
                    h('p', { className: 'hint', text: 'Sin conexión a internet. Los mensajes cifrados usan AES-256-GCM con clave derivada de tu contraseña.' })
                ]),
                h('div', { className: 'sheet__actions' }, [
                    h('button', { className: 'btn btn--danger btn--block', type: 'button', 'data-act': 'confirm-wipe-open', text: 'Borrar todos los datos' })
                ])
            ]);
        }

        if (modal.type === 'confirm-wipe') {
            action = h('button', { className: 'btn btn--danger btn--block', type: 'button', 'data-act': 'wipe', text: 'Sí, borrar todo' });
            return sheet('Borrar todos los datos', [
                h('p', { text: 'Se eliminarán tu apodo y todas las salas de este dispositivo. Si no tienes copia de tus salas en código, se perderán.' }),
                h('div', { className: 'sheet__actions' }, [
                    action,
                    h('button', { className: 'btn btn--ghost btn--block', type: 'button', 'data-act': 'close-modal', text: 'Cancelar' })
                ])
            ]);
        }

        return null;
    }

    /* ---------- Avisos ---------- */
    function toast(message, kind) {
        var root = document.getElementById('toast-root');
        var node = h('div', { className: 'toast toast--' + (kind || 'ok'), role: 'status', text: message });
        root.appendChild(node);
        setTimeout(function () {
            if (node.parentNode) node.parentNode.removeChild(node);
        }, 2800);
    }

    return {
        h: h,
        icon: icon,
        welcomeView: welcomeView,
        homeView: homeView,
        roomView: roomView,
        modalView: modalView,
        toast: toast,
        formatTime: formatTime
    };
})();
