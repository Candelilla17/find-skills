import { useState, type FormEvent } from 'react';
import Room from './components/Room';

const NICK_KEY = 'charla.nickname';

const readNickname = (): string => {
    try {
        return localStorage.getItem(NICK_KEY) ?? '';
    } catch {
        return '';
    }
};

const saveNickname = (value: string) => {
    try {
        localStorage.setItem(NICK_KEY, value);
    } catch {
        // Sin almacenamiento local tendrás que volver a escribir tu apodo al recargar.
    }
};

export default function App() {
    const [nickname, setNickname] = useState(readNickname);
    const [draft, setDraft] = useState('');
    const [error, setError] = useState('');

    function start(e: FormEvent) {
        e.preventDefault();
        const name = draft.trim();
        if (name.length < 2 || name.length > 20) return setError('Tu apodo debe tener entre 2 y 20 caracteres');
        saveNickname(name);
        setNickname(name);
    }

    if (!nickname) {
        return (
            <main className="grid min-h-screen place-items-center px-4">
                <form onSubmit={start} className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-7 text-center shadow-lg ring-1 ring-stone-200">
                    <p className="text-5xl" aria-hidden="true">👋</p>
                    <div>
                        <h1 className="text-2xl font-bold text-stone-800">¡Hola! Bienvenida/o a Charla</h1>
                        <p className="mt-2 text-sm text-stone-500">Elige un apodo y entra a charlar con quien quieras.</p>
                    </div>
                    <input
                        value={draft}
                        onChange={e => setDraft(e.target.value)}
                        placeholder="Tu apodo, p. ej. Ana"
                        aria-label="Tu apodo"
                        maxLength={20}
                        autoFocus
                        className="w-full rounded-2xl bg-stone-50 px-4 py-3 text-center text-stone-800 outline-none ring-1 ring-stone-200 focus:ring-orange-400"
                    />
                    {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
                    <button className="w-full rounded-2xl bg-orange-500 py-3 font-semibold text-white hover:bg-orange-600">
                        Entrar al chat
                    </button>
                </form>
            </main>
        );
    }

    return (
        <main className="mx-auto min-h-screen max-w-2xl px-4 py-4">
            <header className="mb-3 flex items-center justify-between">
                <div>
                    <p className="text-xl font-bold text-stone-800">💬 Charla</p>
                    <p className="text-xs text-stone-500">Hola, {nickname}</p>
                </div>
                <button
                    onClick={() => {
                        saveNickname('');
                        setDraft('');
                        setNickname('');
                    }}
                    className="rounded-full px-3 py-1.5 text-xs text-stone-500 ring-1 ring-stone-200 hover:text-stone-800"
                >
                    Cambiar apodo
                </button>
            </header>
            <Room nickname={nickname} />
        </main>
    );
}
