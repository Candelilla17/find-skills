import { useEffect, useState } from 'react';
import { CheckCircle2, LogIn, ShieldCheck } from 'lucide-react';
import { auth, invitesClient } from '@appdeploy/client';
import { Api, errorMessage } from '../lib/api';

type Phase = 'checking' | 'signed-out' | 'ready' | 'done' | 'error';

/* Página a la que llega quien recibe una invitación al equipo de administración. */
export default function Unirse() {
  const [code] = useState<string | null>(() => invitesClient.getPendingCode());
  const [phase, setPhase] = useState<Phase>('checking');
  const [message, setMessage] = useState('');
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    auth
      .getUser()
      .then((user) => {
        if (cancelled) return;
        setPhase(user ? 'ready' : 'signed-out');
      })
      .catch(() => {
        if (!cancelled) setPhase('signed-out');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function accept() {
    if (!code) return;
    setMessage('');
    try {
      const res = await Api.aceptarEquipo(code);
      invitesClient.clearPendingCode();
      setRole(res.role);
      setPhase('done');
    } catch (err) {
      setPhase('error');
      setMessage(errorMessage(err, 'No se pudo aceptar la invitación.'));
    }
  }

  async function signIn() {
    try {
      await auth.signInWithRedirect();
    } catch (err) {
      setMessage(errorMessage(err, 'No se pudo iniciar sesión. Intente de nuevo.'));
    }
  }

  return (
    <div className="theme-admin login-page">
      <section className="login-card">
        <ShieldCheck size={30} aria-hidden="true" className="ok-icon" />
        <p className="eyebrow">Equipo de administración</p>
        <h1>Aceptar invitación</h1>

        {!code && <p className="muted">Este enlace no contiene una invitación válida. Pida al administrador un enlace nuevo.</p>}

        {code && phase === 'checking' && <p className="muted">Verificando su sesión…</p>}

        {code && phase === 'signed-out' && (
          <>
            <p className="muted">Inicie sesión con la cuenta de correo que recibió la invitación para aceptarla.</p>
            <button type="button" className="btn-cyan" onClick={signIn}>
              <LogIn size={16} aria-hidden="true" /> Iniciar sesión
            </button>
          </>
        )}

        {code && phase === 'ready' && (
          <>
            <p className="muted">Al aceptar, recibirá el rol de administrador en la academia.</p>
            <button type="button" className="btn-cyan" onClick={accept}>
              Aceptar invitación
            </button>
          </>
        )}

        {code && phase === 'done' && (
          <>
            <p className="notice-ok" role="status">
              <CheckCircle2 size={14} aria-hidden="true" /> Invitación aceptada{role ? ` · rol: ${role}` : ''}.
            </p>
            <a className="btn-cyan" href="#/admin">
              Ir al centro de mando
            </a>
          </>
        )}

        {message && <p className="notice-error" role="alert">{message}</p>}
        {phase === 'error' && (
          <a className="admin-link" href="#/">
            Volver a la página de estudiantes
          </a>
        )}
      </section>
    </div>
  );
}
