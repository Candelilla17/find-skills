import { db, json, error } from "@appdeploy/sdk";
import { notifySubscribers } from "./realtime-subscribers";

const USERNAME_RE = /^[a-z0-9-]{3,20}$/;
const ROOM_RE = /^[A-Z0-9]{6}$/;
const MAX_CIPHERTEXT = 20000;
const SIGNAL_KINDS = ["join", "leave", "description", "candidate"];

const messageTable = (conversationId: string) => `msg-${conversationId}`;

const isMember = (conversationId: string, username: string) => {
    const members = conversationId.split("--");
    return members.length === 2 && members.every(m => USERNAME_RE.test(m)) && members.includes(username);
};

export const chatRoutes = {
    "POST /api/users": [
        async ({ body }) => {
            const { username, display_name, public_key } = (body || {}) as Record<string, any>;
            if (typeof username !== "string" || !USERNAME_RE.test(username)) {
                return error("El usuario debe tener 3-20 caracteres: a-z, 0-9 o guion");
            }
            if (typeof display_name !== "string" || !display_name.trim() || display_name.length > 40) {
                return error("El nombre visible es obligatorio (máximo 40 caracteres)");
            }
            if (!public_key || typeof public_key !== "object") {
                return error("Falta la clave pública");
            }
            const name = display_name.trim();
            const [created] = await db.tx.add("users", [
                { id: username, display_name: name, public_key, created_at: Date.now() },
            ]);
            if (!created) return error("Ese usuario ya existe", 409);
            return json({ username, display_name: name, public_key });
        },
    ],

    "GET /api/users/:username": [
        async ({ params }) => {
            const [user] = await db.get<Record<string, any>>("users", [params.username], { consistent: true });
            if (!user) return error("Usuario no encontrado", 404);
            return json({ username: params.username, display_name: user.display_name, public_key: user.public_key });
        },
    ],

    "POST /api/messages": [
        async ({ body }) => {
            const { conversation_id, sender, iv, ciphertext, connection_id } = (body || {}) as Record<string, any>;
            if (typeof conversation_id !== "string" || typeof sender !== "string" || typeof iv !== "string" || typeof ciphertext !== "string") {
                return error("Faltan campos del mensaje");
            }
            if (!isMember(conversation_id, sender)) return error("Remitente no válido para esta conversación", 403);
            if (ciphertext.length > MAX_CIPHERTEXT) return error("Mensaje demasiado grande", 413);
            const createdAt = Date.now();
            const [id] = await db.add(messageTable(conversation_id), [{ sender, iv, ciphertext, created_at: createdAt }]);
            if (!id) return error("No se pudo guardar el mensaje", 500);
            const message = { id, sender, iv, ciphertext, created_at: createdAt };
            await notifySubscribers("conversation", conversation_id, { message }, connection_id);
            return json({ message });
        },
    ],

    "GET /api/messages": [
        async ({ query }) => {
            const { conversation_id, me } = query;
            if (!conversation_id || !me) return error("conversation_id y me son obligatorios");
            if (!isMember(conversation_id, me)) return error("No perteneces a esta conversación", 403);
            const page = await db.list<Record<string, any>>(messageTable(conversation_id), { limit: 200 });
            const items = page.items
                .map(item => ({ id: item.id, sender: item.sender, iv: item.iv, ciphertext: item.ciphertext, created_at: item.created_at }))
                .sort((a, b) => a.created_at - b.created_at);
            return json({ items });
        },
    ],

    "POST /api/calls/signal": [
        async ({ body }) => {
            const { room, from, to, kind, data, connection_id } = (body || {}) as Record<string, any>;
            if (typeof room !== "string" || !ROOM_RE.test(room)) return error("Sala no válida");
            if (typeof from !== "string" || typeof kind !== "string" || !SIGNAL_KINDS.includes(kind)) {
                return error("Señal no válida");
            }
            await notifySubscribers("call", room, { from, to: to ?? null, kind, data: data ?? null }, connection_id);
            return json({ ok: true });
        },
    ],
};
