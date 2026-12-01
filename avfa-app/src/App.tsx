import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { GraduationCap, Leaf } from 'lucide-react';
import { parseRoute, type Route } from './lib/route.ts';
import { summary } from './lib/progress.ts';
import { useProgress } from './state/ProgressProvider.tsx';
import { Bar } from './components/ui.tsx';
import Inicio from './views/Inicio.tsx';
import Cierre from './views/Cierre.tsx';
import { ModulosList, ModuloDetail } from './views/Modulos.tsx';
import { SimulacionesList, SimulacionRunner } from './views/Simulaciones.tsx';

function useRoute(): Route {
  const [hash, setHash] = useState(() => window.location.hash);

  useEffect(() => {
    const onChange = () => {
      setHash(window.location.hash);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return useMemo(() => parseRoute(hash), [hash]);
}

const NAV: { view: Route['view']; href: string; label: string }[] = [
  { view: 'modulos', href: '#/modulos', label: 'Aula virtual' },
  { view: 'simulaciones', href: '#/simulaciones', label: 'Sala de simulación' },
  { view: 'cierre', href: '#/cierre', label: 'Cierre' },
];

export default function App() {
  const route = useRoute();
  const { progress } = useProgress();
  const s = summary(progress);

  let page: ReactNode;
  switch (route.view) {
    case 'modulos':
      page = <ModulosList />;
      break;
    case 'modulo':
      page = <ModuloDetail id={route.id} />;
      break;
    case 'simulaciones':
      page = <SimulacionesList />;
      break;
    case 'simulacion':
      page = <SimulacionRunner id={route.id} />;
      break;
    case 'cierre':
      page = <Cierre />;
      break;
    default:
      page = <Inicio />;
  }

  const activeView = route.view === 'modulo' ? 'modulos' : route.view === 'simulacion' ? 'simulaciones' : route.view;

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-lime-400 focus:px-3 focus:py-2 focus:text-bosque-950"
      >
        Saltar al contenido
      </a>

      <header className="sticky top-0 z-20 border-b border-white/10 bg-bosque-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3">
          <a href="#/" className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-lime-300/40 bg-lime-300/15">
              <Leaf size={20} className="text-lime-200" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-lg font-extrabold leading-tight text-white">AVFA</span>
              <span className="block text-xs text-emerald-100/70">Aula y simulación</span>
            </span>
          </a>

          <nav aria-label="Principal" className="flex flex-wrap gap-2">
            {NAV.map((item) => {
              const active = activeView === item.view;
              return (
                <a
                  key={item.view}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                    active ? 'bg-lime-400 text-bosque-950' : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="hidden w-44 items-center gap-2 text-xs text-emerald-100/80 md:flex" aria-label="Avance total">
            <GraduationCap size={14} aria-hidden="true" />
            <div className="flex-1">
              <Bar value={s.pct} label="Avance total del curso" />
            </div>
            <span className="w-9 text-right font-semibold text-white">{s.pct}%</span>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-10">
        {page}
      </main>

      <footer className="px-4 py-6 text-center text-xs text-emerald-100/60">
        AVFA · Academia Virtual de Formación Ambiental · El conocimiento también protege nuestros ecosistemas.
      </footer>
    </div>
  );
}
