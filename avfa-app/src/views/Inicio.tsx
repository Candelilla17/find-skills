import { ArrowRight, BookOpen, CheckCircle2, Circle, GraduationCap, Radar } from 'lucide-react';
import { MODULES } from '../data/modules.ts';
import { SIMULATIONS } from '../data/simulations.ts';
import { useProgress } from '../state/ProgressProvider.tsx';
import { Bar, Panel } from '../components/ui.tsx';
import { isApproved, nextStep, simDone, summary } from '../lib/progress.ts';

export default function Inicio() {
  const { progress } = useProgress();
  const s = summary(progress);
  const next = nextStep(progress);
  const started = Object.keys(progress.modules).length > 0 || Object.keys(progress.sims).length > 0;

  const route = [
    ...MODULES.map((m) => ({
      key: m.id,
      label: `Módulo ${m.num} · ${m.title}`,
      done: isApproved(progress, m),
      href: `#/modulos/${m.id}`,
    })),
    ...SIMULATIONS.map((sim) => ({
      key: sim.id,
      label: `Simulación · ${sim.title}`,
      done: simDone(progress, sim.id),
      href: `#/simulaciones/${sim.id}`,
    })),
    {
      key: 'cierre',
      label: 'Cierre · Exposición final',
      done: progress.exposition,
      href: '#/cierre',
    },
  ];

  const nextHref =
    next.kind === 'module' ? `#/modulos/${next.id}` : next.kind === 'sim' ? `#/simulaciones/${next.id}` : '#/cierre';
  const nextLabel =
    next.kind === 'done'
      ? 'Curso completado'
      : next.kind === 'cierre'
        ? 'Ir al cierre del curso'
        : `${started ? 'Continuar' : 'Comenzar'}: ${next.title}`;

  return (
    <div className="grid gap-6">
      <section className="glass relative overflow-hidden p-6 sm:p-10">
        <p className="eyebrow">Formación para guardafronteras</p>
        <h1 className="mt-2 text-3xl font-extrabold text-white sm:text-5xl">Legislación ambiental y áreas protegidas</h1>
        <p className="mt-3 max-w-2xl text-emerald-50/90">
          Estudia el marco normativo y la gestión de áreas protegidas, practica decisiones en casos de campo y demuestra tu aprendizaje con
          participación y pruebas escritas. Todo el progreso comparte un mismo registro.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {next.kind === 'done' ? (
            <span className="chip chip-done px-4 py-2 text-sm">
              <CheckCircle2 size={14} aria-hidden="true" /> {nextLabel}
            </span>
          ) : (
            <a className="btn btn-primary px-5 py-3 text-base" href={nextHref}>
              {nextLabel} <ArrowRight size={18} aria-hidden="true" />
            </a>
          )}
          <p className="text-sm muted">Avance total: {s.pct}%</p>
        </div>
        <div className="mt-5 max-w-md">
          <Bar value={s.pct} label="Avance total del curso" />
        </div>
      </section>

      <Panel eyebrow="Ruta de aprendizaje" title="Secuencia del curso">
        <ol className="grid gap-2">
          {route.map((item, i) => (
            <li key={item.key}>
              <a href={item.href} className="glass-soft flex items-center gap-3 px-4 py-3 transition hover:bg-white/[0.08]">
                <span className="grid h-7 w-7 flex-none place-items-center rounded-full border border-white/20 text-xs font-bold text-white">
                  {i + 1}
                </span>
                <span className="flex-1 text-sm text-white">{item.label}</span>
                {item.done ? (
                  <span className="chip chip-done">
                    <CheckCircle2 size={12} aria-hidden="true" /> Completado
                  </span>
                ) : (
                  <span className="chip chip-lock">
                    <Circle size={10} aria-hidden="true" /> Pendiente
                  </span>
                )}
              </a>
            </li>
          ))}
        </ol>
      </Panel>

      <div className="grid gap-4 md:grid-cols-3">
        <a href="#/modulos" className="glass p-5 transition hover:bg-white/[0.09]">
          <BookOpen size={22} className="text-lime-300" aria-hidden="true" />
          <p className="mt-3 font-bold text-white">Aula virtual</p>
          <p className="mt-1 text-sm muted">
            {s.modulesApproved} de {s.modulesTotal} módulos culminados
          </p>
        </a>
        <a href="#/simulaciones" className="glass p-5 transition hover:bg-white/[0.09]">
          <Radar size={22} className="text-lime-300" aria-hidden="true" />
          <p className="mt-3 font-bold text-white">Sala de simulación</p>
          <p className="mt-1 text-sm muted">
            {s.simsDone} de {s.simsTotal} simulaciones resueltas
          </p>
        </a>
        <a href="#/cierre" className="glass p-5 transition hover:bg-white/[0.09]">
          <GraduationCap size={22} className="text-lime-300" aria-hidden="true" />
          <p className="mt-3 font-bold text-white">Cierre del curso</p>
          <p className="mt-1 text-sm muted">Modelo de enseñanza, rúbrica y exposición final</p>
        </a>
      </div>

      <p className="text-xs muted">
        El progreso se guarda en este navegador. Si lo abres en otro equipo o en una ventana privada, comenzará desde cero.
      </p>
    </div>
  );
}
