import { useEffect, useState, type FormEvent } from 'react';
import { api } from '@appdeploy/client';
import { exportPublicKey, generateIdentity, loadIdentity, saveIdentity } from '../lib/crypto';
import { errorText } from '../lib/errors';
import Chat from './Chat';
import VideoCall from './VideoCall';

export type Me = { username: string; displayName: string; keys: CryptoKeyPair };
type Tab = 'chat' | 'call';

const USER_KEY = 'duokey.username';
const USERNAME_RE = /^[a-z0-9-]{3,20}$/;
const inputCls = 'mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 outline-none ring-1 ring-white/10 focus:ring-indigo-500';

const readSavedUsername = (): string | null => {
    try {
        return localStorage.getItem(USER_KEY);
    } catch {
        return null;
    }
};

const writeSavedUsername = (value: string | null) => {
    try {
        if (value) localStorage.setItem(USER_KEY, value);
        else localStorage.removeItem(USER_KEY);
    } catch {
        // Sin almacenamiento local la sesión dura solo mientras la pestaña esté abierta.
    }
};

export default function Main() {
    const [me, setMe] = useState<Me | null>(null);
    const [tab, setTab] = useState<Tab>('chat');
    const [checking, setChecking] = useState(true);
    const [username, setUsername] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        const saved = readSavedUsername();
        if (!saved) {
            setChecking(false);
            return;
        }
        void (async () => {
            try {
                const keys = await loadIdentity(saved);
                if (!keys) {
                    writeSavedUsername(null);
                    return;
                }
                const { data } = await api.get(`/api/users/${saved}`);
                setMe({ username: saved, displayName: data.display_name, keys });
            } catch (err) {
                setError(errorText(err));
            } finally {
                setChecking(false);
            }
        })();
    }, []);

    async function register(e: FormEvent) {
        e.preventDefault();
        const name = username.trim().toLowerCase();
        const shown = displayName.trim();
        if (!USERNAME_RE.test(name)) return setError('Usuario: 3-20 caracteres, solo a-z, 0-9 y guion');
        if (!shown || shown.length > 40) return setError('Escribe un nombre visible (máximo 40 caracteres)');
        setBusy(true);
        setError('');
        try {
            const keys = await generateIdentity();
            const public_key = await exportPublicKey(keys.publicKey);
            await api.post('/api/users', { username: name, display_name: shown, public_key });
            await saveIdentity(name, keys);
            writeSavedUsername(name);
            setMe({ username: name, displayName: shown, keys });
        } catch (err) {
            setError(errorText(err));
        } finally {
            setBusy(false);
        }
    }

    if (checking) {
        return <div className="grid min-h-screen place-items-center text-slate-400">Cargando…</div>;
    }

    if (!me) {
        return (
            <div className="grid min-h-screen place-items-center p-4">
                <form onSubmit={register} className="w-full max-w-md space-y-4 rounded-2xl bg-slate-900 p-6 shadow-xl ring-1 ring-white/10">
                    <div>
                        <h1 className="text-2xl font-semibold">DuoKey</h1>
                        <p className="mt-1 text-sm text-slate-400">
                            Mensajes con doble clave y videollamadas cifradas. Tu clave privada se queda en este dispositivo.
                        </p>
                    </div>
                    <label className="block text-sm">
                        Usuario
                        <input value={username} onChange={e => setUsername(e.target.value)} placeholder="ana-01" autoComplete="username" className={inputCls} />
                    </label>
                    <label className="block text-sm">
                        Nombre visible
                        <input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Ana" className={inputCls} />
                    </label>
                    {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
                    <button disabled={busy} className="w-full rounded-lg bg-indigo-600 py-2.5 font-medium hover:bg-indigo-500 disabled:opacity-50">
                        {busy ? 'Creando…' : 'Crear identidad en este dispositivo'}
                    </button>
                </form>
            </div>
        );
    }

    const tabCls = (active: boolean) =>
        `rounded-full px-4 py-1.5 text-sm ${active ? 'bg-indigo-600 font-medium' : 'text-slate-400 hover:text-slate-200'}`;

    return (
        <div className="mx-auto flex min-h-screen max-w-4xl flex-col gap-3 p-4">
            <header className="flex flex-wrap items-center justify-between gap-3 py-1">
                <div>
                    <h1 className="text-xl font-semibold">DuoKey</h1>
                    <p className="text-xs text-slate-400">{me.displayName} · @{me.username}</p>
                </div>
                <nav className="flex gap-1 rounded-full bg-slate-900 p-1 ring-1 ring-white/10">
                    <button onClick={() => setTab('chat')} className={tabCls(tab === 'chat')}>Mensajes</button>
                    <button onClick={() => setTab('call')} className={tabCls(tab === 'call')}>Videollamada</button>
                </nav>
                <button
                    onClick={() => {
                        writeSavedUsername(null);
                        setMe(null);
                    }}
                    className="text-xs text-slate-400 hover:text-slate-200"
                >
                    Olvidar este dispositivo
                </button>
            </header>
            {/* Ambas pestañas siguen montadas: cambiar de pestaña no corta la llamada. */}
            <div className={tab === 'chat' ? '' : 'hidden'}>
                <Chat me={me} />
            </div>
            <div className={tab === 'call' ? 'flex flex-1 flex-col' : 'hidden'}>
                <VideoCall me={me} />
            </div>
        </div>
    );
}
