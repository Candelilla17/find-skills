import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Save, Trash2, UserMinus, UserPlus } from 'lucide-react';
import { Api, errorMessage, SUBSCRIBE } from '../lib/api';
import { useLiveFeed } from '../lib/live';
import { applyCalendarChange, applyForumChange, byDate, EVENT_LABEL, longDate, MODULE_LABEL, removeById, todayKey, upsertById } from '../lib/aula';
import { relative, shortTime } from '../lib/format';
import { RESOURCE_KINDS_LIST } from './options';
import type { CalendarEvent, EventType, ModuleTarget, Portfolio, Post, Recording, Resource, Team } from '../lib/types';

type Status = { kind: 'ok' | 'error'; text: string } | null;

function StatusLine({ status }: { status: Status }) {
  if (!status) return null;
  return (
    <p className={status.kind === 'ok' ? 'notice-ok' : 'notice-error'} role="status">
      {status.kind === 'ok' && <CheckCircle2 size={14} aria-hidden="true" />} {status.text}
    </p>
  );
}

function ModuleSelect({ value, onChange }: { value: ModuleTarget; onChange: (m: ModuleTarget) => void }) {
  return (
    <label>
      Módulo
      <select value={value} onChange={(e) => onChange(Number(e.target.value) as ModuleTarget)}>
        {([0, 1, 2, 3] as const).map((m) => (
          <option key={m} value={m}>
            {MODULE_LABEL[m]}
          </option>
        ))}
      </select>
    </label>
  );
}

/* ---------- Calendario ---------- */

export function CalendarioAdmin() {
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ date: todayKey(), time: '', type: 'sesion' as EventType, title: '', detail: '' });

  useEffect(() => {
    Api.calendario()
      .then((r) => setEvents(r.events))
      .catch((err) => setStatus({ kind: 'error', text: errorMessage(err, 'No se pudo cargar el calendario.') }));
  }, []);

  useLiveFeed({ entityType: 'calendario', entityId: 'general', ...SUBSCRIBE.calendario }, (data) => {
    setEvents((prev) => (prev ? applyCalendarChange(prev, data) : prev));
  });

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const res = await Api.adminCrearEvento(form);
      setEvents((prev) => (prev ? upsertById(prev, res.evento) : [res.evento]));
      setForm({ ...form, title: '', detail: '' });
      setStatus({ kind: 'ok', text: 'Actividad publicada. Los estudiantes la ven de inmediato.' });
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err, 'No se pudo publicar la actividad.') });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm('¿Eliminar esta actividad del calendario?')) return;
    try {
      await Api.adminBorrarEvento(id);
      setEvents((prev) => (prev ? removeById(prev, id) : prev));
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err, 'No se pudo eliminar.') });
    }
  }

  return (
    <div className="a-stack">
      <form className="a-panel config" onSubmit={save} aria-label="Nueva actividad">
        <h2>Nueva actividad</h2>
        <label>
          Fecha
          <input type="date" value={form.date} required onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </label>
        <label>
          Hora (opcional)
          <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
        </label>
        <label>
          Tipo
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as EventType })}>
            {(Object.keys(EVENT_LABEL) as EventType[]).map((t) => (
              <option key={t} value={t}>
                {EVENT_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Título
          <input value={form.title} minLength={3} maxLength={120} required onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </label>
        <label>
          Descripción
          <textarea rows={3} maxLength={500} value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} />
        </label>
        <StatusLine status={status} />
        <div className="config-actions">
          <button type="submit" className="btn-cyan" disabled={busy}>
            <Save size={16} aria-hidden="true" /> {busy ? 'Publicando…' : 'Publicar actividad'}
          </button>
        </div>
      </form>

      <section className="a-panel" aria-labelledby="cal-list">
        <h2 id="cal-list">Actividades programadas</h2>
        {events === null ? (
          <p className="empty">Cargando…</p>
        ) : events.length === 0 ? (
          <p className="empty">No hay actividades publicadas.</p>
        ) : (
          <ul className="admin-list">
            {events
              .slice()
              .sort(byDate)
              .map((e) => (
                <li key={e.id}>
                  <div>
                    <strong>{e.title}</strong>
                    <small className="muted">
                      {EVENT_LABEL[e.type]} · {longDate(e.date)}
                      {e.time ? ` · ${e.time}` : ''}
                    </small>
                  </div>
                  <button type="button" className="btn-ghost small danger" onClick={() => remove(e.id)} aria-label={`Eliminar ${e.title}`}>
                    <Trash2 size={14} aria-hidden="true" /> Eliminar
                  </button>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------- Repositorio ---------- */

export function RecursosAdmin() {
  const [items, setItems] = useState<Resource[] | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: '', kind: 'PDF' as Resource['kind'], module: 0 as ModuleTarget, url: '', description: '' });

  useEffect(() => {
    Api.recursos()
      .then((r) => setItems(r.resources))
      .catch((err) => setStatus({ kind: 'error', text: errorMessage(err) }));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const res = await Api.adminCrearRecurso(form);
      setItems((prev) => (prev ? [res.recurso, ...prev] : [res.recurso]));
      setForm({ ...form, title: '', url: '', description: '' });
      setStatus({ kind: 'ok', text: 'Recurso publicado en el repositorio.' });
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err, 'No se pudo publicar el recurso.') });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm('¿Eliminar este recurso del repositorio?')) return;
    try {
      await Api.adminBorrarRecurso(id);
      setItems((prev) => (prev ? removeById(prev, id) : prev));
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err, 'No se pudo eliminar.') });
    }
  }

  return (
    <div className="a-stack">
      <form className="a-panel config" onSubmit={save} aria-label="Nuevo recurso">
        <h2>Nuevo recurso</h2>
        <label>
          Título
          <input value={form.title} minLength={3} maxLength={120} required onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </label>
        <label>
          Tipo de recurso
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Resource['kind'] })}>
            {RESOURCE_KINDS_LIST.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <ModuleSelect value={form.module} onChange={(m) => setForm({ ...form, module: m })} />
        <label>
          Enlace (https://)
          <input type="url" value={form.url} required maxLength={500} placeholder="https://…" onChange={(e) => setForm({ ...form, url: e.target.value })} />
        </label>
        <label>
          Descripción
          <textarea rows={2} maxLength={300} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <p className="muted small">Los archivos se publican como enlace: súbalos a su almacenamiento institucional y pegue aquí la dirección.</p>
        <StatusLine status={status} />
        <div className="config-actions">
          <button type="submit" className="btn-cyan" disabled={busy}>
            <Save size={16} aria-hidden="true" /> {busy ? 'Publicando…' : 'Publicar recurso'}
          </button>
        </div>
      </form>

      <section className="a-panel" aria-labelledby="res-list">
        <h2 id="res-list">Recursos publicados</h2>
        {items === null ? (
          <p className="empty">Cargando…</p>
        ) : items.length === 0 ? (
          <p className="empty">El repositorio está vacío.</p>
        ) : (
          <ul className="admin-list">
            {items.map((r) => (
              <li key={r.id}>
                <div>
                  <strong>{r.title}</strong>
                  <small className="muted">
                    {r.kind} · {MODULE_LABEL[r.module]} · {relative(r.createdAt, Date.now())}
                  </small>
                </div>
                <button type="button" className="btn-ghost small danger" onClick={() => remove(r.id)} aria-label={`Eliminar ${r.title}`}>
                  <Trash2 size={14} aria-hidden="true" /> Eliminar
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------- Clases grabadas ---------- */

export function ClasesAdmin() {
  const [items, setItems] = useState<Recording[] | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: '', module: 0 as ModuleTarget, url: '', date: '' });

  useEffect(() => {
    Api.clases()
      .then((r) => setItems(r.recordings))
      .catch((err) => setStatus({ kind: 'error', text: errorMessage(err) }));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const res = await Api.adminCrearClase(form);
      setItems((prev) => (prev ? [res.clase, ...prev] : [res.clase]));
      setForm({ ...form, title: '', url: '' });
      setStatus({ kind: 'ok', text: 'Clase publicada.' });
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err, 'No se pudo publicar la clase.') });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm('¿Eliminar esta clase grabada?')) return;
    try {
      await Api.adminBorrarClase(id);
      setItems((prev) => (prev ? removeById(prev, id) : prev));
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err, 'No se pudo eliminar.') });
    }
  }

  return (
    <div className="a-stack">
      <form className="a-panel config" onSubmit={save} aria-label="Nueva clase grabada">
        <h2>Nueva clase grabada</h2>
        <label>
          Título
          <input value={form.title} minLength={3} maxLength={120} required onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </label>
        <ModuleSelect value={form.module} onChange={(m) => setForm({ ...form, module: m })} />
        <label>
          Enlace del video (https://, YouTube o Vimeo)
          <input type="url" value={form.url} required maxLength={500} placeholder="https://www.youtube.com/watch?v=…" onChange={(e) => setForm({ ...form, url: e.target.value })} />
        </label>
        <label>
          Fecha de la sesión (opcional)
          <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </label>
        <StatusLine status={status} />
        <div className="config-actions">
          <button type="submit" className="btn-cyan" disabled={busy}>
            <Save size={16} aria-hidden="true" /> {busy ? 'Publicando…' : 'Publicar clase'}
          </button>
        </div>
      </form>

      <section className="a-panel" aria-labelledby="rec-list">
        <h2 id="rec-list">Clases publicadas</h2>
        {items === null ? (
          <p className="empty">Cargando…</p>
        ) : items.length === 0 ? (
          <p className="empty">No hay clases grabadas.</p>
        ) : (
          <ul className="admin-list">
            {items.map((c) => (
              <li key={c.id}>
                <div>
                  <strong>{c.title}</strong>
                  <small className="muted">
                    {MODULE_LABEL[c.module]}
                    {c.date ? ` · ${longDate(c.date)}` : ''}
                  </small>
                </div>
                <button type="button" className="btn-ghost small danger" onClick={() => remove(c.id)} aria-label={`Eliminar ${c.title}`}>
                  <Trash2 size={14} aria-hidden="true" /> Eliminar
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------- Moderación del foro ---------- */

export function ForoAdmin() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [status, setStatus] = useState<Status>(null);

  useEffect(() => {
    Api.adminForo()
      .then((r) => setPosts(r.posts))
      .catch((err) => setStatus({ kind: 'error', text: errorMessage(err) }));
  }, []);

  useLiveFeed({ entityType: 'foro', entityId: 'general', ...SUBSCRIBE.foro }, (data) => {
    setPosts((prev) => (prev ? applyForumChange(prev, data) : prev));
  });

  async function remove(id: string) {
    if (!window.confirm('¿Eliminar esta publicación del foro?')) return;
    try {
      await Api.adminBorrarPublicacion(id);
      setPosts((prev) => (prev ? removeById(prev, id) : prev));
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err, 'No se pudo eliminar la publicación.') });
    }
  }

  return (
    <div className="a-stack">
      <StatusLine status={status} />
      <section className="a-panel" aria-labelledby="foro-mod">
        <div className="a-panel-head">
          <h2 id="foro-mod">Participaciones</h2>
          <small className="muted">Las nuevas publicaciones aparecen en vivo.</small>
        </div>
        {posts === null ? (
          <p className="empty">Cargando…</p>
        ) : posts.length === 0 ? (
          <p className="empty">Aún no hay participaciones en el foro.</p>
        ) : (
          <ul className="admin-list">
            {posts
              .slice()
              .reverse()
              .map((p) => (
                <li key={p.id}>
                  <div>
                    <strong>{p.authorName}</strong>
                    <small className="muted">
                      {shortTime(p.createdAt)} · {relative(p.createdAt, Date.now())}
                    </small>
                    <p>{p.text}</p>
                  </div>
                  <button type="button" className="btn-ghost small danger" onClick={() => remove(p.id)} aria-label={`Eliminar publicación de ${p.authorName}`}>
                    <Trash2 size={14} aria-hidden="true" /> Eliminar
                  </button>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------- Equipo ---------- */

export function EquipoAdmin() {
  const [team, setTeam] = useState<Team | null>(null);
  const [email, setEmail] = useState('');
  const [invite, setInvite] = useState<{ joinUrl: string; emailed: boolean } | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  function load() {
    Api.equipo()
      .then(setTeam)
      .catch((err) => setStatus({ kind: 'error', text: errorMessage(err, 'No se pudo cargar el equipo.') }));
  }

  useEffect(load, []);

  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    setInvite(null);
    try {
      const res = await Api.invitarEquipo(email);
      setInvite({ joinUrl: res.joinUrl, emailed: res.emailed });
      setEmail('');
      setStatus({ kind: 'ok', text: res.emailed ? 'Invitación enviada por correo.' : 'Invitación creada. Envíe el enlace a esa persona.' });
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err, 'No se pudo crear la invitación.') });
    } finally {
      setBusy(false);
    }
  }

  async function remove(userId: string, name: string | null) {
    if (!window.confirm(`¿Quitar a ${name ?? 'este usuario'} del equipo de administración?`)) return;
    try {
      await Api.quitarEquipo(userId);
      setStatus({ kind: 'ok', text: 'Miembro retirado del equipo.' });
      load();
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err, 'No se pudo retirar al miembro.') });
    }
  }

  return (
    <div className="a-stack">
      <form className="a-panel config" onSubmit={send} aria-label="Invitar administrador">
        <h2>Invitar administrador</h2>
        <p className="muted small">La persona recibe el rol de administrador al aceptar la invitación con su propia cuenta de AppDeploy.</p>
        <label>
          Correo electrónico
          <input type="email" value={email} required maxLength={160} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {invite && (
          <div className="invite-box">
            <p className="small">{invite.emailed ? 'Se envió el enlace al correo indicado.' : 'Enlace de invitación (válido 14 días):'}</p>
            {!invite.emailed && <code className="invite-link">{invite.joinUrl}</code>}
          </div>
        )}
        <StatusLine status={status} />
        <div className="config-actions">
          <button type="submit" className="btn-cyan" disabled={busy || email.trim().length === 0}>
            <UserPlus size={16} aria-hidden="true" /> {busy ? 'Creando…' : 'Crear invitación'}
          </button>
        </div>
      </form>

      <section className="a-panel" aria-labelledby="team-list">
        <h2 id="team-list">Equipo de administración</h2>
        {team === null ? (
          <p className="empty">Cargando…</p>
        ) : (
          <ul className="admin-list">
            {team.members.map((m) => (
              <li key={m.userId}>
                <div>
                  <strong>{m.name ?? 'Usuario'}</strong>
                  <small className="muted">
                    {m.email ?? 'correo no disponible'} · {m.role === 'owner' ? 'Propietario' : 'Administrador'}
                  </small>
                </div>
                {m.role !== 'owner' && (
                  <button type="button" className="btn-ghost small danger" onClick={() => remove(m.userId, m.name)} aria-label={`Quitar a ${m.name ?? 'usuario'}`}>
                    <UserMinus size={14} aria-hidden="true" /> Quitar
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------- Portafolio docente ---------- */

export function PortafolioAdmin() {
  const [form, setForm] = useState({ name: '', title: '', specialty: '', education: '', experience: '', quote: '' });
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Api.portafolio()
      .then((r: { portafolio: Portfolio }) => {
        const p = r.portafolio;
        setForm({ name: p.name, title: p.title, specialty: p.specialty, education: p.education, experience: p.experience, quote: p.quote });
      })
      .catch((err) => setStatus({ kind: 'error', text: errorMessage(err) }));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      await Api.adminPortafolio(form);
      setStatus({ kind: 'ok', text: 'Portafolio actualizado. Los estudiantes lo ven de inmediato al recargar.' });
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err, 'No se pudo guardar el portafolio.') });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="a-panel config" onSubmit={save} aria-label="Portafolio docente">
      <h2>Portafolio docente</h2>
      <label>
        Nombre completo
        <input value={form.name} minLength={3} maxLength={120} required onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      <label>
        Cargo
        <input value={form.title} minLength={3} maxLength={160} required onChange={(e) => setForm({ ...form, title: e.target.value })} />
      </label>
      <label>
        Especialidad
        <input value={form.specialty} maxLength={160} onChange={(e) => setForm({ ...form, specialty: e.target.value })} />
      </label>
      <label>
        Formación
        <textarea rows={3} maxLength={600} value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} />
      </label>
      <label>
        Experiencia
        <textarea rows={4} maxLength={800} value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} />
      </label>
      <label>
        Frase institucional
        <textarea rows={2} maxLength={300} value={form.quote} onChange={(e) => setForm({ ...form, quote: e.target.value })} />
      </label>
      <StatusLine status={status} />
      <div className="config-actions">
        <button type="submit" className="btn-cyan" disabled={busy}>
          <Save size={16} aria-hidden="true" /> {busy ? 'Guardando…' : 'Guardar portafolio'}
        </button>
      </div>
    </form>
  );
}
