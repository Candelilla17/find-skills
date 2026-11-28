import { useEffect, useRef, useState } from 'react';
import { acquireMedia, CallSession } from '../lib/call';
import { errorText } from '../lib/errors';
import type { Me } from './Main';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_RE = /^[A-Z0-9]{6}$/;
const newRoomCode = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(6)), b => ROOM_ALPHABET[b % ROOM_ALPHABET.length]).join('');

const buttonCls = 'rounded-full px-4 py-2 text-sm font-medium ring-1 ring-white/10 hover:bg-slate-700 disabled:opacity-50';

function Tile({ stream, label, muted, version }: { stream: MediaStream; label: string; muted?: boolean; version: number }) {
    const ref = useRef<HTMLVideoElement>(null);
    useEffect(() => {
        if (ref.current) ref.current.srcObject = stream;
    }, [stream, version]);
    return (
        <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-800 ring-1 ring-white/10">
            <video ref={ref} autoPlay playsInline muted={muted} className="h-full w-full object-cover" />
            <span className="absolute bottom-2 left-2 max-w-[80%] truncate rounded bg-black/60 px-2 py-0.5 text-xs">{label}</span>
        </div>
    );
}

export default function VideoCall({ me }: { me: Me }) {
    const [codeInput, setCodeInput] = useState('');
    const [session, setSession] = useState<CallSession | null>(null);
    const [version, setVersion] = useState(0);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const [copied, setCopied] = useState(false);
    const sessionRef = useRef<CallSession | null>(null);

    // Al salir de la pantalla, abandona la sala.
    useEffect(() => () => {
        void sessionRef.current?.leave();
    }, []);

    async function join(code: string) {
        if (!ROOM_RE.test(code)) return setNotice('El código de sala tiene 6 caracteres (A-Z y 0-9)');
        setBusy(true);
        setNotice('');
        try {
            const media = await acquireMedia();
            const next = new CallSession(code, me.username, me.displayName, () => setVersion(v => v + 1));
            await next.start(media);
            sessionRef.current = next;
            setSession(next);
            if (!media) setNotice('No se detectó cámara ni micrófono: entras en modo solo escucha.');
        } catch (err) {
            setNotice(errorText(err));
        } finally {
            setBusy(false);
        }
    }

    async function leave() {
        const current = sessionRef.current;
        sessionRef.current = null;
        setSession(null);
        await current?.leave();
    }

    async function run(action: () => void | Promise<void>) {
        try {
            setNotice('');
            await action();
        } catch (err) {
            setNotice(errorText(err));
        }
        setVersion(v => v + 1);
    }

    async function copyCode(code: string) {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch {
            setNotice(`Copia el código manualmente: ${code}`);
        }
    }

    if (!session) {
        return (
            <section className="space-y-4 rounded-2xl bg-slate-900 p-5 ring-1 ring-white/10">
                <div>
                    <h2 className="font-medium">Videollamada</h2>
                    <p className="mt-1 text-xs text-slate-400">Crea una sala y comparte el código, o únete a una existente. Hasta 4-6 personas.</p>
                </div>
                <button
                    disabled={busy}
                    onClick={() => join(newRoomCode())}
                    className="w-full rounded-lg bg-indigo-600 py-2.5 font-medium hover:bg-indigo-500 disabled:opacity-50"
                >
                    {busy ? 'Conectando…' : 'Crear sala nueva'}
                </button>
                <form
                    onSubmit={e => {
                        e.preventDefault();
                        void join(codeInput.trim().toUpperCase());
                    }}
                    className="flex gap-2"
                >
                    <input
                        value={codeInput}
                        onChange={e => setCodeInput(e.target.value.toUpperCase())}
                        maxLength={6}
                        placeholder="Código de sala"
                        className="w-full rounded-lg bg-slate-800 px-3 py-2 font-mono uppercase tracking-widest outline-none ring-1 ring-white/10 focus:ring-indigo-500"
                    />
                    <button disabled={busy} className="rounded-lg bg-slate-700 px-4 font-medium hover:bg-slate-600 disabled:opacity-50">Unirse</button>
                </form>
                {notice && <p role="alert" className="text-sm text-rose-400">{notice}</p>}
            </section>
        );
    }

    const remotes = session.remotePeers();
    const count = remotes.length + 1;
    const cols = count <= 1 ? 'grid-cols-1' : count <= 4 ? 'grid-cols-2' : 'grid-cols-3';

    return (
        <section className="flex flex-1 flex-col gap-3">
            <div className="flex items-center justify-between gap-2 text-sm">
                <p>
                    Sala <span className="font-mono font-semibold tracking-widest">{session.room}</span>
                    <span className="text-slate-400"> · {count} {count === 1 ? 'participante' : 'participantes'}</span>
                </p>
                <button onClick={() => copyCode(session.room)} className="text-xs text-indigo-300 hover:text-indigo-200">
                    {copied ? 'Copiado' : 'Copiar código'}
                </button>
            </div>

            <div className={`grid flex-1 content-start gap-2 ${cols}`}>
                <Tile key="me" stream={session.localStream} label={`${me.displayName} (tú)`} muted version={version} />
                {remotes.map(peer => (
                    <Tile key={peer.id} stream={peer.stream} label={peer.name} version={version} />
                ))}
            </div>

            {notice && <p role="alert" className="text-sm text-rose-400">{notice}</p>}

            <div className="sticky bottom-2 flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-slate-900/95 p-3 ring-1 ring-white/10 backdrop-blur">
                <button onClick={() => run(() => session.toggleMic())} className={`${buttonCls} ${session.micOn ? '' : 'bg-rose-700 hover:bg-rose-600'}`}>
                    {session.micOn ? 'Silenciar' : 'Activar mic'}
                </button>
                <button onClick={() => run(() => session.toggleCam())} className={`${buttonCls} ${session.camOn ? '' : 'bg-rose-700 hover:bg-rose-600'}`}>
                    {session.camOn ? 'Apagar cámara' : 'Encender cámara'}
                </button>
                <button
                    onClick={() => run(() => (session.sharing ? session.stopShare() : session.startShare()))}
                    className={`${buttonCls} ${session.sharing ? 'bg-emerald-700 hover:bg-emerald-600' : ''}`}
                >
                    {session.sharing ? 'Dejar de compartir' : 'Compartir pantalla'}
                </button>
                <button onClick={leave} className="rounded-full bg-rose-600 px-5 py-2 text-sm font-semibold hover:bg-rose-500">
                    Salir
                </button>
            </div>
        </section>
    );
}
