/* Cifrado con contraseña: PBKDF2-SHA256 + AES-256-GCM (WebCrypto). */
var CharlaCrypto = (function () {
    'use strict';

    var ITERATIONS = 310000;
    var encoder = new TextEncoder();
    var decoder = new TextDecoder();

    function randomBytes(length) {
        return crypto.getRandomValues(new Uint8Array(length));
    }

    function toBase64(bytes) {
        var binary = '';
        for (var i = 0; i < bytes.length; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
    }

    function fromBase64(text) {
        var binary = atob(text);
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes;
    }

    function deriveKey(password, salt) {
        return crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey'])
            .then(function (base) {
                return crypto.subtle.deriveKey(
                    { name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: ITERATIONS },
                    base,
                    { name: 'AES-GCM', length: 256 },
                    false,
                    ['encrypt', 'decrypt']
                );
            });
    }

    /** Cifra un texto. `aad` liga el mensaje a su contexto (sala, tipo de dato). */
    function seal(plaintext, password, aad) {
        var salt = randomBytes(16);
        var iv = randomBytes(12);
        return deriveKey(password, salt)
            .then(function (key) {
                return crypto.subtle.encrypt(
                    { name: 'AES-GCM', iv: iv, additionalData: encoder.encode(aad) },
                    key,
                    encoder.encode(plaintext)
                );
            })
            .then(function (data) {
                return {
                    salt: toBase64(salt),
                    iv: toBase64(iv),
                    ciphertext: toBase64(new Uint8Array(data))
                };
            });
    }

    /** Abre un texto cifrado. Rechaza si la contraseña o el contexto no coinciden. */
    function open(payload, password, aad) {
        if (!payload || typeof payload.salt !== 'string' || typeof payload.iv !== 'string' || typeof payload.ciphertext !== 'string') {
            return Promise.reject(new Error('Datos cifrados incompletos'));
        }
        return deriveKey(password, fromBase64(payload.salt))
            .then(function (key) {
                return crypto.subtle.decrypt(
                    { name: 'AES-GCM', iv: fromBase64(payload.iv), additionalData: encoder.encode(aad) },
                    key,
                    fromBase64(payload.ciphertext)
                );
            })
            .then(function (plain) {
                return decoder.decode(plain);
            }, function () {
                throw new Error('Contraseña incorrecta');
            });
    }

    function randomId() {
        var bytes = randomBytes(8);
        var hex = '';
        for (var i = 0; i < bytes.length; i++) {
            hex += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
        }
        return hex;
    }

    return {
        seal: seal,
        open: open,
        randomId: randomId,
        toBase64: toBase64,
        fromBase64: fromBase64
    };
})();
