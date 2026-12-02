import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { BookOpen, CalendarDays, ExternalLink, FileText, GraduationCap, Info, Video } from 'lucide-react';
import { Api, canalEstudiante, errorMessage } from '../lib/api';
import { useLiveFeed } from '../lib/live';
import { embedUrl } from '../lib/embed';
import { applyCalendarChange, applyForumChange, byDate, dayBlock, EVENT_LABEL, longDate, MODULE_LABEL, todayKey } from '../lib/aula';
import { shortTime, relative } from '../lib/format';
import type { CalendarEvent, ModuleTarget, Portfolio, Post, Recording, Resource } from '../lib/types';
import { useStudent } from './context';

/* ---------- Programa y bienvenida ---------- */

export function ProgramaPage() {
  const { content } = useStudent();
  const w = content.welcome;
  return (
    <div className="page-stack">
      <header className="page-head">
        <p className="eyebrow">Bienvenida</p>
        <h1>{w.title}</h1>
        <p className="lead">{w.body}</p>
      </header>

      <section className="glass pad">
        <h2 className="section-title">Orientaciones para el estudiante</h2>
        <ol className="orient">
          {w.orientations.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ol>
        <p className="notice-warn">{w.note}</p>
      </section>

      <section aria-label="Programación analítica" className="page-stack">
        <p className="eyebrow">Programación analítica</p>
        {content.modules.map((m) => (
          <article key={m.id} className="glass pad program-mod">
            <p className="eyebrow">Módulo {m.id}</p>
            <h2 className="section-title">{m.title}</h2>
            <p className="muted">{m.goal}</p>
            {m.units.map((u, i) => (
              <div key={u.title} className="program-unit">
                <h3>
                  Unidad {i + 1}. {u.title}
                </h3>
                <p className="muted small">{u.objective}</p>
                <ul className="topics">
                  {u.topics.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            ))}
          </article>
        ))}
      </section>
    </div>
  );
}

/* ---------- Calendario académico (en vivo) ---------- */

export function CalendarioPage() {
  const { notify, session } = useStudent();
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);

  useEffect(() => {
    Api.calendario()
      .then((r) => setEvents(r.events))
      .catch((err) => notify(errorMessage(err, 'No se pudo cargar el calendario.'), 'error'));
  }, []);

  useLiveFeed({ entityType: 'calendario', entityId: 'general', ...canalEstudiante(session.id) }, (data) => {
    setEvents((prev) => (prev ? applyCalendarChange(prev, data) : prev));
  });

  const sorted = useMemo(() => (events ?? []).slice().sort(byDate), [events]);
  const today = todayKey();
  const upcoming = sorted.filter((e) => e.date >= today);
  const past = sorted.filter((e) => e.date < today).reverse();

  return (
    <div className="page-stack">
      <header className="page-head">
        <p className="eyebrow">Calendario académico</p>
        <h1>Sesiones, evaluaciones y actividades</h1>
        <p className="muted">Las novedades aparecen aquí sin necesidad de recargar la página.</p>
      </header>

      {events === null ? (
        <p className="muted">Cargando calendario…</p>
      ) : sorted.length === 0 ? (
        <section className="glass pad">
          <p className="muted">Aún no hay actividades programadas. La administración publicará las fechas aquí.</p>
        </section>
      ) : (
        <>
          <section className="event-list" aria-label="Próximas actividades">
            <h2 className="section-title">Próximas</h2>
            {upcoming.length === 0 && <p className="muted">No hay actividades próximas.</p>}
            {upcoming.map((e) => (
              <EventCard key={e.id} e={e} />
            ))}
          </section>
          {past.length > 0 && (
            <section className="event-list past" aria-label="Actividades anteriores">
              <h2 className="section-title">Anteriores</h2>
              {past.map((e) => (
                <EventCard key={e.id} e={e} />
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}

export function EventCard({ e }: { e: CalendarEvent }) {
  const block = dayBlock(e.date);
  return (
    <article className={`event-card ${e.type}`}>
      <div className="event-day" aria-label={longDate(e.date)}>
        <strong>{block.day}</strong>
        <small>{block.month}</small>
      </div>
      <div className="event-body">
        <span className="chip">{EVENT_LABEL[e.type]}</span>
        <h3>{e.title}</h3>
        <p className="muted small">
          {longDate(e.date)}
          {e.time ? ` · ${e.time}` : ''}
        </p>
        {e.detail && <p>{e.detail}</p>}
      </div>
    </article>
  );
}

/* ---------- Repositorio de enlaces ---------- */

export function RecursosPage() {
  const { notify } = useStudent();
  const [resources, setResources] = useState<Resource[] | null>(null);
  const [filter, setFilter] = useState<'todos' | ModuleTarget>('todos');

  useEffect(() => {
    Api.recursos()
      .then((r) => setResources(r.resources))
      .catch((err) => notify(errorMessage(err, 'No se pudo cargar el repositorio.'), 'error'));
  }, []);

  const shown = (resources ?? []).filter((r) => filter === 'todos' || r.module === filter);

  return (
    <div className="page-stack">
      <header className="page-head">
        <p className="eyebrow">Repositorio</p>
        <h1>Documentos, videos y enlaces</h1>
        <p className="muted">Materiales de consulta publicados por la administración académica.</p>
      </header>

      <div className="filter-row" role="group" aria-label="Filtrar por módulo">
        {(['todos', 0, 1, 2, 3] as const).map((f) => (
          <button
            key={String(f)}
            type="button"
            className={`filter-chip ${filter === f ? 'active' : ''}`}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {f === 'todos' ? 'Todos' : MODULE_LABEL[f]}
          </button>
        ))}
      </div>

      {resources === null ? (
        <p className="muted">Cargando repositorio…</p>
      ) : shown.length === 0 ? (
        <section className="glass pad">
          <p className="muted">No hay recursos en esta sección todavía.</p>
        </section>
      ) : (
        <div className="res-grid">
          {shown.map((r) => (
            <article key={r.id} className="glass res-card">
              <div className="res-head">
                <span className="res-icon">{r.kind === 'Video' ? <Video size={18} aria-hidden="true" /> : <FileText size={18} aria-hidden="true" />}</span>
                <span className="chip">{r.kind}</span>
                <span className="chip">{MODULE_LABEL[r.module]}</span>
              </div>
              <h3>{r.title}</h3>
              {r.description && <p className="muted small">{r.description}</p>}
              <a className="btn-ghost" href={r.url} target="_blank" rel="noopener noreferrer">
                Abrir enlace <ExternalLink size={14} aria-hidden="true" />
              </a>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Clases grabadas ---------- */

export function ClasesPage() {
  const { notify } = useStudent();
  const [recordings, setRecordings] = useState<Recording[] | null>(null);

  useEffect(() => {
    Api.clases()
      .then((r) => setRecordings(r.recordings))
      .catch((err) => notify(errorMessage(err, 'No se pudieron cargar las clases.'), 'error'));
  }, []);

  return (
    <div className="page-stack">
      <header className="page-head">
        <p className="eyebrow">Clases grabadas</p>
        <h1>Sesiones para revisar cuando quiera</h1>
        <p className="muted">Organizadas por módulo. Los videos de YouTube y Vimeo se reproducen aquí mismo.</p>
      </header>

      {recordings === null ? (
        <p className="muted">Cargando clases…</p>
      ) : recordings.length === 0 ? (
        <section className="glass pad">
          <p className="muted">Todavía no se han publicado clases grabadas.</p>
        </section>
      ) : (
        recordings.map((c) => {
          const embed = embedUrl(c.url);
          return (
            <article key={c.id} className="glass pad rec-card">
              <div className="res-head">
                <span className="chip">
                  <Video size={12} aria-hidden="true" /> {MODULE_LABEL[c.module]}
                </span>
                {c.date && <span className="chip">{longDate(c.date)}</span>}
              </div>
              <h2 className="section-title">{c.title}</h2>
              {embed ? (
                <div className="video-frame">
                  <iframe src={embed} title={c.title} loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen />
                </div>
              ) : (
                <a className="btn-ghost" href={c.url} target="_blank" rel="noopener noreferrer">
                  Ver la clase <ExternalLink size={14} aria-hidden="true" />
                </a>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}

/* ---------- Foro (en vivo) ---------- */

export function ForoPage() {
  const { session, view, notify } = useStudent();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Api.foro(session.id)
      .then((r) => setPosts(r.posts))
      .catch((err) => notify(errorMessage(err, 'No se pudo cargar el foro.'), 'error'));
  }, [session.id]);

  useLiveFeed({ entityType: 'foro', entityId: 'general', ...canalEstudiante(session.id) }, (data) => {
    setPosts((prev) => (prev ? applyForumChange(prev, data) : prev));
  });

  async function publish(e: FormEvent) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || busy) return;
    setBusy(true);
    try {
      const res = await Api.publicarForo(session.id, clean);
      setPosts((prev) => (prev ? applyForumChange(prev, { type: 'foro.publicacion', post: res.post }) : [res.post]));
      setText('');
    } catch (err) {
      notify(errorMessage(err, 'No se pudo publicar.'), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <header className="page-head">
        <p className="eyebrow">Foro académico</p>
        <h1>Debate sobre protección ambiental</h1>
        <p className="muted">Comparta análisis, preguntas y experiencias relacionadas con los módulos.</p>
      </header>

      <form className="glass pad foro-form" onSubmit={publish}>
        <label htmlFor="foro-text">Su aporte</label>
        <textarea id="foro-text" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Escriba su participación…" />
        <div className="chat-form-foot">
          <span className="muted small">{text.length}/1000</span>
          <button type="submit" className="btn-neon" disabled={busy || text.trim().length === 0}>
            {busy ? 'Publicando…' : 'Publicar aporte'}
          </button>
        </div>
      </form>

      {posts === null ? (
        <p className="muted">Cargando participaciones…</p>
      ) : posts.length === 0 ? (
        <section className="glass pad">
          <p className="muted">Aún no hay participaciones. Inicie la conversación.</p>
        </section>
      ) : (
        <div className="foro-list">
          {posts
            .slice()
            .reverse()
            .map((p) => {
              const mine = p.authorTag === view.student.tag;
              return (
                <article key={p.id} className={`glass pad post ${mine ? 'mine' : ''}`}>
                  <header>
                    <strong>{p.authorRole === 'admin' ? 'Administración' : p.authorName}</strong>
                    <small className="muted">
                      {relative(p.createdAt, Date.now())} · {shortTime(p.createdAt)}
                    </small>
                  </header>
                  <p>{p.text}</p>
                </article>
              );
            })}
        </div>
      )}
    </div>
  );
}

/* ---------- Docentes (portafolio) ---------- */

export function DocentesPage() {
  const { notify } = useStudent();
  const [p, setP] = useState<Portfolio | null>(null);

  useEffect(() => {
    Api.portafolio()
      .then((r) => setP(r.portafolio))
      .catch((err) => notify(errorMessage(err, 'No se pudo cargar el portafolio.'), 'error'));
  }, []);

  if (!p) return <p className="muted">Cargando portafolio…</p>;

  return (
    <div className="page-stack">
      <header className="page-head">
        <p className="eyebrow">Portafolio docente</p>
        <h1>{p.name}</h1>
        <p className="lead">{p.title}</p>
      </header>
      <section className="glass pad portfolio">
        <Field label="Especialidad" value={p.specialty} icon={<BookOpen size={16} aria-hidden="true" />} />
        <Field label="Formación" value={p.education} icon={<GraduationCap size={16} aria-hidden="true" />} />
        <Field label="Experiencia" value={p.experience} icon={<Info size={16} aria-hidden="true" />} />
        {p.quote && <blockquote className="quote">“{p.quote}”</blockquote>}
      </section>
      <p className="muted small">
        <CalendarDays size={12} aria-hidden="true" /> Última actualización: {p.updatedAt ? longDate(new Date(p.updatedAt).toISOString().slice(0, 10)) : 'pendiente'}
      </p>
    </div>
  );
}

function Field({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  if (!value) return null;
  return (
    <div className="field-row">
      <span className="field-icon">{icon}</span>
      <div>
        <small className="muted">{label}</small>
        <p>{value}</p>
      </div>
    </div>
  );
}
