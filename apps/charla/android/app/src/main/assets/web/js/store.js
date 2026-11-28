/* Estado de la app, validación de datos y persistencia en el dispositivo. */
var CharlaStore = (function () {
    'use strict';

    var KEY = 'charla.v2';
    var LIMITS = {
        nickMin: 2,
        nickMax: 20,
        roomMax: 30,
        textMax: 1000,
        passMin: 4,
        cipherMax: 20000,
        idMax: 40
    };

    var state = { nickname: '', rooms: {} };

    function isObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    }

    function cleanText(value, max) {
        if (typeof value !== 'string') return null;
        var text = value.trim();
        return text.length > 0 && text.length <= max ? text : null;
    }

    function sanitizeMessage(raw) {
        if (!isObject(raw) || typeof raw.id !== 'string' || typeof raw.at !== 'number') return null;
        var author = cleanText(raw.author, LIMITS.nickMax);
        if (!author) return null;

        if (raw.kind === 'text') {
            var text = cleanText(raw.text, LIMITS.textMax);
            return text ? { id: raw.id, author: author, at: raw.at, kind: 'text', text: text } : null;
        }

        if (raw.kind === 'secret' && isObject(raw.enc)) {
            var enc = raw.enc;
            if (typeof enc.salt !== 'string' || typeof enc.iv !== 'string' || typeof enc.ciphertext !== 'string') return null;
            if (enc.ciphertext.length > LIMITS.cipherMax) return null;
            return {
                id: raw.id,
                author: author,
                at: raw.at,
                kind: 'secret',
                enc: { salt: enc.salt, iv: enc.iv, ciphertext: enc.ciphertext }
            };
        }

        return null;
    }

    function sanitizeRoom(raw) {
        if (!isObject(raw) || typeof raw.id !== 'string' || raw.id.length > LIMITS.idMax) return null;
        var name = cleanText(raw.name, LIMITS.roomMax);
        if (!name || !Array.isArray(raw.messages)) return null;

        var messages = [];
        var seen = {};
        raw.messages.forEach(function (item) {
            var message = sanitizeMessage(item);
            if (message && !seen[message.id]) {
                seen[message.id] = true;
                messages.push(message);
            }
        });
        messages.sort(function (a, b) { return a.at - b.at; });

        return {
            id: raw.id,
            name: name,
            createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
            messages: messages
        };
    }

    var lastError = '';

    function persist() {
        try {
            window.localStorage.setItem(KEY, JSON.stringify(state));
            lastError = '';
            return true;
        } catch (e) {
            lastError = 'No se pudo guardar en el dispositivo (almacenamiento lleno o bloqueado).';
            return false;
        }
    }

    function save() {
        if (!persist()) throw new Error(lastError);
    }

    function load() {
        try {
            var raw = window.localStorage.getItem(KEY);
            if (!raw) return;
            var parsed = JSON.parse(raw);
            if (!isObject(parsed) || typeof parsed.nickname !== 'string' || !isObject(parsed.rooms)) return;
            state.nickname = cleanText(parsed.nickname, LIMITS.nickMax) || '';
            Object.keys(parsed.rooms).forEach(function (id) {
                var room = sanitizeRoom(parsed.rooms[id]);
                if (room && room.id === id) state.rooms[id] = room;
            });
        } catch (e) {
            // Datos dañados: se empieza con un estado limpio en lugar de fallar.
            state = { nickname: '', rooms: {} };
        }
    }

    function lastAt(room) {
        return room.messages.length ? room.messages[room.messages.length - 1].at : room.createdAt;
    }

    function getRoom(id) {
        return Object.prototype.hasOwnProperty.call(state.rooms, id) ? state.rooms[id] : null;
    }

    function listRooms() {
        return Object.keys(state.rooms)
            .map(function (id) { return state.rooms[id]; })
            .sort(function (a, b) { return lastAt(b) - lastAt(a); });
    }

    function stats() {
        var messages = 0;
        var ids = Object.keys(state.rooms);
        ids.forEach(function (id) { messages += state.rooms[id].messages.length; });
        return { rooms: ids.length, messages: messages };
    }

    function setNickname(value) {
        var nick = cleanText(value, LIMITS.nickMax);
        if (!nick || nick.length < LIMITS.nickMin) {
            throw new Error('El apodo debe tener entre 2 y 20 caracteres');
        }
        state.nickname = nick;
        save();
    }

    function createRoom(name) {
        var clean = cleanText(name, LIMITS.roomMax);
        if (!clean) throw new Error('Escribe un nombre de sala (máximo 30 caracteres)');
        var id = CharlaCrypto.randomId();
        state.rooms[id] = { id: id, name: clean, createdAt: Date.now(), messages: [] };
        save();
        return id;
    }

    function deleteRoom(id) {
        delete state.rooms[id];
        save();
    }

    function addMessage(roomId, message) {
        var room = getRoom(roomId);
        if (!room) throw new Error('Esa sala ya no existe');
        room.messages.push(message);
        room.messages.sort(function (a, b) { return a.at - b.at; });
        save();
    }

    function wipe() {
        state = { nickname: '', rooms: {} };
        try {
            window.localStorage.removeItem(KEY);
        } catch (e) {
            // Sin almacenamiento no hay nada que borrar.
        }
    }

    /** Objeto que se cifra al compartir una sala. */
    function exportPayload(roomId) {
        var room = getRoom(roomId);
        if (!room) throw new Error('Esa sala ya no existe');
        return {
            v: 1,
            room: { id: room.id, name: room.name, createdAt: room.createdAt, messages: room.messages }
        };
    }

    /** Valida un objeto importado y lo fusiona: no duplica mensajes ya conocidos. */
    function importPayload(payload) {
        if (!isObject(payload) || payload.v !== 1) throw new Error('El código no es de Charla o es de otra versión');
        var incoming = sanitizeRoom(payload.room);
        if (!incoming) throw new Error('La sala del código no es válida');

        var existing = getRoom(incoming.id);
        if (!existing) {
            state.rooms[incoming.id] = incoming;
            save();
            return { created: true, added: incoming.messages.length, name: incoming.name };
        }

        var known = {};
        existing.messages.forEach(function (m) { known[m.id] = true; });
        var added = 0;
        incoming.messages.forEach(function (m) {
            if (!known[m.id]) {
                known[m.id] = true;
                existing.messages.push(m);
                added++;
            }
        });
        existing.messages.sort(function (a, b) { return a.at - b.at; });
        save();
        return { created: false, added: added, name: existing.name };
    }

    return {
        LIMITS: LIMITS,
        load: load,
        nickname: function () { return state.nickname; },
        setNickname: setNickname,
        listRooms: listRooms,
        getRoom: getRoom,
        createRoom: createRoom,
        deleteRoom: deleteRoom,
        addMessage: addMessage,
        stats: stats,
        wipe: wipe,
        exportPayload: exportPayload,
        importPayload: importPayload,
        lastAt: lastAt
    };
})();
