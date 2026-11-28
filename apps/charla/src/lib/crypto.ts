const encoder = new TextEncoder();
const decoder = new TextDecoder();

export type EncryptedPayload = { salt: string; iv: string; ciphertext: string };

const toB64 = (bytes: Uint8Array): string => {
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
};

const fromB64 = (value: string): Uint8Array => Uint8Array.from(atob(value), char => char.charCodeAt(0));

/** Clave AES-256-GCM derivada de la contraseña del mensaje con PBKDF2-SHA256 (310 000 iteraciones). */
const deriveKey = async (password: string, salt: Uint8Array): Promise<CryptoKey> => {
    const base = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
        { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 310000 },
        base,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
    );
};

/** El nombre de la sala va como dato autenticado: el mensaje no sirve si se copia a otra sala. */
export const encryptMessage = async (text: string, password: string, room: string): Promise<EncryptedPayload> => {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(password, salt);
    const data = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: encoder.encode(room) },
        key,
        encoder.encode(text),
    );
    return { salt: toB64(salt), iv: toB64(iv), ciphertext: toB64(new Uint8Array(data)) };
};

/** Lanza un error si la contraseña no es la correcta. */
export const decryptMessage = async (payload: EncryptedPayload, password: string, room: string): Promise<string> => {
    const key = await deriveKey(password, fromB64(payload.salt));
    const plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: fromB64(payload.iv), additionalData: encoder.encode(room) },
        key,
        fromB64(payload.ciphertext),
    );
    return decoder.decode(plain);
};
