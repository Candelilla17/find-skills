import { useState, type FormEvent } from 'react';
import { ArrowRight, BookOpen, Crosshair, MessageCircle, ShieldCheck, Sprout } from 'lucide-react';
import { Api, errorMessage } from '../lib/api';
import { IMG } from '../lib/assets';
import { clearSession, readSession, writeSession } from '../lib/session';

export default function Landing({ notice }: { notice?: string }) {
  const [session, setSession] = useState(readSession);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function join(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await Api.unirse(name);
      writeSession({ id: res.student.id, name: res.student.name });
      window.location.hash = '#/clase';
    } catch (err) {
      setError(errorMessage(err, 'No se pudo entrar a la clase. Intente de nuevo.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="theme-student landing">
      <div className="landing-hero" style={{ backgroundImage: `linear-gradient(180deg, rgba(3,12,9,.25) 0%, rgba(3,12,9,.92) 78%), url('${IMG.naturaleza}')` }}>
        <header className="landing-top">
          <div className="brand">
            <span className="brand-mark">
              <Sprout size={20} aria-hidden="true" />
            </span>
            <div>
              <strong>Academia Ambiental Virtual</strong>
              <small>República de Panamá</small>
            </div>
          </div>
        </header>

        <section className="landing-copy">
          <p className="eyebrow">Aula virtual · Acceso por enlace</p>
          <h1>
            Proteger lo que <span className="gradient-text">nos sostiene</span>
          </h1>
          <p className="lead">
            Legislación ambiental y áreas protegidas de Panamá. Estudie a su ritmo, practique decisiones reales en la sala de simulación y
            conecte con sus compañeros.
          </p>
          <div className="chip-row" aria-label="Contenido del curso">
            <span className="chip"><BookOpen size={14} aria-hidden="true" /> 2 módulos</span>
            <span className="chip"><ShieldCheck size={14} aria-hidden="true" /> Evaluaciones</span>
            <span className="chip"><Crosshair size={14} aria-hidden="true" /> Simulaciones</span>
            <span className="chip"><MessageCircle size={14} aria-hidden="true" /> Chat</span>
          </div>
        </section>
      </div>

      <section className="join-card glass" aria-labelledby="join-title">
        <h2 id="join-title">Entrar a la clase</h2>
        <p className="muted">Sin contraseña. Su nombre identifica su avance en el curso.</p>
        {notice && <p className="notice-warn">{notice}</p>}

        {session && (
          <a className="btn-neon wide" href="#/clase">
            Continuar como {session.name} <ArrowRight size={16} aria-hidden="true" />
          </a>
        )}

        <form onSubmit={join} className="join-form">
          <label htmlFor="student-name">{session ? 'Ingresar con otro nombre' : 'Su nombre completo'}</label>
          <input
            id="student-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. María Gómez"
            maxLength={60}
            autoComplete="name"
            required
          />
          {error && <p className="notice-error" role="alert">{error}</p>}
          <button type="submit" className="btn-neon wide" disabled={busy || name.trim().length < 2}>
            {busy ? 'Entrando…' : 'Entrar a la clase'} <ArrowRight size={16} aria-hidden="true" />
          </button>
          {session && (
            <button
              type="button"
              className="btn-link"
              onClick={() => {
                clearSession();
                setSession(null);
              }}
            >
              Olvidar este navegador
            </button>
          )}
        </form>

        <a className="admin-link" href="#/admin">
          Acceso de administración →
        </a>
      </section>
    </div>
  );
}
