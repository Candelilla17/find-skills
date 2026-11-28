import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '@appdeploy/client';
import { decryptText, deriveConversationKey, encryptText, importPublicKey } from '../lib/crypto';
import { errorText } from '../lib/errors';
import { getConnectionId, onRealtime, subscribe, unsubscribe } from '../lib/realtime';
import type { Me } from './Main';

type RawMessage = { id: string; sender: string; iv: string; ciphertext: string; created_at: number };
type Msg = { id: string; sender: string; created_at: number; text: string | null };
type Active = { peer: string; conversationId: string; key: CryptoKey };

const inputCls = 'mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 outline-none ring-1 ring-white/10 focus:ring-indigo-500';
const conversationIdFor = (a: string, b: string) => [a, b].sort().join('--');
const aadFor = (conversationId: string, sender: string) => `${conversationId}|${sender}`;

async function toMessage(key: CryptoKey, conversationId: string, raw: RawMessage): Promise<Msg> {
    const base = { id: raw.id, sender: raw.sender, created_at: raw.created_at };
    try {
        return { ...base, text: await decryptText(key, raw, aadFor(conversationId, raw.sender)) };
    } catch {
        return { ...base, text: null };
    }
}

export default function Chat({ me }: { me: Me }) {
    const [peerInput, setPeerInput] = useState('');
    const [passphrase, setPassphrase] = useState('');
    const [active, setActive] = useState<Active | null>(null);
    const [messages, setMessages] = useState<Msg[]>([]);
    const [draft, setDraft] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const bottomRef = useRef<HTMLDivElement>(null);

    // Tiempo real: mensajes nuevos de la conversación activa.
    useEffect(() => {
        if (!active) return;
        const { conversationId, key } = active;
        let cancelled = false;
        subscribe('conversation', conversationId).catch(err => {
            if (!cancelled) setError(errorText(err));
        });
        const off = onRealtime(message => {
            const payload = message?.payload;
            if (message?.type !== 'entity.update' || payload?.entity_type !== 'conversation') return;
            if (payload.entity_id !== conversationId) return;
            const raw: RawMessage | undefined = payload.data?.message;
            if (!raw) return;
            void toMessage(key, conversationId, raw).then(m => {
                if (cancelled) return;
                setMessages(prev => (prev.some(p => p.id === m.id) ? prev : [...prev, m]));
            });
        });
        return () => {
            cancelled = true;
            off();
            unsubscribe('conversation', conversationId).catch(() => undefined);
        };
    }, [active]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    async function openChat(e: FormEvent) {
        e.preventDefault();
        const peer = peerInput.trim().toLowerCase();
        if (!peer) return setError('Escribe el usuario con el que quieres hablar');
        if (peer === me.username) return setError('No puedes abrir un chat contigo mismo');
        if (passphrase.length < 8) return setError('La frase secreta debe tener al menos 8 caracteres');
        setBusy(true);
        setError('');
        try {
            const { data: peerData } = await api.get(`/api/users/${peer}`);
            const conversationId = conversationIdFor(me.username, peer);
            const peerPublic = await importPublicKey(peerData.public_key);
            const key = await deriveConversationKey(me.keys.privateKey, peerPublic, passphrase, conversationId);
            const { data } = await api.get('/api/messages', { params: { conversation_id: conversationId, me: me.username } });
            const decrypted = await Promise.all((data.items as RawMessage[]).map(m => toMessage(key, conversationId, m)));
            setMessages(decrypted);
            setActive({ peer, conversationId, key });
            setPassphrase('');
        } catch (err) {
            setError(errorText(err));
        } finally {
            setBusy(false);
        }
    }

    async function send(e: FormEvent) {
        e.preventDefault();
        const text = draft.trim();
        if (!active || !text) return;
        setBusy(true);
        setError('');
        try {
            const connection_id = await getConnectionId();
            const payload = await encryptText(active.key, text, aadFor(active.conversationId, me.username));
            const { data } = await api.post('/api/messages', {
                conversation_id: active.conversationId,
                sender: me.username,
                connection_id,
                ...payload,
            });
            const saved: RawMessage = data.message;
            setMessages(prev =>
                prev.some(p => p.id === saved.id)
                    ? prev
                    : [...prev, { id: saved.id, sender: me.username, created_at: saved.created_at, text }],
            );
            setDraft('');
        } catch (err) {
            setError(errorText(err));
        } finally {
            setBusy(false);
        }
    }

    if (!active) {
        return (
            <form onSubmit={openChat} className="space-y-4 rounded-2xl bg-slate-900 p-5 ring-1 ring-white/10">
                <div>
                    <h2 className="font-medium">Nuevo chat cifrado</h2>
                    <p className="mt-1 text-xs text-slate-400">
                        Se usan dos claves: la clave 1 sale de vuestras identidades (automática); la clave 2 es una frase secreta que acordáis fuera de la app. Sin ambas no se puede leer nada.
                    </p>
                </div>
                <label className="block text-sm">
                    Usuario con quien hablar
                    <input value={peerInput} onChange={e => setPeerInput(e.target.value)} placeholder="bob-02" className={inputCls} />
                </label>
                <label className="block text-sm">
                    Clave 2: frase secreta compartida (mín. 8)
                    <input type="password" value={passphrase} onChange={e => setPassphrase(e.target.value)} autoComplete="off" className={inputCls} />
                </label>
                {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
                <button disabled={busy} className="w-full rounded-lg bg-indigo-600 py-2.5 font-medium hover:bg-indigo-500 disabled:opacity-50">
                    {busy ? 'Derivando claves…' : 'Abrir chat cifrado'}
                </button>
            </form>
        );
    }

    return (
        <section className="flex min-h-[70vh] flex-1 flex-col rounded-2xl bg-slate-900 ring-1 ring-white/10">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <p className="text-sm">
                    Chat con <span className="font-medium">@{active.peer}</span>{' '}
                    <span className="text-xs text-emerald-400">· cifrado con 2 claves</span>
                </p>
                <button onClick={() => { setActive(null); setMessages([]); }} className="text-xs text-slate-400 hover:text-slate-200">
                    Cerrar
                </button>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-4">
                {messages.length === 0 && <p className="text-center text-sm text-slate-500">Sin mensajes todavía.</p>}
                {messages.map(m => {
                    const mine = m.sender === me.username;
                    return (
                        <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                            <p
                                className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${mine ? 'bg-indigo-600' : 'bg-slate-800'} ${m.text === null ? 'italic text-slate-400' : ''}`}
                            >
                                {m.text === null ? '🔒 No se pudo descifrar (¿frase secreta distinta?)' : m.text}
                            </p>
                        </div>
                    );
                })}
                <div ref={bottomRef} />
            </div>
            {error && <p role="alert" className="px-4 text-sm text-rose-400">{error}</p>}
            <form onSubmit={send} className="flex gap-2 border-t border-white/10 p-3">
                <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Escribe un mensaje cifrado…" className={`${inputCls} mt-0`} />
                <button disabled={busy || !draft.trim()} className="rounded-lg bg-indigo-600 px-4 font-medium hover:bg-indigo-500 disabled:opacity-50">
                    Enviar
                </button>
            </form>
        </section>
    );
}
