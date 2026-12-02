import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Radar, RotateCcw, XCircle } from 'lucide-react';
import { MODULES } from '../data/modules.ts';
import { SIMULATIONS, SIM_PASS, type Simulation } from '../data/simulations.ts';
import { useProgress } from '../state/ProgressProvider.tsx';
import { Bar, Panel, StatusChip } from '../components/ui.tsx';
import { moduleState, simDone, simScore, moduleProgress, type Progress } from '../lib/progress.ts';

/* ---------- Lista de simulaciones ---------- */

export function SimulacionesList() {
  const { progress } = useProgress();
  const done = SIMULATIONS.filter((s) => simDone(progress, s.id)).length;

  return (
    <div className="grid gap-6">
      <Panel eyebrow="Sala de simulación" title="Simulaciones profesionales">
        <p className="muted max-w-3xl">
          Cada simulación presenta un caso de campo con decisiones obligatorias. Cada decisión se evalúa al primer intento y, al final, se
          emite un acta. Una simulación se resuelve con {SIM_PASS} puntos o más y aporta participación al módulo asociado.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <div className="min-w-[200px] flex-1">
            <Bar value={(done / SIMULATIONS.length) * 100} label="Simulaciones resueltas" />
          </div>
          <p className="text-sm font-semibold text-white">
            {done} de {SIMULATIONS.length} simulaciones resueltas
          </p>
        </div>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        {SIMULATIONS.map((s) => (
          <SimCard key={s.id} sim={s} progress={progress} />
        ))}
      </div>
    </div>
  );
}

function SimCard({ sim, progress }: { sim: Simulation; progress: Progress }) {
  const modIndex = MODULES.findIndex((m) => m.id === sim.relatedModuleId);
  const mod = MODULES[modIndex];
  const solved = simDone(progress, sim.id);
  const best = simScore(progress, sim.id);

  return (
    <article className="glass-soft flex flex-col gap-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="chip chip-open">
          <Radar size={12} aria-hidden="true" /> {sim.level}
        </span>
        {solved ? (
          <span className="chip chip-done">
            <CheckCircle2 size={12} aria-hidden="true" /> Resuelta · {best}/100
          </span>
        ) : (
          <span className="chip chip-lock">Pendiente</span>
        )}
      </div>
      <h3 className="font-bold leading-snug text-white">{sim.title}</h3>
      <p className="text-sm muted">{sim.role}</p>
      <p className="text-sm text-emerald-50/80">{sim.setting}</p>
      <p className="text-xs muted">
        Módulo asociado:{' '}
        <a href={`#/modulos/${mod.id}`} className="underline underline-offset-2 hover:text-white">
          {mod.num}. {mod.title}
        </a>{' '}
        · <StatusChipInline state={moduleState(progress, MODULES, modIndex)} />
      </p>
      <div className="mt-auto pt-2">
        <a className="btn btn-primary" href={`#/simulaciones/${sim.id}`}>
          {solved ? 'Repetir simulación' : 'Iniciar simulación'} <ArrowRight size={16} aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

function StatusChipInline({ state }: { state: 'approved' | 'open' | 'locked' }) {
  const label = state === 'approved' ? 'culminado' : state === 'open' ? 'disponible' : 'bloqueado';
  return <span>{label}</span>;
}

/* ---------- Simulación en curso ---------- */

export function SimulacionRunner({ id }: { id: string }) {
  const sim = SIMULATIONS.find((s) => s.id === id);
  if (!sim) {
    return (
      <Panel title="Simulación no encontrada" eyebrow="Sala de simulación">
        <p className="muted">La simulación solicitada no existe.</p>
        <a className="btn btn-ghost mt-4" href="#/simulaciones">
          <ArrowLeft size={16} aria-hidden="true" /> Volver a la sala
        </a>
      </Panel>
    );
  }
  return <SimRun key={sim.id} sim={sim} />;
}

function SimRun({ sim }: { sim: Simulation }) {
  const { progress, saveSimScore } = useProgress();
  const [stepIndex, setStepIndex] = useState(0);
  const [choices, setChoices] = useState<(number | null)[]>(() => sim.steps.map(() => null));
  const [finished, setFinished] = useState(false);

  const step = sim.steps[stepIndex];
  const choice = choices[stepIndex];
  const answered = choice !== null;
  const isLast = stepIndex === sim.steps.length - 1;
  const mod = MODULES.find((m) => m.id === sim.relatedModuleId);
  const modProgress = mod ? moduleProgress(progress, mod.id) : null;

  const correctCount = sim.steps.filter((s, i) => choices[i] === s.answer).length;
  const score = Math.round((correctCount / sim.steps.length) * 100);
  const best = simScore(progress, sim.id);

  function choose(option: number) {
    if (answered) return;
    setChoices((prev) => prev.map((v, i) => (i === stepIndex ? option : v)));
  }

  function next() {
    if (!isLast) {
      setStepIndex((i) => i + 1);
      return;
    }
    saveSimScore(sim.id, score);
    setFinished(true);
  }

  function restart() {
    setStepIndex(0);
    setChoices(sim.steps.map(() => null));
    setFinished(false);
  }

  return (
    <div className="grid gap-6">
      <header>
        <a href="#/simulaciones" className="inline-flex items-center gap-1 text-sm muted hover:text-white">
          <ArrowLeft size={14} aria-hidden="true" /> Sala de simulación
        </a>
        <p className="eyebrow mt-4">{sim.level}</p>
        <h1 className="mt-1 text-3xl font-extrabold text-white sm:text-4xl">{sim.title}</h1>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <Panel eyebrow="Briefing" title="Caso y objetivo" className="lg:sticky lg:top-24">
          <dl className="grid gap-4 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wider text-lime-300">Rol</dt>
              <dd className="mt-1 text-white">{sim.role}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-lime-300">Escenario</dt>
              <dd className="mt-1 text-emerald-50/90">{sim.setting}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-lime-300">Objetivo de aprendizaje</dt>
              <dd className="mt-1 text-emerald-50/90">{sim.objective}</dd>
            </div>
            {mod && modProgress && (
              <div>
                <dt className="text-xs uppercase tracking-wider text-lime-300">Módulo asociado</dt>
                <dd className="mt-1">
                  <a href={`#/modulos/${mod.id}`} className="text-white underline underline-offset-2">
                    {mod.num}. {mod.title}
                  </a>
                </dd>
              </div>
            )}
            <div className="glass-soft p-3">
              <p className="text-xs muted">Mejor puntaje registrado</p>
              <p className="font-display text-2xl font-extrabold text-white">
                {best}
                <span className="text-sm muted">/100</span>
              </p>
              <p className="text-xs muted">
                {best >= SIM_PASS ? 'Simulación resuelta.' : `Se resuelve con ${SIM_PASS} puntos o más.`}
              </p>
            </div>
          </dl>
        </Panel>

        {!finished ? (
          <section aria-label="Paso de la simulación" className="glass p-5 sm:p-7">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-semibold text-white">
                Paso {stepIndex + 1} de {sim.steps.length}
              </p>
              <p className="text-xs muted">Una decisión por paso</p>
            </div>
            <div className="mt-2">
              <Bar value={((stepIndex + (answered ? 1 : 0)) / sim.steps.length) * 100} label="Avance de la simulación" />
            </div>

            <h2 className="mt-5 text-xl font-bold text-white">{step.title}</h2>
            <p className="glass-soft mt-3 p-4 text-sm leading-relaxed text-emerald-50/90">{step.context}</p>
            <p className="mt-5 font-semibold text-lime-200">{step.question}</p>

            <div className="mt-3 grid gap-2" role="group" aria-label="Opciones de decisión">
              {step.options.map((opt, o) => {
                const picked = choice === o;
                const isCorrect = o === step.answer;
                const tone = !answered
                  ? 'border-white/10 hover:border-emerald-300/50 hover:bg-emerald-400/10'
                  : isCorrect
                    ? 'border-lime-300/80 bg-lime-300/15'
                    : picked
                      ? 'border-red-300/70 bg-red-400/10'
                      : 'border-white/10 opacity-60';
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => choose(o)}
                    disabled={answered}
                    aria-pressed={picked}
                    className={`rounded-xl border px-4 py-3 text-left text-sm text-white transition disabled:cursor-default ${tone}`}
                  >
                    <span className="mr-2 font-bold text-lime-200">{String.fromCharCode(65 + o)}.</span>
                    {opt}
                  </button>
                );
              })}
            </div>

            {answered && (
              <div
                role="status"
                className={`mt-5 rounded-xl border p-4 text-sm ${
                  choice === step.answer ? 'border-lime-300/50 bg-lime-300/10 text-lime-100' : 'border-red-300/50 bg-red-400/10 text-red-100'
                }`}
              >
                <p className="mb-1 flex items-center gap-2 font-semibold">
                  {choice === step.answer ? (
                    <>
                      <CheckCircle2 size={16} aria-hidden="true" /> Decisión correcta
                    </>
                  ) : (
                    <>
                      <XCircle size={16} aria-hidden="true" /> Decisión no adecuada
                    </>
                  )}
                </p>
                <p>{step.feedback[choice]}</p>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <button type="button" className="btn btn-primary" disabled={!answered} onClick={next}>
                {isLast ? 'Finalizar y ver acta' : 'Siguiente paso'} <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </section>
        ) : (
          <Acta sim={sim} choices={choices} score={score} onRestart={restart} />
        )}
      </div>
    </div>
  );
}

function Acta({
  sim,
  choices,
  score,
  onRestart,
}: {
  sim: Simulation;
  choices: (number | null)[];
  score: number;
  onRestart: () => void;
}) {
  const resolved = score >= SIM_PASS;
  return (
    <section aria-labelledby="acta-title" className="glass p-5 sm:p-7">
      <p className="eyebrow">Acta de la simulación</p>
      <h2 id="acta-title" className="mt-1 text-2xl font-bold text-white">
        Decisiones registradas
      </h2>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[480px] border-separate border-spacing-y-2 text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-lime-300">
            <tr>
              <th scope="col" className="px-3 py-1">Paso</th>
              <th scope="col" className="px-3 py-1">Decisión tomada</th>
              <th scope="col" className="px-3 py-1">Resultado</th>
            </tr>
          </thead>
          <tbody>
            {sim.steps.map((s, i) => {
              const ok = choices[i] === s.answer;
              return (
                <tr key={s.title} className="glass-soft">
                  <td className="rounded-l-xl px-3 py-3 align-top font-semibold text-white">
                    {i + 1}. {s.title}
                  </td>
                  <td className="px-3 py-3 align-top text-emerald-50/90">
                    {choices[i] === null ? '—' : s.options[choices[i] as number]}
                  </td>
                  <td className="rounded-r-xl px-3 py-3 align-top">
                    {ok ? (
                      <span className="chip chip-done">
                        <CheckCircle2 size={12} aria-hidden="true" /> Correcta
                      </span>
                    ) : (
                      <span className="chip chip-lock">
                        <XCircle size={12} aria-hidden="true" /> No adecuada
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="glass-soft mt-5 grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <p className="text-sm muted">Puntaje de esta simulación</p>
          <p className="font-display text-3xl font-extrabold text-white">
            {score}
            <span className="text-base muted">/100</span>
          </p>
          <div className="mt-2">
            <Bar value={score} label="Puntaje de la simulación" />
          </div>
        </div>
        <StatusChip state={resolved ? 'done' : 'pending'} />
      </div>

      <p className="mt-4 text-sm muted">
        {resolved
          ? 'La simulación queda resuelta y su puntaje se incorpora a la participación del módulo asociado.'
          : `No alcanza el mínimo de ${SIM_PASS} puntos. Puedes repetirla: se conserva tu mejor puntaje.`}
      </p>

      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="btn btn-ghost" onClick={onRestart}>
          <RotateCcw size={16} aria-hidden="true" /> Repetir simulación
        </button>
        <a className="btn btn-ghost" href="#/simulaciones">
          <ArrowLeft size={16} aria-hidden="true" /> Volver a la sala
        </a>
      </div>
    </section>
  );
}
