import { useState, type FormEvent } from 'react';
import { decryptMessage } from '../lib/crypto';

export type EncPayload = { salt: string; iv: string; ciphertext: string };
export type ChatMessage = {
    id: string;
    nickname: string;
    text: string | null;
    encrypted: boolean;
    enc: EncPayload | null;
    created_at: number;
};

const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export default function MessageBubble({
    message,
    room,
    mine,
    known,
}: {
    message: ChatMessage;
    room: string;
    mine: boolean;
    /** Texto que este navegador ya conoce (p. ej. el mensaje que acaba de enviar). */
    known?: string;
}) {
    const [unlocked, setUnlocked] = useState<string | null>(null);
    const revealed = unlocked ?? known ?? null;
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function unlock(e: FormEvent) {
        e.preventDefault();
        if (!message.enc) return;
        setBusy(true);
        setError('');
        try {
            setUnlocked(await decryptMessage(message.enc, password, room));
            setPassword('');
        } catch {
            setError('Contraseña incorrecta. Prueba otra vez.');
        } finally {
            setBusy(false);
        }
    }

    const bubble = mine
        ? 'rounded-br-md bg-orange-500 text-white'
        : 'rounded-bl-md bg-white text-stone-800 ring-1 ring-stone-200';

    return (
        <div className={`flex gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
            <div
                aria-hidden="true"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-teal-100 text-sm font-semibold text-teal-800"
            >
                {message.nickname.charAt(0).toUpperCase()}
            </div>
            <div className={`flex max-w-[80%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
                <p className="px-1 text-xs text-stone-500">
                    {mine ? 'Tú' : message.nickname} · {clock(message.created_at)}
                </p>
                <div className={`mt-0.5 rounded-2xl px-3.5 py-2 shadow-sm ${bubble}`}>
                    {!message.encrypted && <p className="whitespace-pre-wrap break-words">{message.text}</p>}

                    {message.encrypted && revealed !== null && (
                        <>
                            <p className="whitespace-pre-wrap break-words">{revealed}</p>
                            <p className="mt-1 text-xs opacity-80">🔓 Solo visible en tu pantalla</p>
                        </>
                    )}

                    {message.encrypted && revealed === null && (
                        <form onSubmit={unlock} className="space-y-2">
                            <p className="text-sm font-medium">🔒 Mensaje cifrado</p>
                            <div className="flex gap-2">
                                <input
                                    type="password"
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    placeholder="Contraseña"
                                    aria-label="Contraseña para abrir el mensaje"
                                    autoComplete="off"
                                    className="min-w-0 flex-1 rounded-lg bg-white px-2.5 py-1.5 text-sm text-stone-800 outline-none ring-1 ring-stone-300 focus:ring-orange-400"
                                />
                                <button
                                    disabled={busy || !password}
                                    className="rounded-lg bg-stone-800 px-3 text-sm font-medium text-white disabled:opacity-40"
                                >
                                    Abrir
                                </button>
                            </div>
                            {error && <p role="alert" className="text-xs font-medium text-red-700">{error}</p>}
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
