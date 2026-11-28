import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { api } from '@appdeploy/client';
import { encryptMessage } from '../lib/crypto';
import { errorText } from '../lib/errors';
import { getConnectionId, onRealtime, subscribe, unsubscribe } from '../lib/realtime';
import MessageBubble, { type ChatMessage } from './MessageBubble';

const MAX_TEXT = 1000;
const MIN_SECRET = 4;
const RECENT_KEY = 'charla.recent';

/** Convierte lo que escribe la persona en un nombre de sala válido: minúsculas, guiones y 30 caracteres. */
export const normalizeRoom = (value: string) =>
    value
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '')
        .slice(0, 30);

const readRecent = (): string[] => {
    try {
        const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
        return Array.isArray(parsed) ? parsed.filter((r): r is string => typeof r === 'string').slice(0, 5) : [];
    } catch {
        return [];
    }
};

const writeRecent = (rooms: string[]) => {
    try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(rooms));
    } catch {
        // Sin almacenamiento local solo se pierde el acceso rápido a salas recientes.
    }
};

export default function Room({ nickname }: { nickname: string }) {
    const [room, setRoom] = useState('');
    const [roomInput, setRoomInput] = useState('general');
    const [recent, setRecent] = useState<string[]>(readRecent);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [knownTexts, setKnownTexts] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(false);
    const [draft, setDraft] = useState('');
    const [secretMode, setSecretMode] = useState(false);
    const [secret, setSecret] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const roomRef = useRef('');
    const bottomRef = useRef<HTMLDivElement>(null);

    // Tiempo real: mensajes nuevos de la sala activa.
    useEffect(() => {
        if (!room) return;
        subscribe('room', room).catch(err => setError(errorText(err)));
        const off = onRealtime(event => {
            const payload = event?.payload;
            if (event?.type !== 'entity.update' || payload?.entity_type !== 'room') return;
            if (payload.entity_id !== room) return;
            const incoming: ChatMessage | undefined = payload.data?.message;
            if (!incoming) return;
            setMessages(prev => (prev.some(m => m.id === incoming.id) ? prev : [...prev, incoming]));
        });
        return () => {
            off();
            unsubscribe('room', room).catch(() => undefined);
        };
    }, [room]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    async function enterRoom(name: string) {
        const slug = normalizeRoom(name);
        if (!slug) return setError('Escribe un nombre de sala (letras, números o guiones)');
        setError('');
        setLoading(true);
        roomRef.current = slug;
        setRoom(slug);
        setRoomInput(slug);
        setMessages([]);
        setKnownTexts({});
        const next = [slug, ...readRecent().filter(r => r !== slug)].slice(0, 5);
        writeRecent(next);
        setRecent(next);
        try {
            const { data } = await api.get(`/api/rooms/${slug}/messages`);
            if (roomRef.current !== slug) return;
            setMessages(prev => {
                const merged = [...data.items, ...prev.filter(p => !data.items.some((i: ChatMessage) => i.id === p.id))];
                return merged.sort((a, b) => a.created_at - b.created_at);
            });
        } catch (err) {
            setError(errorText(err));
        } finally {
            setLoading(false);
        }
    }

    function joinFromInput(e: FormEvent) {
        e.preventDefault();
        void enterRoom(roomInput);
    }

    async function send(e: FormEvent) {
        e.preventDefault();
        const text = draft.trim();
        if (!room || !text) return;
        if (text.length > MAX_TEXT) return setError(`El mensaje no puede superar ${MAX_TEXT} caracteres`);
        if (secretMode && secret.length < MIN_SECRET) {
            return setError(`La contraseña del mensaje necesita al menos ${MIN_SECRET} caracteres`);
        }
        setBusy(true);
        setError('');
        try {
            const connection_id = await getConnectionId();
            const body: Record<string, unknown> = { nickname, connection_id };
            if (secretMode) body.enc = await encryptMessage(text, secret, room);
            else body.text = text;
            const { data } = await api.post(`/api/rooms/${room}/messages`, body);
            const saved: ChatMessage = data.message;
            setMessages(prev => (prev.some(m => m.id === saved.id) ? prev : [...prev, saved]));
            if (secretMode) setKnownTexts(prev => ({ ...prev, [saved.id]: text }));
            setDraft('');
        } catch (err) {
            setError(errorText(err));
        } finally {
            setBusy(false);
        }
    }

    function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
        }
    }

    const entered = room !== '';

    return (
        <div className="flex min-h-[calc(100vh-7rem)] flex-col gap-3">
            <form onSubmit={joinFromInput} className="flex gap-2">
                <input
                    value={roomInput}
                    onChange={e => setRoomInput(e.target.value)}
                    placeholder="Nombre de la sala, p. ej. general"
                    aria-label="Nombre de la sala"
                    maxLength={30}
                    className="min-w-0 flex-1 rounded-full bg-white px-4 py-2 text-sm text-stone-800 outline-none ring-1 ring-stone-200 focus:ring-orange-400"
                />
                <button className="rounded-full bg-stone-800 px-4 text-sm font-medium text-white hover:bg-stone-700">
                    Entrar
                </button>
            </form>

            {recent.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    {recent.map(r => (
                        <button
                            key={r}
                            onClick={() => enterRoom(r)}
                            className={`rounded-full px-3 py-1 text-xs ring-1 ${r === room ? 'bg-orange-500 text-white ring-orange-500' : 'bg-white text-stone-600 ring-stone-200 hover:ring-orange-300'}`}
                        >
                            # {r}
                        </button>
                    ))}
                </div>
            )}

            {!entered ? (
                <div className="grid flex-1 place-items-center rounded-3xl bg-white/70 p-8 text-center ring-1 ring-stone-200">
                    <div>
                        <p className="text-4xl">💬</p>
                        <p className="mt-3 font-medium text-stone-700">Elige una sala para empezar a charlar</p>
                        <p className="mt-1 text-sm text-stone-500">Entra en «general» o crea una con el nombre que quieras.</p>
                    </div>
                </div>
            ) : (
                <>
                    <h2 className="px-1 text-lg font-semibold text-stone-800"># {room}</h2>
                    <div className="flex flex-1 flex-col gap-4 rounded-3xl bg-white/70 p-4 ring-1 ring-stone-200">
                        {loading && <p className="text-center text-sm text-stone-500">Cargando mensajes…</p>}
                        {!loading && messages.length === 0 && (
                            <p className="my-auto text-center text-sm text-stone-500">Aún no hay mensajes. ¡Sé el primero en escribir! 👋</p>
                        )}
                        {messages.map(m => (
                            <MessageBubble
                                key={m.id}
                                message={m}
                                room={room}
                                mine={m.nickname === nickname}
                                known={knownTexts[m.id]}
                            />
                        ))}
                        <div ref={bottomRef} />
                    </div>

                    {error && <p role="alert" className="px-1 text-sm font-medium text-red-700">{error}</p>}

                    <form onSubmit={send} className="sticky bottom-0 space-y-2 pb-2">
                        {secretMode && (
                            <div className="flex items-center gap-2 rounded-2xl bg-teal-50 px-3 py-2 ring-1 ring-teal-200">
                                <span aria-hidden="true">🔒</span>
                                <input
                                    type="password"
                                    value={secret}
                                    onChange={e => setSecret(e.target.value)}
                                    placeholder={`Contraseña de este mensaje (mín. ${MIN_SECRET})`}
                                    aria-label="Contraseña del mensaje cifrado"
                                    autoComplete="off"
                                    className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-teal-700/60"
                                />
                            </div>
                        )}
                        <div className="flex items-end gap-2">
                            <button
                                type="button"
                                onClick={() => setSecretMode(v => !v)}
                                aria-pressed={secretMode}
                                title="Cambiar entre mensaje normal y mensaje cifrado con contraseña"
                                className={`shrink-0 rounded-full px-3 py-2 text-xs font-medium ring-1 ${secretMode ? 'bg-teal-600 text-white ring-teal-600' : 'bg-white text-stone-600 ring-stone-300'}`}
                            >
                                {secretMode ? '🔒 Cifrado' : '🔓 Normal'}
                            </button>
                            <textarea
                                rows={1}
                                maxLength={MAX_TEXT}
                                value={draft}
                                onChange={e => setDraft(e.target.value)}
                                onKeyDown={onKeyDown}
                                placeholder={secretMode ? 'Escribe un mensaje privado…' : 'Escribe un mensaje…'}
                                aria-label="Mensaje"
                                className="max-h-32 min-h-[2.5rem] min-w-0 flex-1 resize-none rounded-2xl bg-white px-4 py-2.5 text-sm text-stone-800 outline-none ring-1 ring-stone-200 focus:ring-orange-400"
                            />
                            <button
                                disabled={busy || !draft.trim()}
                                className="shrink-0 rounded-full bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-40"
                            >
                                Enviar
                            </button>
                        </div>
                        <p className="px-1 text-[11px] text-stone-500">
                            {secretMode
                                ? 'Los mensajes cifrados solo se abren con la contraseña. El servidor no puede leerlos.'
                                : 'Los mensajes normales son visibles para quien entre en la sala.'}
                        </p>
                    </form>
                </>
            )}
        </div>
    );
}
