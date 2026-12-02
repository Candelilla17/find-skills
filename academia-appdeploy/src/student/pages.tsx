import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ChevronRight, Crosshair, Lock, MessageSquare, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { Api, canalEstudiante, errorMessage } from '../lib/api';
import { IMG } from '../lib/assets';
import { useChat } from '../lib/useChat';
import ChatPanel from '../components/ChatPanel';
import { useStudent } from './context';
import type { ModuleContent, Scenario, StepOutcome, StudentView } from '../lib/types';

/* ---------- Inicio ---------- */

export function Inicio() {
  const { content, view } = useStudent();
  const { resumen, progress } = view;
  const modules = content.modules;
  const totalUnits = modules.reduce((n, m) => n + m.units.length, 0);
  const doneUnits = resumen.modules.reduce((n, m) => n + m.unitsDone, 0);

  const nextModule = resumen.modules.find((m) => !m.completed);
  const nextSim = content.scenarios.find((s) => !progress.sims[s.id] || progress.sims[s.id].best === null);
  const next = nextModule
    ? { href: `#/clase/modulo/${nextModule.id}`, label: `Continuar: Módulo ${nextModule.id}` }
    : nextSim
      ? { href: `#/clase/simulacion/${nextSim.id}`, label: `Practicar: ${nextSim.title}` }
      : { href: '#/clase/chat', label: 'Curso completado · Comparta con su grupo' };

  return (
    <div className="page-stack">
      <section className="hero-card" style={{ backgroundImage: `linear-gradient(105deg, rgba(3,14,10,.96) 35%, rgba(3,14,10,.35)), url('${IMG.grupo}')` }}>
        <div className="hero-copy">
          <p className="eyebrow">Su ruta de aprendizaje</p>
          <h1>
            Hola, <span className="gradient-text">{view.student.name.split(' ')[0]}</span>
          </h1>
          <p className="lead">
            {content.course.duration} · Nota mínima para aprobar: <strong>{content.course.passMark}</strong>
          </p>
          <a className="btn-neon" href={next.href}>
            {next.label} <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
        <Ring percent={resumen.percent} />
      </section>

      <section className="stat-row">
        <Stat label="Unidades" value={`${doneUnits}/${totalUnits}`} />
        <Stat label="Módulos culminados" value={`${resumen.modules.filter((m) => m.completed).length}/${modules.length}`} />
        <Stat label="Simulaciones resueltas" value={`${resumen.simsResolved}/${resumen.simsTotal}`} />
        <Stat label="Puntos" value={String(progress.points)} />
      </section>

      <section className="path" aria-label="Ruta del curso">
        {modules.map((m, i) => {
          const row = resumen.modules[i];
          return (
            <ModuleCard key={m.id} mod={m} open={row.open} done={row.completed} unitsDone={row.unitsDone} unitsTotal={row.unitsTotal} quizBest={row.quizBest} />
          );
        })}
        <a className="path-card sim" href="#/clase/simulacion">
          <span className="path-icon"><Crosshair size={20} aria-hidden="true" /></span>
          <div className="path-body">
            <strong>Sala de simulación</strong>
            <small>
              {resumen.simsResolved} de {resumen.simsTotal} escenarios resueltos
            </small>
          </div>
          <ChevronRight size={18} aria-hidden="true" />
        </a>
        <a className="path-card chat" href="#/clase/chat">
          <span className="path-icon"><MessageSquare size={20} aria-hidden="true" /></span>
          <div className="path-body">
            <strong>Chat de la clase</strong>
            <small>Conversación con sus compañeros y la administración</small>
          </div>
          <ChevronRight size={18} aria-hidden="true" />
        </a>
      </section>
    </div>
  );
}

function ModuleCard({
  mod,
  open,
  done,
  unitsDone,
  unitsTotal,
  quizBest,
}: {
  mod: ModuleContent;
  open: boolean;
  done: boolean;
  unitsDone: number;
  unitsTotal: number;
  quizBest: number | null;
}) {
  const pct = Math.round((unitsDone / unitsTotal) * 100);
  if (!open) {
    return (
      <div className="path-card locked" aria-label={`Módulo ${mod.id} bloqueado`}>
        <span className="path-icon"><Lock size={20} aria-hidden="true" /></span>
        <div className="path-body">
          <strong>Módulo {mod.id} · bloqueado</strong>
          <small>Se habilita al culminar el Módulo {mod.id - 1}.</small>
        </div>
      </div>
    );
  }
  return (
    <a className={`path-card ${done ? 'done' : ''}`} href={`#/clase/modulo/${mod.id}`}>
      <span className="path-icon"><BookOpen size={20} aria-hidden="true" /></span>
      <div className="path-body">
        <strong>
          Módulo {mod.id} · {mod.title}
        </strong>
        <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`Avance del módulo ${mod.id}`}>
          <span style={{ width: `${pct}%` }} />
        </div>
        <small>
          {unitsDone}/{unitsTotal} unidades{quizBest !== null ? ` · evaluación ${quizBest}/100` : ''}
          {done ? ' · culminado' : ''}
        </small>
      </div>
      <ChevronRight size={18} aria-hidden="true" />
    </a>
  );
}

function Ring({ percent }: { percent: number }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" role="img" aria-label={`Avance del curso ${percent}%`}>
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={r} className="ring-track" />
        <circle cx="60" cy="60" r={r} className="ring-value" strokeDasharray={c} strokeDashoffset={c - (c * percent) / 100} />
      </svg>
      <div className="ring-label">
        <strong>{percent}%</strong>
        <small>del curso</small>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}

/* ---------- Módulo ---------- */

export function ModuloPage({ moduleId }: { moduleId: number }) {
  const { session, content, view, setView, notify } = useStudent();
  const mod = content.modules.find((m) => m.id === moduleId);
  const row = view.resumen.modules.find((m) => m.id === moduleId);

  if (!mod || !row) {
    return (
      <div className="glass pad">
        <p>Este módulo no existe.</p>
        <a className="btn-ghost" href="#/clase">Volver al inicio</a>
      </div>
    );
  }

  if (!row.open) {
    return (
      <div className="glass pad locked-panel">
        <Lock size={28} aria-hidden="true" />
        <h2>Módulo {mod.id} bloqueado</h2>
        <p className="muted">Se habilita al culminar el Módulo {mod.id - 1} con {content.course.passMark} puntos o más.</p>
        <a className="btn-ghost" href="#/clase/modulo/1">
          <ArrowLeft size={16} aria-hidden="true" /> Ir al Módulo 1
        </a>
      </div>
    );
  }

  const allUnitsDone = row.unitsDone === row.unitsTotal;
  const nextMod = content.modules.find((m) => m.id === moduleId + 1);

  return (
    <div className="page-stack">
      <header className="page-head">
        <a href="#/clase" className="back"><ArrowLeft size={14} aria-hidden="true" /> Inicio</a>
        <p className="eyebrow">Módulo {mod.id}</p>
        <h1>{mod.title}</h1>
        <p className="lead">{mod.subtitle}</p>
        <p className="muted">{mod.goal}</p>
      </header>

      {mod.units.map((unit, i) => (
        <UnitCard
          key={`${mod.id}-${i}`}
          moduleId={mod.id}
          unitIndex={i}
          unit={unit}
          done={view.progress.units.includes(`m${mod.id}-${i}`)}
          reflection={view.progress.reflections[`m${mod.id}-${i}`] ?? ''}
          studentId={session.id}
          onView={setView}
          notify={notify}
        />
      ))}

      <QuizCard
        mod={mod}
        enabled={allUnitsDone}
        studentId={session.id}
        passMark={content.course.passMark}
        bestScore={view.progress.quiz[String(mod.id)]?.best ?? null}
        passed={row.quizPassed}
        attemptsLeft={Math.max(0, content.course.maxAttempts - (view.progress.quiz[String(mod.id)]?.attempts ?? 0))}
        maxAttempts={content.course.maxAttempts}
        onView={setView}
        notify={notify}
      />

      <nav className="module-nav" aria-label="Navegación de módulos">
        {row.completed && nextMod ? (
          <a className="btn-neon" href={`#/clase/modulo/${nextMod.id}`}>
            Siguiente: Módulo {nextMod.id} <ArrowRight size={16} aria-hidden="true" />
          </a>
        ) : (
          <a className="btn-ghost" href="#/clase/simulacion">
            <Crosshair size={16} aria-hidden="true" /> Practicar en la sala de simulación
          </a>
        )}
      </nav>
    </div>
  );
}

function UnitCard({
  moduleId,
  unitIndex,
  unit,
  done,
  reflection,
  studentId,
  onView,
  notify,
}: {
  moduleId: number;
  unitIndex: number;
  unit: ModuleContent['units'][number];
  done: boolean;
  reflection: string;
  studentId: string;
  onView: (v: StudentView) => void;
  notify: (m: string, k?: 'ok' | 'error') => void;
}) {
  const [text, setText] = useState(reflection);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    try {
      const res = await Api.unidad(studentId, moduleId, unitIndex, !done);
      onView(res);
      notify(done ? 'Unidad reabierta' : 'Unidad culminada · +10 puntos', 'ok');
    } catch (err) {
      notify(errorMessage(err, 'No se pudo actualizar la unidad.'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function saveReflection(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await Api.reflexion(studentId, moduleId, unitIndex, text);
      onView(res);
      notify('Reflexión guardada', 'ok');
    } catch (err) {
      notify(errorMessage(err, 'No se pudo guardar la reflexión.'), 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className={`unit-card ${done ? 'done' : ''}`}>
      <div className="unit-head">
        <span className="unit-num">{unitIndex + 1}</span>
        <div>
          <h2>{unit.title}</h2>
          <p className="muted">{unit.objective}</p>
        </div>
      </div>

      <ul className="topics">
        {unit.topics.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>

      <form onSubmit={saveReflection} className="reflection">
        <label htmlFor={`ref-${moduleId}-${unitIndex}`}>Reflexión · {unit.reflection}</label>
        <textarea id={`ref-${moduleId}-${unitIndex}`} rows={3} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="Escriba con sus propias palabras…" />
        <div className="unit-actions">
          <button type="submit" className="btn-ghost" disabled={saving || text.trim().length === 0}>
            {saving ? 'Guardando…' : 'Guardar reflexión'}
          </button>
          <button type="button" className={done ? 'btn-done' : 'btn-neon'} onClick={toggle} disabled={busy} aria-pressed={done}>
            {done ? <><CheckCircle2 size={16} aria-hidden="true" /> Unidad culminada</> : 'Marcar como culminada'}
          </button>
        </div>
      </form>
    </article>
  );
}

function QuizCard({
  mod,
  enabled,
  studentId,
  passMark,
  bestScore,
  passed,
  attemptsLeft,
  maxAttempts,
  onView,
  notify,
}: {
  mod: ModuleContent;
  enabled: boolean;
  studentId: string;
  passMark: number;
  bestScore: number | null;
  passed: boolean;
  attemptsLeft: number;
  maxAttempts: number;
  onView: (v: StudentView) => void;
  notify: (m: string, k?: 'ok' | 'error') => void;
}) {
  const [answers, setAnswers] = useState<(number | null)[]>(() => mod.quiz.map(() => null));
  const [result, setResult] = useState<{ score: number; passed: boolean; intentosRestantes: number } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (answers.some((a) => a === null)) {
      setError('Responda todas las preguntas antes de enviar.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await Api.evaluacion(studentId, mod.id, answers as number[]);
      onView(res);
      setResult({ score: res.outcome.score, passed: res.outcome.passed, intentosRestantes: res.outcome.intentosRestantes });
      if (res.outcome.passed) {
        notify(`Módulo ${mod.id} culminado`, 'ok');
      } else {
        notify(`Puntaje ${res.outcome.score}/100. Revise los contenidos e intente de nuevo.`, 'error');
      }
    } catch (err) {
      setError(errorMessage(err, 'No se pudo enviar la evaluación.'));
    } finally {
      setBusy(false);
    }
  }

  function retry() {
    setAnswers(mod.quiz.map(() => null));
    setResult(null);
    setError('');
  }

  if (!enabled) {
    return (
      <section className="glass pad quiz-locked">
        <h2>Evaluación del módulo</h2>
        <p className="muted">Culmine todas las unidades para habilitar la evaluación. Nota mínima: {passMark}/100.</p>
      </section>
    );
  }

  return (
    <section className="glass pad quiz" aria-labelledby={`quiz-${mod.id}`}>
      <div className="quiz-head">
        <div>
          <p className="eyebrow">Evaluación</p>
          <h2 id={`quiz-${mod.id}`}>Prueba del Módulo {mod.id}</h2>
        </div>
        <div className="quiz-score">
          {passed && <span className="chip ok"><Trophy size={13} aria-hidden="true" /> Aprobada</span>}
          {bestScore !== null && <small className="muted">Mejor puntaje: {bestScore}/100</small>}
        </div>
      </div>

      <form onSubmit={submit}>
        {mod.quiz.map((item, i) => {
          return (
            <fieldset key={item.q} className="question">
              <legend>
                {i + 1}. {item.q}
              </legend>
              {item.options.map((opt, o) => {
                const picked = answers[i] === o;
                return (
                  <label key={opt} className={`option ${picked ? 'picked' : ''}`}>
                    <input
                      type="radio"
                      name={`q-${mod.id}-${i}`}
                      checked={picked}
                      disabled={result !== null}
                      onChange={() => setAnswers((prev) => prev.map((v, j) => (j === i ? o : v)))}
                    />
                    <span>{opt}</span>
                  </label>
                );
              })}
            </fieldset>
          );
        })}

        {error && <p className="notice-error" role="alert">{error}</p>}

        {result === null ? (
          <>
            <p className="muted small">Intentos disponibles: {attemptsLeft} de {maxAttempts}.</p>
            <button type="submit" className="btn-neon" disabled={busy || attemptsLeft <= 0}>
              {busy ? 'Calificando…' : attemptsLeft <= 0 ? 'Sin intentos disponibles' : 'Enviar evaluación'}
            </button>
          </>
        ) : (
          <div className={`result ${result.passed ? 'ok' : 'bad'}`} role="status">
            <strong>Puntaje: {result.score}/100</strong>
            <span>
              {result.passed
                ? 'Aprobada. Ha culminado este módulo.'
                : `No alcanzó la nota mínima de ${passMark}. Revise los contenidos antes del siguiente intento.`}
            </span>
            {!result.passed && result.intentosRestantes > 0 && (
              <button type="button" className="btn-ghost" onClick={retry}>
                <RotateCcw size={16} aria-hidden="true" /> Intentar de nuevo ({result.intentosRestantes} restantes)
              </button>
            )}
            {!result.passed && result.intentosRestantes <= 0 && (
              <small className="muted">No quedan intentos en esta evaluación. Consulte con la coordinación académica.</small>
            )}
          </div>
        )}
      </form>
    </section>
  );
}

/* ---------- Simulación ---------- */

export function SimulacionPage({ simId }: { simId?: string }) {
  const { content } = useStudent();
  if (!simId) return <SimList scenarios={content.scenarios} />;
  const scenario = content.scenarios.find((s) => s.id === simId);
  if (!scenario) {
    return (
      <div className="glass pad">
        <p>Esta simulación no existe.</p>
        <a className="btn-ghost" href="#/clase/simulacion">Ver simulaciones</a>
      </div>
    );
  }
  return <SimRun scenario={scenario} />;
}

function SimList({ scenarios }: { scenarios: Scenario[] }) {
  const { view, content } = useStudent();
  return (
    <div className="page-stack">
      <header className="page-head">
        <a href="#/clase" className="back"><ArrowLeft size={14} aria-hidden="true" /> Inicio</a>
        <p className="eyebrow">Sala de simulación</p>
        <h1>Decisiones en terreno</h1>
        <p className="lead">Cada decisión se evalúa al primer intento. Al final recibirá un acta con su puntaje.</p>
      </header>
      <div className="sim-grid">
        {scenarios.map((s) => {
          const best = view.progress.sims[s.id]?.best ?? null;
          const mod = content.modules.find((m) => m.id === s.relatedModule);
          return (
            <a key={s.id} className="sim-card" href={`#/clase/simulacion/${s.id}`}>
              <div className="sim-art" style={{ backgroundImage: `linear-gradient(180deg, transparent, rgba(3,14,10,.95)), url('${IMG.patrulla}')` }} />
              <div className="sim-body">
                <span className="chip">{s.level}</span>
                <h2>{s.title}</h2>
                <p className="muted">{s.role}</p>
                <small>
                  {mod ? `Módulo ${mod.id} · ${mod.title}` : ''} · {s.steps.length} {s.steps.length === 1 ? 'decisión' : 'decisiones'}
                </small>
                <span className={`chip ${best === null ? '' : best >= content.course.simPass ? 'ok' : 'bad'}`}>
                  {best === null ? 'Pendiente' : `Mejor puntaje: ${best}/100`}
                </span>
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}

function SimRun({ scenario }: { scenario: Scenario }) {
  const { session, content, view, setView, notify } = useStudent();
  const record = view.progress.sims[scenario.id];
  const answers = record?.answers ?? {};
  const firstOpen = scenario.steps.findIndex((_, i) => answers[String(i)] === undefined);
  const [current, setCurrent] = useState<number>(firstOpen === -1 ? scenario.steps.length - 1 : firstOpen);
  const [outcome, setOutcome] = useState<StepOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const isDone = firstOpen === -1;
  const [showActa, setShowActa] = useState(isDone);
  const step = scenario.steps[current];

  const hits = useMemo(() => Object.values(answers).filter((a) => a.correct).length, [answers]);

  async function choose(option: number) {
    if (busy || outcome || isDone) return;
    setBusy(true);
    try {
      const res = await Api.simulacion(session.id, scenario.id, current, option);
      setView(res);
      setOutcome(res.outcome);
      if (res.outcome.done && res.outcome.score !== null) {
        notify(`Simulación finalizada: ${res.outcome.score}/100`, res.outcome.score >= content.course.simPass ? 'ok' : 'error');
      }
    } catch (err) {
      notify(errorMessage(err, 'No se pudo registrar su decisión.'), 'error');
    } finally {
      setBusy(false);
    }
  }

  function next() {
    setOutcome(null);
    setCurrent((c) => Math.min(c + 1, scenario.steps.length - 1));
  }

  const finished = showActa;
  const score = record?.best ?? null;

  return (
    <div className="page-stack">
      <header className="page-head">
        <a href="#/clase/simulacion" className="back"><ArrowLeft size={14} aria-hidden="true" /> Simulaciones</a>
        <p className="eyebrow">{scenario.level}</p>
        <h1>{scenario.title}</h1>
        <p className="muted">
          <strong>Rol:</strong> {scenario.role}
        </p>
        <p className="muted">{scenario.setting}</p>
      </header>

      <ol className="steps" aria-label="Pasos de la simulación">
        {scenario.steps.map((s, i) => {
          const a = answers[String(i)];
          const status = a ? (a.correct ? 'ok' : 'bad') : i === current && !finished ? 'current' : 'pending';
          return (
            <li key={s.title} className={`step ${status}`}>
              <span className="step-num">{i + 1}</span>
              <span>{s.title}</span>
              {a && <span className="step-tag">{a.correct ? 'Correcta' : 'No adecuada'}</span>}
            </li>
          );
        })}
      </ol>

      {!finished && (
        <section className="glass pad sim-step" aria-live="polite">
          <p className="eyebrow">Paso {current + 1} de {scenario.steps.length} · {step.title}</p>
          <p className="context">{step.context}</p>
          <h2>{step.question}</h2>
          <div className="options">
            {step.options.map((opt, o) => {
              const correct = outcome !== null && o === outcome.correctIndex;
              const wrong = outcome !== null && o !== outcome.correctIndex && !outcome.correct && o === (answers[String(current)]?.choice ?? -1);
              return (
                <button
                  key={opt}
                  type="button"
                  className={`option-btn ${correct ? 'correct' : ''} ${wrong ? 'wrong' : ''}`}
                  disabled={outcome !== null || busy}
                  onClick={() => choose(o)}
                >
                  <span className="letter">{String.fromCharCode(65 + o)}</span>
                  {opt}
                </button>
              );
            })}
          </div>
          {outcome && (
            <div className={`feedback ${outcome.correct ? 'ok' : 'bad'}`} role="status">
              {outcome.correct ? <CheckCircle2 size={18} aria-hidden="true" /> : <XCircle size={18} aria-hidden="true" />}
              <p>{outcome.feedback}</p>
              {outcome.done ? (
                <button type="button" className="btn-neon" onClick={() => setShowActa(true)}>
                  Ver acta de la simulación <ArrowRight size={16} aria-hidden="true" />
                </button>
              ) : (
                <button type="button" className="btn-neon" onClick={next}>
                  Siguiente paso <ArrowRight size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {finished && (
        <section className="glass pad acta" aria-labelledby="acta-title">
          <p className="eyebrow">Acta de la simulación</p>
          <h2 id="acta-title">{scenario.title}</h2>
          <div className="acta-score">
            <strong>{score ?? outcome?.score ?? 0}</strong>
            <span>/100</span>
          </div>
          <p className="muted">
            {hits} de {scenario.steps.length} decisiones correctas al primer intento.{' '}
            {(score ?? 0) >= content.course.simPass
              ? 'Simulación resuelta.'
              : `Se resuelve con ${content.course.simPass} puntos o más.`}
          </p>
          <a className="btn-ghost" href="#/clase/simulacion">Ver todas las simulaciones</a>
        </section>
      )}
    </div>
  );
}

/* ---------- Chat ---------- */

export function ChatPage() {
  const { session, view, notify } = useStudent();
  const chat = useChat(() => Api.chat(session.id), true, canalEstudiante(session.id));
  return (
    <div className="page-stack">
      <header className="page-head">
        <p className="eyebrow">Chat de la clase</p>
        <h1>Conversación en vivo</h1>
        <p className="muted">Comparta dudas y aportes. Los mensajes de la administración aparecen destacados.</p>
      </header>
      <ChatPanel
        variant="student"
        messages={chat.messages}
        loaded={chat.loaded}
        error={chat.error}
        selfTag={view.student.tag}
        onSend={async (text) => (await Api.enviarChat(session.id, text)).message}
        onSent={chat.add}
        onError={(m) => notify(m, 'error')}
      />
    </div>
  );
}

