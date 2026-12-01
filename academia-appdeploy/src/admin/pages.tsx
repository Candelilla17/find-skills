import { useState, type FormEvent } from 'react';
import { CheckCircle2, Lock, Radio, Save, Send } from 'lucide-react';
import { Api, errorMessage } from '../lib/api';
import { initials, relative, shortDate, shortTime } from '../lib/format';
import { useChat } from '../lib/useChat';
import ChatPanel from '../components/ChatPanel';
import type { CourseConfig, StudentRow } from '../lib/types';
import { useAdmin } from './AdminApp';

export const ONLINE_MS = 60_000;

/* ---------- Centro de mando ---------- */

export function CentroPage() {
  const { summary, feed, now } = useAdmin();
  const students = summary.students;
  const online = students.filter((s) => now - s.lastSeenAt < ONLINE_MS).length;
  const m1 = students.filter((s) => s.modules[0]?.completed).length;
  const m2 = students.filter((s) => s.modules[1]?.completed).length;
  const sims = students.reduce((n, s) => n + s.simsResolved, 0);
  const avgPoints = students.length ? Math.round(students.reduce((n, s) => n + s.points, 0) / students.length) : 0;
  const sorted = [...students].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="a-stack">
      <section className="kpis" aria-label="Indicadores">
        <Kpi label="Participantes" value={students.length} />
        <Kpi label="En línea ahora" value={online} accent="lime" />
        <Kpi label="Módulo 1 culminado" value={`${m1}/${students.length || 0}`} />
        <Kpi label="Módulo 2 culminado" value={`${m2}/${students.length || 0}`} />
        <Kpi label="Simulaciones resueltas" value={sims} />
        <Kpi label="Puntos promedio" value={avgPoints} />
      </section>

      <div className="a-split">
        <section className="a-panel" aria-labelledby="tabla-title">
          <div className="a-panel-head">
            <h2 id="tabla-title">Estudiantes</h2>
            <small className="muted">Se actualiza al instante cuando alguien avanza</small>
          </div>
          {students.length === 0 ? (
            <p className="empty">Aún no hay participantes. Comparta el enlace de la clase para empezar.</p>
          ) : (
            <div className="table-wrap">
              <table className="a-table">
                <thead>
                  <tr>
                    <th scope="col">Estudiante</th>
                    <th scope="col">Presencia</th>
                    <th scope="col">Módulo 1</th>
                    <th scope="col">Módulo 2</th>
                    <th scope="col">Simulación</th>
                    <th scope="col">Puntos</th>
                    <th scope="col">Avance</th>
                    <th scope="col">Actividad</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((s) => (
                    <StudentRowView key={s.id} s={s} now={now} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="a-panel feed" aria-labelledby="feed-title">
          <div className="a-panel-head">
            <h2 id="feed-title">Actividad en vivo</h2>
            <Radio size={16} aria-hidden="true" />
          </div>
          {feed.length === 0 ? (
            <p className="empty">Esperando actividad de los participantes…</p>
          ) : (
            <ol className="feed-list">
              {feed.map((item) => (
                <li key={item.id}>
                  <time dateTime={new Date(item.at).toISOString()}>{shortTime(item.at)}</time>
                  <span>{item.text}</span>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </div>
  );
}

function Kpi({ label, value, accent }: { label: string; value: string | number; accent?: 'lime' }) {
  return (
    <div className={`kpi ${accent ?? ''}`}>
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}

function StudentRowView({ s, now }: { s: StudentRow; now: number }) {
  const isOnline = now - s.lastSeenAt < ONLINE_MS;
  const m1 = s.modules[0];
  const m2 = s.modules[1];
  return (
    <tr>
      <td>
        <div className="who">
          <span className="a-avatar sm">{initials(s.name)}</span>
          <div>
            <strong>{s.name}</strong>
            <small>desde {shortDate(s.joinedAt)}</small>
          </div>
        </div>
      </td>
      <td>
        <span className={`presence ${isOnline ? 'on' : 'off'}`}>
          <span aria-hidden="true" /> {isOnline ? 'En línea' : relative(s.lastSeenAt, now)}
        </span>
      </td>
      <td>
        <ModuleCell m={m1} label="M1" />
      </td>
      <td>
        {m2 && !m2.open ? (
          <span className="lock-chip">
            <Lock size={12} aria-hidden="true" /> Bloqueado
          </span>
        ) : (
          <ModuleCell m={m2} label="M2" />
        )}
      </td>
      <td className="mono">
        {s.simsResolved}/{s.simsTotal}
      </td>
      <td className="mono">{s.points}</td>
      <td>
        <div className="mini-bar" aria-label={`Avance ${s.percent}%`}>
          <span style={{ width: `${s.percent}%` }} />
        </div>
        <small className="mono">{s.percent}%</small>
      </td>
      <td className="muted small">{relative(s.updatedAt, now)}</td>
    </tr>
  );
}

function ModuleCell({ m, label }: { m: StudentRow['modules'][number] | undefined; label: string }) {
  if (!m) return <span className="muted">—</span>;
  const pct = Math.round((m.unitsDone / m.unitsTotal) * 100);
  return (
    <div className="mod-cell">
      <div className="mini-bar" aria-label={`${label}: ${pct}%`}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <small className="mono">
        {m.unitsDone}/{m.unitsTotal} · {m.quizBest === null ? 'sin evaluación' : `eval ${m.quizBest}`}
        {m.completed && <CheckCircle2 size={12} className="ok-icon" aria-label="culminado" />}
      </small>
    </div>
  );
}

/* ---------- Chat del administrador ---------- */

export function ChatPage() {
  const chat = useChat(() => Api.adminChat(), true);
  const [err, setErr] = useState('');
  return (
    <div className="a-stack">
      {err && <p className="notice-error" role="alert">{err}</p>}
      <ChatPanel
        variant="admin"
        messages={chat.messages}
        loaded={chat.loaded}
        error={chat.error}
        selfTag="admin"
        onSend={async (text) => (await Api.enviarAdminChat(text)).message}
        onSent={chat.add}
        onError={setErr}
      />
    </div>
  );
}

/* ---------- Configuración ---------- */

export function ConfigPage() {
  const { summary, updateConfig } = useAdmin();
  const [form, setForm] = useState<CourseConfig>(summary.config);
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const res = await Api.adminConfig(form);
      updateConfig(res.config);
      setStatus({ kind: 'ok', text: 'Configuración guardada. Los estudiantes la verán al recargar la clase.' });
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err, 'No se pudo guardar la configuración.') });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="a-panel config" onSubmit={save}>
      <h2>Parámetros del curso</h2>
      <label>
        Nota mínima para aprobar (1–100)
        <input
          type="number"
          min={1}
          max={100}
          value={form.passMark}
          onChange={(e) => setForm({ ...form, passMark: Number(e.target.value) })}
        />
      </label>
      <label>
        Nombre del curso
        <input value={form.courseName} maxLength={120} onChange={(e) => setForm({ ...form, courseName: e.target.value })} />
      </label>
      <label>
        Duración
        <input value={form.duration} maxLength={120} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
      </label>
      {status && (
        <p className={status.kind === 'ok' ? 'notice-ok' : 'notice-error'} role="status">
          {status.kind === 'ok' && <CheckCircle2 size={14} aria-hidden="true" />} {status.text}
        </p>
      )}
      <div className="config-actions">
        <button type="submit" className="btn-cyan" disabled={busy}>
          <Save size={16} aria-hidden="true" /> {busy ? 'Guardando…' : 'Guardar cambios'}
        </button>
        <small className="muted">
          <Send size={12} aria-hidden="true" /> Los cambios se aplican de inmediato a las nuevas evaluaciones.
        </small>
      </div>
    </form>
  );
}
