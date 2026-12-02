import { useEffect, useState, type ReactElement } from 'react';
import {
  BookOpen,
  CalendarDays,
  Crosshair,
  GraduationCap,
  Home,
  Info,
  Library,
  LogOut,
  MessageCircle,
  MessageSquare,
  Sprout,
  Star,
  Video,
} from 'lucide-react';
import { Api, errorMessage } from '../lib/api';
import { clearSession, readSession, type StudentSession } from '../lib/session';
import { useLiveStatus } from '../lib/live';
import { initials } from '../lib/format';
import type { Contenido, StudentView } from '../lib/types';
import { StudentContext, type StudentCtx } from './context';
import { Inicio, ModuloPage, SimulacionPage, ChatPage } from './pages';
import { CalendarioPage, ClasesPage, DocentesPage, ForoPage, ProgramaPage, RecursosPage } from './extra-pages';
import type { StudentSection } from '../lib/route';
import Landing from '../views/Landing';

const HEARTBEAT_MS = 30_000;

type Props = { section: StudentSection; moduleId?: number; simId?: string };

export default function StudentApp({ section, moduleId, simId }: Props) {
  const [session] = useState<StudentSession | null>(readSession);
  const [content, setContent] = useState<Contenido | null>(null);
  const [view, setView] = useState<StudentView | null>(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);
  const live = useLiveStatus();

  useEffect(() => {
    if (!session) return undefined;
    let cancelled = false;
    Promise.all([Api.contenido(), Api.clase(session.id)])
      .then(([c, v]) => {
        if (cancelled) return;
        setContent(c);
        setView(v);
      })
      .catch((err) => {
        if (cancelled) return;
        if ((err as { response?: { status?: number } }).response?.status === 404) {
          clearSession();
          window.location.hash = '#/';
          return;
        }
        setError(errorMessage(err, 'No se pudo cargar la clase.'));
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

  // Presencia: un latido periódico (escritura, no consulta). El administrador lo recibe en tiempo real.
  useEffect(() => {
    if (!session) return undefined;
    const beat = () => {
      if (document.visibilityState === 'visible') void Api.ping(session.id).catch(() => undefined);
    };
    beat();
    const t = window.setInterval(beat, HEARTBEAT_MS);
    return () => window.clearInterval(t);
  }, [session]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(t);
  }, [toast]);

  if (!session) return <Landing notice="Ingrese su nombre para entrar a la clase." />;

  if (error) {
    return (
      <div className="theme-student center-page">
        <div className="glass pad">
          <p className="notice-error">{error}</p>
          <a className="btn-neon" href="#/">Volver al inicio</a>
        </div>
      </div>
    );
  }

  if (!content || !view) {
    return (
      <div className="theme-student center-page">
        <div className="loader" aria-label="Cargando" />
        <p className="muted">Preparando su aula…</p>
      </div>
    );
  }

  const ctx: StudentCtx = {
    session,
    content,
    view,
    setView,
    notify: (text, kind = 'ok') => setToast({ text, kind }),
  };

  const nav: { key: StudentSection; href: string; label: string; icon: ReactElement }[] = [
    { key: 'inicio', href: '#/clase', label: 'Inicio', icon: <Home size={18} aria-hidden="true" /> },
    { key: 'programa', href: '#/clase/programa', label: 'Programa', icon: <Info size={18} aria-hidden="true" /> },
    { key: 'modulo', href: '#/clase/modulo/1', label: 'Módulos', icon: <BookOpen size={18} aria-hidden="true" /> },
    { key: 'simulacion', href: '#/clase/simulacion', label: 'Simulación', icon: <Crosshair size={18} aria-hidden="true" /> },
    { key: 'calendario', href: '#/clase/calendario', label: 'Calendario', icon: <CalendarDays size={18} aria-hidden="true" /> },
    { key: 'recursos', href: '#/clase/recursos', label: 'Repositorio', icon: <Library size={18} aria-hidden="true" /> },
    { key: 'clases', href: '#/clase/clases', label: 'Clases', icon: <Video size={18} aria-hidden="true" /> },
    { key: 'foro', href: '#/clase/foro', label: 'Foro', icon: <MessageSquare size={18} aria-hidden="true" /> },
    { key: 'chat', href: '#/clase/chat', label: 'Chat', icon: <MessageCircle size={18} aria-hidden="true" /> },
    { key: 'docentes', href: '#/clase/docentes', label: 'Docentes', icon: <GraduationCap size={18} aria-hidden="true" /> },
  ];

  const points = view.progress.points;

  return (
    <StudentContext.Provider value={ctx}>
      <div className="theme-student app-shell">
        <div className="s-aurora" aria-hidden="true" />
        <header className="s-top">
          <a href="#/clase" className="brand">
            <span className="brand-mark">
              <Sprout size={20} aria-hidden="true" />
            </span>
            <div>
              <strong>{content.course.name}</strong>
              <small>
                <span className={`live-dot ${live}`} aria-hidden="true" /> {live === 'live' ? 'Conectado' : 'Reconectando…'}
              </small>
            </div>
          </a>
          <div className="s-top-right">
            <span className="points-chip" title="Puntos acumulados">
              <Star size={14} aria-hidden="true" /> {points} pts
            </span>
            <span className="avatar" aria-label={`Sesión de ${session.name}`}>
              {initials(session.name)}
            </span>
            <button
              type="button"
              className="icon-btn"
              aria-label="Salir de la clase en este navegador"
              onClick={() => {
                clearSession();
                window.location.hash = '#/';
              }}
            >
              <LogOut size={16} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="s-body">
          <nav className="s-nav" aria-label="Secciones del aula">
            {nav.map((item) => (
              <a
                key={item.key}
                href={item.href}
                className={section === item.key ? 'active' : ''}
                aria-current={section === item.key ? 'page' : undefined}
              >
                {item.icon}
                <span>{item.label}</span>
              </a>
            ))}
          </nav>

          <main className="s-main" key={`${section}-${moduleId ?? ''}-${simId ?? ''}`}>
            {section === 'inicio' && <Inicio />}
            {section === 'programa' && <ProgramaPage />}
            {section === 'modulo' && <ModuloPage moduleId={moduleId ?? 1} />}
            {section === 'simulacion' && <SimulacionPage simId={simId} />}
            {section === 'calendario' && <CalendarioPage />}
            {section === 'recursos' && <RecursosPage />}
            {section === 'clases' && <ClasesPage />}
            {section === 'foro' && <ForoPage />}
            {section === 'chat' && <ChatPage />}
            {section === 'docentes' && <DocentesPage />}
          </main>
        </div>

        {toast && (
          <div className={`toast ${toast.kind}`} role="status">
            {toast.text}
          </div>
        )}
      </div>
    </StudentContext.Provider>
  );
}
