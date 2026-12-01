import { MODULES, type ModuleInfo, type Question } from '../data/modules.ts';
import { SIMULATIONS, SIM_PASS, type Simulation } from '../data/simulations.ts';

/* Progreso compartido por el Aula virtual, la Sala de simulación y el cierre del curso.
 * Reglas:
 * - Participación por módulo (0-100): revisar contenidos 20 + aporte reflexivo 30 + simulación asociada 50 (proporcional).
 * - Calificación final del módulo: 40 % participación + 60 % prueba escrita. Se culmina con 80 o más.
 * - La prueba escrita se habilita al revisar contenidos y escribir el aporte reflexivo.
 * - El módulo 2 se habilita al culminar el módulo 1. */

export const PASS_SCORE = 80;
export const MIN_REFLECTION = 40;
export const PARTICIPATION_WEIGHT = 0.4;
export const TEST_WEIGHT = 0.6;

export type ModuleProgress = {
  reviewed: boolean;
  reflection: string;
  /** Mejor puntaje de la prueba escrita (0-100). */
  testBest: number;
  testAttempts: number;
};

export type Progress = {
  modules: Record<string, ModuleProgress>;
  /** Mejor puntaje (0-100) de cada simulación. */
  sims: Record<string, number>;
  /** Exposición final registrada por el docente o el estudiante. */
  exposition: boolean;
};

export type ModuleState = 'approved' | 'open' | 'locked';

export type NextStep =
  | { kind: 'module'; id: string; title: string }
  | { kind: 'sim'; id: string; title: string }
  | { kind: 'cierre' }
  | { kind: 'done' };

export type TestResult = {
  score: number;
  results: { correct: boolean; correctIndex: number }[];
};

export const STORAGE_KEY = 'avfa-aula-simulacion:v2';

const EMPTY_MODULE: ModuleProgress = { reviewed: false, reflection: '', testBest: 0, testAttempts: 0 };

export const EMPTY_PROGRESS: Progress = { modules: {}, sims: {}, exposition: false };

/** Lee el progreso guardado en este navegador. Nunca lanza error: ante cualquier fallo devuelve progreso vacío. */
export function loadProgress(): Progress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const data = JSON.parse(raw) as Partial<Progress>;

    const modules: Record<string, ModuleProgress> = {};
    for (const [id, value] of Object.entries(data.modules ?? {})) {
      if (!value || typeof value !== 'object') continue;
      const v = value as Partial<ModuleProgress>;
      modules[id] = {
        reviewed: v.reviewed === true,
        reflection: typeof v.reflection === 'string' ? v.reflection.slice(0, 2000) : '',
        testBest: typeof v.testBest === 'number' && Number.isFinite(v.testBest) ? v.testBest : 0,
        testAttempts: typeof v.testAttempts === 'number' && Number.isFinite(v.testAttempts) ? v.testAttempts : 0,
      };
    }

    const sims: Record<string, number> = {};
    for (const [id, value] of Object.entries(data.sims ?? {})) {
      if (typeof value === 'number' && Number.isFinite(value)) sims[id] = value;
    }

    return { modules, sims, exposition: data.exposition === true };
  } catch {
    return EMPTY_PROGRESS;
  }
}

/** Guarda el progreso. Si el almacenamiento no está disponible, la app sigue funcionando en memoria. */
export function saveProgress(progress: Progress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    /* sin almacenamiento: el progreso dura mientras la página esté abierta */
  }
}

export function moduleProgress(progress: Progress, moduleId: string): ModuleProgress {
  return progress.modules[moduleId] ?? EMPTY_MODULE;
}

export function simScore(progress: Progress, simId: string): number {
  return progress.sims[simId] ?? 0;
}

export function simDone(progress: Progress, simId: string): boolean {
  return simScore(progress, simId) >= SIM_PASS;
}

export function hasReflection(progress: Progress, moduleId: string): boolean {
  return moduleProgress(progress, moduleId).reflection.trim().length >= MIN_REFLECTION;
}

/** La prueba escrita se habilita con la revisión de contenidos y el aporte reflexivo. */
export function canTakeTest(progress: Progress, moduleId: string): boolean {
  return moduleProgress(progress, moduleId).reviewed && hasReflection(progress, moduleId);
}

/** Participación del módulo (0-100). */
export function participationScore(progress: Progress, mod: ModuleInfo): number {
  const m = moduleProgress(progress, mod.id);
  const fromReview = m.reviewed ? 20 : 0;
  const fromReflection = hasReflection(progress, mod.id) ? 30 : 0;
  const fromSim = Math.round((simScore(progress, mod.relatedSimId) / 100) * 50);
  return fromReview + fromReflection + fromSim;
}

/** Calificación final del módulo (0-100). */
export function finalGrade(progress: Progress, mod: ModuleInfo): number {
  const part = participationScore(progress, mod);
  const test = moduleProgress(progress, mod.id).testBest;
  return Math.round(PARTICIPATION_WEIGHT * part + TEST_WEIGHT * test);
}

export function isApproved(progress: Progress, mod: ModuleInfo): boolean {
  return finalGrade(progress, mod) >= PASS_SCORE;
}

/** Estado de un módulo según su posición: el primero siempre está abierto; los demás requieren culminar el anterior. */
export function moduleState(progress: Progress, modules: ModuleInfo[], index: number): ModuleState {
  if (isApproved(progress, modules[index])) return 'approved';
  if (index === 0) return 'open';
  return isApproved(progress, modules[index - 1]) ? 'open' : 'locked';
}

/** Califica la prueba escrita. Cada pregunta vale lo mismo; las respuestas vacías son incorrectas. */
export function gradeTest(questions: Question[], answers: (number | null)[]): TestResult {
  const results = questions.map((item, i) => ({
    correct: answers[i] === item.answer,
    correctIndex: item.answer,
  }));
  const correctCount = results.filter((r) => r.correct).length;
  const score = questions.length === 0 ? 0 : Math.round((correctCount / questions.length) * 100);
  return { score, results };
}

export function setReviewed(progress: Progress, moduleId: string, reviewed: boolean): Progress {
  const m = moduleProgress(progress, moduleId);
  return { ...progress, modules: { ...progress.modules, [moduleId]: { ...m, reviewed } } };
}

export function setReflection(progress: Progress, moduleId: string, reflection: string): Progress {
  const m = moduleProgress(progress, moduleId);
  return { ...progress, modules: { ...progress.modules, [moduleId]: { ...m, reflection: reflection.slice(0, 2000) } } };
}

/** Registra un intento de prueba conservando el mejor puntaje. */
export function recordTest(progress: Progress, moduleId: string, score: number): Progress {
  const m = moduleProgress(progress, moduleId);
  const next: ModuleProgress = {
    ...m,
    testBest: Math.max(m.testBest, score),
    testAttempts: m.testAttempts + 1,
  };
  return { ...progress, modules: { ...progress.modules, [moduleId]: next } };
}

/** Registra una simulación conservando el mejor puntaje. */
export function recordSim(progress: Progress, simId: string, score: number): Progress {
  const best = Math.max(simScore(progress, simId), score);
  return { ...progress, sims: { ...progress.sims, [simId]: best } };
}

export function setExposition(progress: Progress, exposition: boolean): Progress {
  return { ...progress, exposition };
}

/** Siguiente paso sugerido: módulos en orden, luego simulaciones, luego el cierre. */
export function nextStep(
  progress: Progress,
  modules: ModuleInfo[] = MODULES,
  sims: Simulation[] = SIMULATIONS,
): NextStep {
  const mod = modules.find((m) => !isApproved(progress, m));
  if (mod) return { kind: 'module', id: mod.id, title: `${mod.num}. ${mod.title}` };
  const sim = sims.find((s) => !simDone(progress, s.id));
  if (sim) return { kind: 'sim', id: sim.id, title: sim.title };
  if (!progress.exposition) return { kind: 'cierre' };
  return { kind: 'done' };
}

/** Resumen para el encabezado: cinco elementos (2 módulos, 2 simulaciones y la exposición final). */
export function summary(
  progress: Progress,
  modules: ModuleInfo[] = MODULES,
  sims: Simulation[] = SIMULATIONS,
) {
  const modulesApproved = modules.filter((m) => isApproved(progress, m)).length;
  const simsDone = sims.filter((s) => simDone(progress, s.id)).length;
  const total = modules.length + sims.length + 1;
  const done = modulesApproved + simsDone + (progress.exposition ? 1 : 0);
  return {
    modulesApproved,
    modulesTotal: modules.length,
    simsDone,
    simsTotal: sims.length,
    exposition: progress.exposition,
    pct: Math.round((done / total) * 100),
  };
}
