const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const toB64 = (bytes: ArrayBuffer | Uint8Array): string => {
    const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let binary = '';
    for (const byte of view) binary += String.fromCharCode(byte);
    return btoa(binary);
};

export const fromB64 = (value: string): Uint8Array =>
    Uint8Array.from(atob(value), char => char.charCodeAt(0));

/** Identidad ECDH P-256. La clave privada no es exportable: solo puede usarse para derivar secretos. */
export const generateIdentity = (): Promise<CryptoKeyPair> =>
    crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);

export const exportPublicKey = (key: CryptoKey): Promise<JsonWebKey> =>
    crypto.subtle.exportKey('jwk', key);

export const importPublicKey = (jwk: JsonWebKey): Promise<CryptoKey> =>
    crypto.subtle.importKey('jwk', jwk, { name: 'ECDH', namedCurve: 'P-256' }, true, []);

const DB_NAME = 'duokey';
const STORE = 'identities';

const openDb = (): Promise<IDBDatabase> =>
    new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });

/** Guarda el par de claves en IndexedDB del dispositivo (la privada queda como CryptoKey no exportable). */
export const saveIdentity = async (username: string, pair: CryptoKeyPair): Promise<void> => {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(pair, username);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
    db.close();
};

export const loadIdentity = async (username: string): Promise<CryptoKeyPair | null> => {
    const db = await openDb();
    const pair = await new Promise<CryptoKeyPair | null>((resolve, reject) => {
        const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(username);
        request.onsuccess = () => resolve((request.result as CryptoKeyPair | undefined) ?? null);
        request.onerror = () => reject(request.error);
    });
    db.close();
    return pair;
};

const concatBytes = (a: ArrayBuffer, b: ArrayBuffer): Uint8Array => {
    const out = new Uint8Array(a.byteLength + b.byteLength);
    out.set(new Uint8Array(a), 0);
    out.set(new Uint8Array(b), a.byteLength);
    return out;
};

/**
 * Doble clave para una conversación:
 *  - Clave 1: secreto ECDH entre mi identidad privada y la pública del otro usuario.
 *  - Clave 2: frase secreta compartida fuera de la app, endurecida con PBKDF2.
 * HKDF combina ambas en una clave AES-256-GCM. Sin las dos no se puede descifrar.
 */
export const deriveConversationKey = async (
    myPrivate: CryptoKey,
    peerPublic: CryptoKey,
    passphrase: string,
    conversationId: string,
): Promise<CryptoKey> => {
    const ecdhBits = await crypto.subtle.deriveBits({ name: 'ECDH', public: peerPublic }, myPrivate, 256);

    const passBase = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveBits']);
    const passBits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(`duokey:${conversationId}`), iterations: 310000 },
        passBase,
        256,
    );

    const ikm = await crypto.subtle.importKey('raw', concatBytes(ecdhBits, passBits), 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
        { name: 'HKDF', hash: 'SHA-256', salt: encoder.encode(conversationId), info: encoder.encode('duokey-msg-v1') },
        ikm,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
    );
};

/** AAD = conversación + remitente: un mensaje no puede re-asignarse a otra conversación o autor. */
export const encryptText = async (key: CryptoKey, plaintext: string, aad: string) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: encoder.encode(aad) },
        key,
        encoder.encode(plaintext),
    );
    return { iv: toB64(iv), ciphertext: toB64(data) };
};

export const decryptText = async (
    key: CryptoKey,
    payload: { iv: string; ciphertext: string },
    aad: string,
): Promise<string> => {
    const plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: fromB64(payload.iv), additionalData: encoder.encode(aad) },
        key,
        fromB64(payload.ciphertext),
    );
    return decoder.decode(plain);
};
