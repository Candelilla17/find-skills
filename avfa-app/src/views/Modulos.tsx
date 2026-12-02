import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { MODULES, type ModuleInfo } from '../data/modules.ts';
import { SIMULATIONS } from '../data/simulations.ts';
import { useProgress } from '../state/ProgressProvider.tsx';
import { Bar, LockedCard, Panel, StatusChip } from '../components/ui.tsx';
import {
  MIN_REFLECTION,
  PARTICIPATION_WEIGHT,
  PASS_SCORE,
  TEST_WEIGHT,
  canTakeTest,
  finalGrade,
  gradeTest,
  hasReflection,
  isApproved,
  moduleProgress,
  moduleState,
  participationScore,
  simDone,
  simScore,
  type TestResult,
} from '../lib/progress.ts';

/* ---------- Lista de módulos ---------- */

export function ModulosList() {
  const { progress } = useProgress();
  const approved = MODULES.filter((m) => isApproved(progress, m)).length;

  return (
    <div className="grid gap-6">
      <Panel eyebrow="Aula virtual" title="Módulos formativos">
        <p className="muted max-w-3xl">
          Cada módulo combina <strong className="text-white">participación ({PARTICIPATION_WEIGHT * 100} %)</strong> y una{' '}
          <strong className="text-white">prueba escrita ({TEST_WEIGHT * 100} %)</strong>. Para culminar necesitas una calificación final de{' '}
          {PASS_SCORE} o más. El segundo módulo se habilita al culminar el primero.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <div className="min-w-[200px] flex-1">
            <Bar value={(approved / MODULES.length) * 100} label="Módulos culminados" />
          </div>
          <p className="text-sm font-semibold text-white">
            {approved} de {MODULES.length} módulos culminados
          </p>
        </div>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        {MODULES.map((m, i) => {
          const state = moduleState(progress, MODULES, i);
          if (state === 'locked') return <LockedCard key={m.id} num={m.num} previous={m.num - 1} />;
          return <ModuleCard key={m.id} mod={m} state={state} />;
        })}
      </div>
    </div>
  );
}

function ModuleCard({ mod, state }: { mod: ModuleInfo; state: 'approved' | 'open' }) {
  const { progress } = useProgress();
  const sim = SIMULATIONS.find((s) => s.id === mod.relatedSimId);
  const grade = finalGrade(progress, mod);

  return (
    <article className="glass-soft flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between">
        <span className="font-display text-3xl font-extrabold text-lime-300">M{mod.num}</span>
        <StatusChip state={state} />
      </div>
      <h3 className="font-bold leading-snug text-white">{mod.title}</h3>
      <p className="text-sm muted">{mod.subtitle}</p>
      <p className="text-sm text-white">
        Calificación final: <span className="font-bold text-lime-200">{grade}/100</span>
      </p>
      {sim && (
        <p className="text-xs muted">
          Simulación asociada:{' '}
          <a href={`#/simulaciones/${sim.id}`} className="underline underline-offset-2 hover:text-white">
            {sim.title}
          </a>
        </p>
      )}
      <div className="mt-auto pt-2">
        <a className="btn btn-primary" href={`#/modulos/${mod.id}`}>
          {state === 'approved' ? 'Revisar módulo' : 'Ingresar al módulo'} <ArrowRight size={16} aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

/* ---------- Detalle de un módulo ---------- */

export function ModuloDetail({ id }: { id: string }) {
  const { progress } = useProgress();
  const index = MODULES.findIndex((m) => m.id === id);

  if (index < 0) {
    return (
      <Panel title="Módulo no encontrado" eyebrow="Aula virtual">
        <p className="muted">El módulo solicitado no existe en esta ruta.</p>
        <a className="btn btn-ghost mt-4" href="#/modulos">
          <ArrowLeft size={16} aria-hidden="true" /> Volver a los módulos
        </a>
      </Panel>
    );
  }

  if (moduleState(progress, MODULES, index) === 'locked') {
    return (
      <Panel title="Módulo bloqueado" eyebrow="Aula virtual">
        <p className="muted">
          Este módulo se habilita al culminar el Módulo {MODULES[index - 1].num} con {PASS_SCORE} puntos o más.
        </p>
        <a className="btn btn-ghost mt-4" href="#/modulos">
          <ArrowLeft size={16} aria-hidden="true" /> Volver a los módulos
        </a>
      </Panel>
    );
  }

  return <ModuloContent key={id} mod={MODULES[index]} index={index} />;
}

function ModuloContent({ mod, index }: { mod: ModuleInfo; index: number }) {
  const { progress, setModuleReviewed, setModuleReflection, saveTestScore } = useProgress();
  const m = moduleProgress(progress, mod.id);
  const sim = SIMULATIONS.find((s) => s.id === mod.relatedSimId);
  const part = participationScore(progress, mod);
  const grade = finalGrade(progress, mod);
  const approved = isApproved(progress, mod);
  const testOpen = canTakeTest(progress, mod.id);
  const next = MODULES[index + 1];

  const [answers, setAnswers] = useState<(number | null)[]>(() => mod.test.map(() => null));
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState('');

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (answers.some((a) => a === null)) {
      setError('Responde todas las preguntas antes de enviar la prueba.');
      return;
    }
    const r = gradeTest(mod.test, answers);
    setError('');
    setResult(r);
    saveTestScore(mod.id, r.score);
  }

  function retry() {
    setAnswers(mod.test.map(() => null));
    setResult(null);
    setError('');
  }

  const reflectionLength = m.reflection.trim().length;
  const reflectionDone = hasReflection(progress, mod.id);

  return (
    <div className="grid gap-6">
      <header>
        <a href="#/modulos" className="inline-flex items-center gap-1 text-sm muted hover:text-white">
          <ArrowLeft size={14} aria-hidden="true" /> Módulos
        </a>
        <p className="eyebrow mt-4">Módulo {mod.num} · Aula virtual</p>
        <h1 className="mt-1 text-3xl font-extrabold text-white sm:text-4xl">{mod.title}</h1>
        <p className="mt-2 max-w-3xl muted">{mod.subtitle}</p>
        <p className="mt-3 max-w-3xl text-emerald-50/90">{mod.objective}</p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="grid gap-6">
          <Panel eyebrow="Revisión" title="Contenidos del módulo">
            <label className="glass-soft flex cursor-pointer items-start gap-3 p-4">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 accent-lime-400"
                checked={m.reviewed}
                onChange={(e) => setModuleReviewed(mod.id, e.target.checked)}
              />
              <span className="text-sm text-white">
                He revisado los contenidos del módulo <span className="muted">(20 puntos de participación)</span>
              </span>
            </label>
            <ul className="mt-4 grid gap-2">
              {mod.contents.map((c) => (
                <li key={c} className="glass-soft px-3 py-2 text-sm text-white">
                  {c}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm muted">
              Producto del módulo: <span className="text-white">{mod.product}</span>
            </p>
          </Panel>

          <Panel eyebrow="Participación" title="Aporte reflexivo">
            <label htmlFor={`aporte-${mod.id}`} className="text-sm font-semibold text-white">
              {mod.reflectionPrompt}
            </label>
            <textarea
              id={`aporte-${mod.id}`}
              rows={5}
              value={m.reflection}
              onChange={(e) => setModuleReflection(mod.id, e.target.value)}
              placeholder="Escribe tu respuesta con tus propias palabras…"
              className="mt-2 w-full rounded-xl border border-white/15 bg-bosque-950/60 p-3 text-sm text-white placeholder:text-white/40 focus:border-lime-300 focus:outline-none"
            />
            <p className={`mt-2 text-xs ${reflectionDone ? 'text-lime-200' : 'muted'}`}>
              {reflectionLength} / {MIN_REFLECTION} caracteres mínimos
              {reflectionDone ? ' · completado (30 puntos de participación)' : ''}
            </p>

            {sim && (
              <div className="glass-soft mt-5 p-4">
                <p className="text-sm font-semibold text-white">Simulación asociada</p>
                <p className="mt-1 text-sm muted">{sim.title}</p>
                <p className="mt-1 text-xs muted">
                  Aporta hasta 50 puntos de participación según tu puntaje en la simulación
                  {simDone(progress, sim.id)
                    ? ` (mejor puntaje: ${simScore(progress, sim.id)}/100).`
                    : ' (aún no resuelta).'}
                </p>
                <a className="btn btn-ghost mt-3" href={`#/simulaciones/${sim.id}`}>
                  Ir a la simulación <ArrowRight size={16} aria-hidden="true" />
                </a>
              </div>
            )}
          </Panel>
        </div>

        <div className="grid gap-6">
          <Panel eyebrow="Calificación" title="Resumen del módulo">
            <div className="grid grid-cols-3 gap-3 text-center">
              <Stat label="Participación" value={part} weight={`${PARTICIPATION_WEIGHT * 100} %`} />
              <Stat label="Prueba escrita" value={m.testBest} weight={`${TEST_WEIGHT * 100} %`} />
              <Stat label="Final" value={grade} weight={`mín. ${PASS_SCORE}`} strong />
            </div>
            <div className="mt-4">
              <Bar value={grade} label="Calificación final del módulo" />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {approved ? (
                <span className="chip chip-done">
                  <CheckCircle2 size={12} aria-hidden="true" /> Módulo culminado
                </span>
              ) : (
                <p className="text-sm muted">Necesitas {PASS_SCORE} puntos de calificación final para culminar el módulo.</p>
              )}
              {approved && next && (
                <a className="btn btn-primary" href={`#/modulos/${next.id}`}>
                  Siguiente módulo: {next.title} <ArrowRight size={16} aria-hidden="true" />
                </a>
              )}
            </div>
          </Panel>

          <Panel eyebrow="Evaluación" title="Prueba escrita">
            {!testOpen ? (
              <div className="glass-soft p-4 text-sm">
                <p className="font-semibold text-white">Para habilitar la prueba completa:</p>
                <ul className="mt-2 grid gap-1.5">
                  <Requirement done={m.reviewed} text="Revisar los contenidos del módulo" />
                  <Requirement done={reflectionDone} text={`Escribir el aporte reflexivo (mínimo ${MIN_REFLECTION} caracteres)`} />
                </ul>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className="grid gap-4">
                {mod.test.map((item, i) => (
                  <fieldset key={item.q} className="glass-soft p-4">
                    <legend className="px-1 text-sm font-semibold text-white">
                      {i + 1}. {item.q}
                    </legend>
                    <div className="mt-2 grid gap-2">
                      {item.options.map((opt, o) => {
                        const picked = answers[i] === o;
                        const isCorrect = result !== null && o === item.answer;
                        const isWrongPick = result !== null && picked && !isCorrect;
                        const tone = isCorrect
                          ? 'border-lime-300/70 bg-lime-300/10'
                          : isWrongPick
                            ? 'border-red-300/60 bg-red-400/10'
                            : picked
                              ? 'border-cyan-300/60 bg-cyan-300/10'
                              : 'border-white/10 hover:bg-white/5';
                        return (
                          <label
                            key={opt}
                            className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2 text-sm ${tone}`}
                          >
                            <input
                              type="radio"
                              name={`${mod.id}-q${i}`}
                              className="mt-1 accent-lime-400"
                              checked={picked}
                              disabled={result !== null}
                              onChange={() => setAnswers((prev) => prev.map((v, j) => (j === i ? o : v)))}
                            />
                            <span className="text-white">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}

                {error && (
                  <p role="alert" className="text-sm text-red-200">
                    {error}
                  </p>
                )}

                {result === null ? (
                  <div>
                    <button type="submit" className="btn btn-primary">
                      Enviar prueba
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-3">
                    <p className="text-sm text-white">
                      Puntaje de esta prueba: <strong className="text-lime-200">{result.score}/100</strong> · Mejor puntaje:{' '}
                      {m.testBest}/100
                    </p>
                    <ul className="grid gap-1.5 text-sm">
                      {result.results.map((r, i) => (
                        <li key={i} className="flex items-center gap-2 text-white">
                          {r.correct ? (
                            <CheckCircle2 size={14} className="text-lime-300" aria-hidden="true" />
                          ) : (
                            <XCircle size={14} className="text-red-300" aria-hidden="true" />
                          )}
                          <span>
                            Pregunta {i + 1}: {r.correct ? 'correcta' : `incorrecta (la respuesta era: ${mod.test[i].options[r.correctIndex]})`}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div>
                      <button type="button" className="btn btn-ghost" onClick={retry}>
                        <RotateCcw size={16} aria-hidden="true" /> Reintentar prueba
                      </button>
                    </div>
                  </div>
                )}
              </form>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, weight, strong = false }: { label: string; value: number; weight: string; strong?: boolean }) {
  return (
    <div className="glass-soft p-3">
      <p className="text-xs muted">{label}</p>
      <p className={`font-display font-extrabold ${strong ? 'text-3xl text-lime-200' : 'text-2xl text-white'}`}>
        {value}
        <span className="text-sm font-semibold muted">/100</span>
      </p>
      <p className="text-[11px] muted">{weight}</p>
    </div>
  );
}

function Requirement({ done, text }: { done: boolean; text: string }) {
  return (
    <li className="flex items-center gap-2">
      {done ? (
        <CheckCircle2 size={14} className="text-lime-300" aria-hidden="true" />
      ) : (
        <span className="h-3.5 w-3.5 rounded-full border border-white/30" aria-hidden="true" />
      )}
      <span className={done ? 'text-white' : 'muted'}>
        {text}
        <span className="sr-only">{done ? ' (completado)' : ' (pendiente)'}</span>
      </span>
    </li>
  );
}
