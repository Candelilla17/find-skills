import { createContext, useContext, useEffect, useMemo, useState, type ReactElement } from 'react';
import { auth } from '@appdeploy/client';
import {
  Activity as ActivityIcon,
  CalendarDays,
  GraduationCap,
  Users,
  Library,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageSquare,
  Settings,
  ShieldAlert,
  Video,
  Flag,
} from 'lucide-react';
import { Api, SUBSCRIBE, errorMessage } from '../lib/api';
import { useLiveFeed, useLiveStatus, type LiveStatus } from '../lib/live';
import type { AdminSummary, CourseConfig, StudentRow } from '../lib/types';
import type { AdminSection } from '../lib/route';
import { CentroPage, ChatPage, ConfigPage } from './pages';
import { CalendarioAdmin, ClasesAdmin, EquipoAdmin, ForoAdmin, PortafolioAdmin, RecursosAdmin } from './gestion';

export type FeedItem = { id: string; at: number; text: string };

type AdminCtx = {
  summary: AdminSummary;
  feed: FeedItem[];
  live: LiveStatus;
  now: number;
  updateConfig: (config: CourseConfig) => void;
};

const AdminContext = createContext<AdminCtx | null>(null);

export function useAdmin(): AdminCtx {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin debe usarse dentro de AdminConsole');
  return ctx;
}

type Gate = 'checking' | 'signed-out' | 'signed-in';

export default function AdminApp({ section }: { section: AdminSection }) {
  const [gate, setGate] = useState<Gate>('checking');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let cancelled = false;
    auth
      .getUser()
      .then((user) => {
        if (!cancelled) setGate(user ? 'signed-in' : 'signed-out');
      })
      .catch(() => {
        if (!cancelled) setGate('signed-out');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function signIn() {
    setAuthError('');
    try {
      await auth.signInWithRedirect();
    } catch (err) {
      setAuthError(errorMessage(err, 'No se pudo iniciar sesión. Intente de nuevo.'));
    }
  }

  if (gate === 'checking') {
    return (
      <div className="theme-admin center-page">
        <div className="loader" />
        <p className="muted">Verificando acceso…</p>
      </div>
    );
  }

  if (gate === 'signed-out') {
    return (
      <div className="theme-admin login-page">
        <section className="login-card">
          <p className="eyebrow">Centro de mando · Administración</p>
          <h1>Acceso restringido</h1>
          <p className="muted">
            El propietario de la plataforma entra con su cuenta de AppDeploy y recibe el rol de administrador automáticamente. Los
            estudiantes no necesitan iniciar sesión.
          </p>
          {authError && <p className="notice-error" role="alert">{authError}</p>}
          <button type="button" className="btn-cyan" onClick={signIn}>
            <LogIn size={16} aria-hidden="true" /> Iniciar sesión
          </button>
          <a className="admin-link" href="#/">← Volver a la página de estudiantes</a>
        </section>
      </div>
    );
  }

  return <AdminConsole section={section} onSignOut={() => void auth.signOut().then(() => setGate('signed-out'))} />;
}

function AdminConsole({ section, onSignOut }: { section: AdminSection; onSignOut: () => void }) {
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [error, setError] = useState('');
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const live = useLiveStatus();

  useEffect(() => {
    let cancelled = false;
    Api.adminResumen()
      .then((s) => {
        if (!cancelled) setSummary(s);
      })
      .catch((err) => {
        if (cancelled) return;
        const status = (err as { response?: { status?: number } }).response?.status;
        setError(
          status === 403
            ? 'Su cuenta no tiene permisos de administración en esta plataforma.'
            : errorMessage(err, 'No se pudo cargar el panel.'),
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Reloj local para calcular presencia (no consulta al servidor).
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(t);
  }, []);

  useLiveFeed(summary ? { entityType: 'admin', entityId: 'dashboard', ...SUBSCRIBE.admin } : null, (data) => {
    const ev = data as
      | { type: 'row'; row: StudentRow; activity: { at: number; text: string } }
      | { type: 'presence'; id: string; lastSeenAt: number }
      | { type: 'config'; config: CourseConfig };

    if (ev.type === 'row') {
      setSummary((prev) => {
        if (!prev) return prev;
        const others = prev.students.filter((s) => s.id !== ev.row.id);
        return { ...prev, students: [ev.row, ...others] };
      });
      setFeed((prev) => [{ id: `${ev.activity.at}-${Math.random()}`, at: ev.activity.at, text: ev.activity.text }, ...prev].slice(0, 80));
    } else if (ev.type === 'presence') {
      setSummary((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          students: prev.students.map((s) => (s.id === ev.id ? { ...s, lastSeenAt: ev.lastSeenAt } : s)),
        };
      });
    } else if (ev.type === 'config') {
      setSummary((prev) => (prev ? { ...prev, config: ev.config } : prev));
    }
  });

  const ctx = useMemo<AdminCtx | null>(() => {
    if (!summary) return null;
    return {
      summary,
      feed,
      live,
      now,
      updateConfig: (config) => setSummary((prev) => (prev ? { ...prev, config } : prev)),
    };
  }, [summary, feed, live, now]);

  if (error) {
    return (
      <div className="theme-admin login-page">
        <section className="login-card">
          <ShieldAlert size={30} aria-hidden="true" className="warn-icon" />
          <h1>Sin permisos</h1>
          <p className="muted">{error}</p>
          <button type="button" className="btn-ghost" onClick={onSignOut}>
            <LogOut size={16} aria-hidden="true" /> Cerrar sesión
          </button>
        </section>
      </div>
    );
  }

  if (!ctx) {
    return (
      <div className="theme-admin center-page">
        <div className="loader" />
        <p className="muted">Cargando el centro de mando…</p>
      </div>
    );
  }

  const nav: { key: AdminSection; href: string; label: string; icon: ReactElement }[] = [
    { key: 'centro', href: '#/admin', label: 'Centro de mando', icon: <LayoutDashboard size={18} aria-hidden="true" /> },
    { key: 'calendario', href: '#/admin/calendario', label: 'Calendario', icon: <CalendarDays size={18} aria-hidden="true" /> },
    { key: 'recursos', href: '#/admin/recursos', label: 'Repositorio', icon: <Library size={18} aria-hidden="true" /> },
    { key: 'clases', href: '#/admin/clases', label: 'Clases grabadas', icon: <Video size={18} aria-hidden="true" /> },
    { key: 'foro', href: '#/admin/foro', label: 'Foro', icon: <Flag size={18} aria-hidden="true" /> },
    { key: 'chat', href: '#/admin/chat', label: 'Chat de la clase', icon: <MessageSquare size={18} aria-hidden="true" /> },
    { key: 'portafolio', href: '#/admin/portafolio', label: 'Portafolio docente', icon: <GraduationCap size={18} aria-hidden="true" /> },
    { key: 'equipo', href: '#/admin/equipo', label: 'Equipo', icon: <Users size={18} aria-hidden="true" /> },
    { key: 'config', href: '#/admin/config', label: 'Configuración', icon: <Settings size={18} aria-hidden="true" /> },
  ];

  const titles: Record<AdminSection, string> = {
    centro: 'Avance en tiempo real',
    calendario: 'Calendario académico',
    recursos: 'Repositorio de enlaces',
    clases: 'Clases grabadas',
    foro: 'Moderación del foro',
    chat: 'Chat de la clase',
    portafolio: 'Portafolio docente',
    equipo: 'Equipo de administración',
    config: 'Configuración',
  };

  const liveLabel = live === 'live' ? 'EN VIVO' : live === 'connecting' ? 'CONECTANDO' : 'SIN CONEXIÓN';

  return (
    <AdminContext.Provider value={ctx}>
      <div className="theme-admin admin-shell">
        <div className="a-grid" aria-hidden="true" />
        <aside className="a-side">
          <div className="a-brand">
            <span className="a-logo"><ActivityIcon size={18} aria-hidden="true" /></span>
            <div>
              <strong>Centro de mando</strong>
              <small>Academia Ambiental</small>
            </div>
          </div>
          <nav aria-label="Administración">
            {nav.map((item) => (
              <a key={item.key} href={item.href} className={section === item.key ? 'active' : ''} aria-current={section === item.key ? 'page' : undefined}>
                {item.icon}
                <span>{item.label}</span>
              </a>
            ))}
          </nav>
          <div className="a-foot">
            <div className="a-user">
              <span className="a-avatar">{(ctx.summary.me.name[0] ?? 'A').toUpperCase()}</span>
              <div>
                <strong>{ctx.summary.me.name}</strong>
                <small>{ctx.summary.me.role ?? 'administrador'}</small>
              </div>
            </div>
            <button type="button" className="btn-ghost small" onClick={onSignOut}>
              <LogOut size={14} aria-hidden="true" /> Salir
            </button>
          </div>
        </aside>

        <main className="a-main">
          <header className="a-top">
            <div>
              <p className="a-eyebrow">{ctx.summary.config.courseName}</p>
              <h1>{titles[section]}</h1>
            </div>
            <span className={`a-live ${live}`} role="status">
              <span className="a-pulse" aria-hidden="true" /> {liveLabel}
            </span>
          </header>

          {section === 'centro' && <CentroPage />}
          {section === 'calendario' && <CalendarioAdmin />}
          {section === 'recursos' && <RecursosAdmin />}
          {section === 'clases' && <ClasesAdmin />}
          {section === 'foro' && <ForoAdmin />}
          {section === 'chat' && <ChatPage />}
          {section === 'portafolio' && <PortafolioAdmin />}
          {section === 'equipo' && <EquipoAdmin />}
          {section === 'config' && <ConfigPage />}
        </main>
      </div>
    </AdminContext.Provider>
  );
}

