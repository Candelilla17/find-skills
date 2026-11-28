import { db, json, error } from "@appdeploy/sdk";
import { notifySubscribers } from "./realtime-subscribers";

const ROOM_RE = /^[a-z0-9-]{1,30}$/;
const MAX_TEXT = 1000;
const MAX_CIPHERTEXT = 8000;

const tableFor = (room: string) => `msgs-${room}`;

const isNickname = (value: unknown): value is string =>
    typeof value === "string" && value.trim().length >= 2 && value.trim().length <= 20;

export const chatRoutes = {
    "GET /api/rooms/:room/messages": [
        async ({ params }) => {
            if (!ROOM_RE.test(params.room)) return error("Sala no válida");
            const page = await db.list<Record<string, any>>(tableFor(params.room), { limit: 200 });
            const items = page.items
                .map(item => ({
                    id: item.id,
                    nickname: item.nickname,
                    text: item.text ?? null,
                    encrypted: item.encrypted === true,
                    enc: item.encrypted === true ? item.enc : null,
                    created_at: item.created_at,
                }))
                .sort((a, b) => a.created_at - b.created_at);
            return json({ items });
        },
    ],

    "POST /api/rooms/:room/messages": [
        async ({ params, body }) => {
            if (!ROOM_RE.test(params.room)) return error("Sala no válida");
            const { nickname, text, enc, connection_id } = (body || {}) as Record<string, any>;
            if (!isNickname(nickname)) return error("El apodo debe tener entre 2 y 20 caracteres");
            const author = nickname.trim();

            let message: Record<string, any>;
            if (enc !== undefined && enc !== null) {
                // Mensaje cifrado en el navegador: el servidor solo guarda salt, iv y texto cifrado.
                const { salt, iv, ciphertext } = enc as Record<string, any>;
                if (typeof salt !== "string" || typeof iv !== "string" || typeof ciphertext !== "string") {
                    return error("Datos de cifrado incompletos");
                }
                if (ciphertext.length > MAX_CIPHERTEXT) return error("Mensaje demasiado largo");
                message = { nickname: author, encrypted: true, text: null, enc: { salt, iv, ciphertext } };
            } else {
                if (typeof text !== "string" || !text.trim() || text.length > MAX_TEXT) {
                    return error("El mensaje debe tener entre 1 y 1000 caracteres");
                }
                message = { nickname: author, encrypted: false, text: text.trim(), enc: null };
            }

            const created_at = Date.now();
            const [id] = await db.add(tableFor(params.room), [{ ...message, created_at }]);
            if (!id) return error("No se pudo enviar el mensaje", 500);
            const saved = { id, ...message, created_at };
            await notifySubscribers("room", params.room, { message: saved }, connection_id);
            return json({ message: saved });
        },
    ],
};
