import { CheckCircle2, Lock } from 'lucide-react';
import { EXPOSITION_RUBRIC, TEACHING_MODEL } from '../data/modelo.ts';
import { MODULES } from '../data/modules.ts';
import { SIMULATIONS } from '../data/simulations.ts';
import { useProgress } from '../state/ProgressProvider.tsx';
import { Bar, Panel } from '../components/ui.tsx';
import { isApproved, simDone, summary } from '../lib/progress.ts';

export default function Cierre() {
  const { progress, setExpositionDone } = useProgress();
  const s = summary(progress);
  const modulesReady = MODULES.every((m) => isApproved(progress, m));
  const simsReady = SIMULATIONS.every((sim) => simDone(progress, sim.id));
  const requirementsMet = modulesReady && simsReady;
  const completed = requirementsMet && progress.exposition;

  return (
    <div className="grid gap-6">
      <header>
        <p className="eyebrow">Cierre del curso</p>
        <h1 className="mt-1 text-3xl font-extrabold text-white sm:text-4xl">Modelo de enseñanza para estudiantes guardafronteras</h1>
        <p className="mt-3 max-w-3xl text-emerald-50/90">
          El curso integra legislación ambiental y gestión de áreas protegidas con práctica situada. Cierra con una exposición final en la que cada
          estudiante presenta un caso resuelto ante el grupo.
        </p>
      </header>

      <Panel eyebrow="Ruta" title="Avance del curso">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <Bar value={s.pct} label="Avance total del curso" />
            <ul className="mt-3 grid gap-1 text-sm">
              <li className="text-white">
                Módulos culminados: {s.modulesApproved} de {s.modulesTotal}
              </li>
              <li className="text-white">
                Simulaciones resueltas: {s.simsDone} de {s.simsTotal}
              </li>
              <li className="text-white">Exposición final: {progress.exposition ? 'realizada' : 'pendiente'}</li>
            </ul>
          </div>
          <p className="font-display text-4xl font-extrabold text-lime-200">{s.pct}%</p>
        </div>
      </Panel>

      <Panel eyebrow="Modelo" title="Etapas de la formación">
        <ol className="grid gap-3">
          {TEACHING_MODEL.map((stage, i) => (
            <li key={stage.title} className="glass-soft flex gap-4 p-4">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-full border border-lime-300/40 bg-lime-300/10 font-bold text-lime-200">
                {i + 1}
              </span>
              <div>
                <h3 className="font-bold text-white">{stage.title}</h3>
                <p className="mt-1 text-sm text-emerald-50/85">{stage.text}</p>
                <p className="mt-2 text-xs muted">
                  <span className="font-semibold text-lime-200">Evidencia: </span>
                  {stage.evidence}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel eyebrow="Exposición final" title="Rúbrica de evaluación">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-separate border-spacing-y-2 text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-lime-300">
              <tr>
                <th scope="col" className="px-3 py-1">Criterio</th>
                <th scope="col" className="px-3 py-1">Descripción</th>
                <th scope="col" className="px-3 py-1 text-right">Peso</th>
              </tr>
            </thead>
            <tbody>
              {EXPOSITION_RUBRIC.map((r) => (
                <tr key={r.criterion} className="glass-soft">
                  <td className="rounded-l-xl px-3 py-3 align-top font-semibold text-white">{r.criterion}</td>
                  <td className="px-3 py-3 align-top text-emerald-50/85">{r.description}</td>
                  <td className="rounded-r-xl px-3 py-3 text-right align-top font-semibold text-lime-200">{r.weight} %</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="glass-soft mt-5 p-4">
          <label className={`flex items-start gap-3 ${requirementsMet ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}>
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-lime-400"
              checked={progress.exposition}
              disabled={!requirementsMet}
              onChange={(e) => setExpositionDone(e.target.checked)}
            />
            <span className="text-sm text-white">
              Exposición final realizada ante el grupo
              <span className="block text-xs muted">Lo registra el docente o el estudiante al terminar la presentación.</span>
            </span>
          </label>
          {!requirementsMet && (
            <p className="mt-3 flex items-center gap-2 text-xs muted">
              <Lock size={12} aria-hidden="true" /> Disponible cuando culmines los dos módulos y resuelvas las dos simulaciones.
            </p>
          )}
        </div>

        {completed && (
          <p className="mt-5 flex items-center gap-2 rounded-xl border border-lime-300/50 bg-lime-300/10 p-4 text-sm font-semibold text-lime-100">
            <CheckCircle2 size={16} aria-hidden="true" /> Curso completado: módulos, simulaciones y exposición final registrados.
          </p>
        )}
      </Panel>
    </div>
  );
}
