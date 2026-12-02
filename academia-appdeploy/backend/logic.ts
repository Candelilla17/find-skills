/* Lógica pura del progreso. No depende del SDK: se prueba directamente. */

import { SIM_PASS, type ModuleDef, type Scenario } from './content';

export type ProgressRecord = {
  /** Unidades culminadas, con clave "m<modulo>-<unidad>" (unidad base 0). */
  units: string[];
  reflections: Record<string, string>;
  quiz: Record<string, { best: number; attempts: number; passed: boolean }>;
  sims: Record<string, { answers: Record<string, { choice: number; correct: boolean }>; best: number | null }>;
  points: number;
  updatedAt: number;
};

export const POINTS = { unit: 10, quizPass: 50, simStep: 5 } as const;

export const ONLINE_WINDOW_MS = 60_000;

export function emptyProgress(now: number): ProgressRecord {
  return { units: [], reflections: {}, quiz: {}, sims: {}, points: 0, updatedAt: now };
}

export function unitKey(moduleId: number, unit: number): string {
  return `m${moduleId}-${unit}`;
}

export function unitsDone(p: ProgressRecord, mod: ModuleDef): number {
  return mod.units.filter((_, i) => p.units.includes(unitKey(mod.id, i))).length;
}

export function allUnitsDone(p: ProgressRecord, mod: ModuleDef): boolean {
  return unitsDone(p, mod) === mod.units.length;
}

export function quizPassed(p: ProgressRecord, mod: ModuleDef): boolean {
  return p.quiz[String(mod.id)]?.passed === true;
}

export function moduleCompleted(p: ProgressRecord, mod: ModuleDef): boolean {
  return allUnitsDone(p, mod) && quizPassed(p, mod);
}

/** El primer módulo siempre está abierto; cada uno siguiente requiere culminar el anterior. */
export function moduleOpen(p: ProgressRecord, modules: ModuleDef[], index: number): boolean {
  if (index === 0) return true;
  return moduleCompleted(p, modules[index - 1]);
}

export function applyUnit(
  p: ProgressRecord,
  mod: ModuleDef,
  unit: number,
  done: boolean,
  now: number,
): { progress: ProgressRecord; pointsDelta: number } {
  const key = unitKey(mod.id, unit);
  const had = p.units.includes(key);
  let units = p.units;
  let pointsDelta = 0;
  if (done && !had) {
    units = [...p.units, key];
    pointsDelta = POINTS.unit;
  } else if (!done && had) {
    units = p.units.filter((k) => k !== key);
  }
  return {
    progress: { ...p, units, points: p.points + pointsDelta, updatedAt: now },
    pointsDelta,
  };
}

export function applyReflection(p: ProgressRecord, mod: ModuleDef, unit: number, text: string, now: number): ProgressRecord {
  const key = unitKey(mod.id, unit);
  return {
    ...p,
    reflections: { ...p.reflections, [key]: text.trim().slice(0, 2000) },
    updatedAt: now,
  };
}

/** Intentos calificados por evaluación. La respuesta solo informa la nota y el estado, nunca la clave. */
export const MAX_QUIZ_ATTEMPTS = 3;

export type QuizOutcome = {
  score: number;
  passed: boolean;
  unitsComplete: boolean;
  intentosRestantes: number;
};

export function quizAttemptsUsed(p: ProgressRecord, mod: ModuleDef): number {
  return p.quiz[String(mod.id)]?.attempts ?? 0;
}

export function applyQuiz(
  p: ProgressRecord,
  mod: ModuleDef,
  answers: number[],
  passMark: number,
  now: number,
): { progress: ProgressRecord; outcome: QuizOutcome; pointsDelta: number } {
  const correct = mod.quiz.filter((q, i) => answers[i] === q.answer).length;
  const score = Math.round((correct / mod.quiz.length) * 100);
  const unitsComplete = allUnitsDone(p, mod);
  const passed = score >= passMark && unitsComplete;

  const key = String(mod.id);
  const prev = p.quiz[key] ?? { best: 0, attempts: 0, passed: false };
  const newlyPassed = passed && !prev.passed;
  const quiz = {
    ...p.quiz,
    [key]: { best: Math.max(prev.best, score), attempts: prev.attempts + 1, passed: prev.passed || passed },
  };
  const pointsDelta = newlyPassed ? POINTS.quizPass : 0;
  return {
    progress: { ...p, quiz, points: p.points + pointsDelta, updatedAt: now },
    outcome: { score, passed, unitsComplete, intentosRestantes: Math.max(0, MAX_QUIZ_ATTEMPTS - (prev.attempts + 1)) },
    pointsDelta,
  };
}

export type SimStepOutcome = {
  stepIndex: number;
  correct: boolean;
  correctIndex: number;
  feedback: string;
  alreadyAnswered: boolean;
  done: boolean;
  score: number | null;
  bestScore: number | null;
};

/** Registra la primera respuesta de cada paso. Solo la primera cuenta para el puntaje. */
export function applySimStep(
  p: ProgressRecord,
  scenario: Scenario,
  stepIndex: number,
  choice: number,
  now: number,
): { progress: ProgressRecord; outcome: SimStepOutcome; pointsDelta: number } {
  const step = scenario.steps[stepIndex];
  const prev = p.sims[scenario.id] ?? { answers: {}, best: null };
  const stored = prev.answers[String(stepIndex)];

  if (stored) {
    return {
      progress: p,
      pointsDelta: 0,
      outcome: {
        stepIndex,
        correct: stored.correct,
        correctIndex: step.answer,
        feedback: step.feedback[choice],
        alreadyAnswered: true,
        done: Object.keys(prev.answers).length === scenario.steps.length,
        score: null,
        bestScore: prev.best,
      },
    };
  }

  const correct = choice === step.answer;
  const answers = { ...prev.answers, [String(stepIndex)]: { choice, correct } };
  const done = Object.keys(answers).length === scenario.steps.length;
  let best = prev.best;
  let score: number | null = null;
  if (done) {
    const hits = Object.values(answers).filter((a) => a.correct).length;
    score = Math.round((hits / scenario.steps.length) * 100);
    best = best === null ? score : Math.max(best, score);
  }
  const pointsDelta = correct ? POINTS.simStep : 0;
  const sims = { ...p.sims, [scenario.id]: { answers, best } };
  return {
    progress: { ...p, sims, points: p.points + pointsDelta, updatedAt: now },
    pointsDelta,
    outcome: {
      stepIndex,
      correct,
      correctIndex: step.answer,
      feedback: step.feedback[choice],
      alreadyAnswered: false,
      done,
      score,
      bestScore: best,
    },
  };
}

export function simDone(p: ProgressRecord, scenario: Scenario): boolean {
  return (p.sims[scenario.id]?.best ?? null) !== null;
}

export function simResolved(p: ProgressRecord, scenario: Scenario): boolean {
  const best = p.sims[scenario.id]?.best ?? null;
  return best !== null && best >= SIM_PASS;
}

/** Porcentaje general: unidades, pruebas aprobadas y simulaciones resueltas sobre el total del curso. */
export function coursePercent(p: ProgressRecord, modules: ModuleDef[], scenarios: Scenario[]): number {
  const totalUnits = modules.reduce((n, m) => n + m.units.length, 0);
  const totalItems = totalUnits + modules.length + scenarios.length;
  if (totalItems === 0) return 0;
  const doneUnits = modules.reduce((n, m) => n + unitsDone(p, m), 0);
  const quizzes = modules.filter((m) => quizPassed(p, m)).length;
  const sims = scenarios.filter((s) => simResolved(p, s)).length;
  return Math.round(((doneUnits + quizzes + sims) / totalItems) * 100);
}

export type StudentRow = {
  id: string;
  name: string;
  joinedAt: number;
  lastSeenAt: number;
  online: boolean;
  percent: number;
  points: number;
  updatedAt: number;
  modules: {
    id: number;
    unitsDone: number;
    unitsTotal: number;
    quizBest: number | null;
    quizPassed: boolean;
    completed: boolean;
    open: boolean;
  }[];
  simsDone: number;
  simsResolved: number;
  simsTotal: number;
  courseCompleted: boolean;
};

export function buildRow(
  student: { id: string; name: string; joinedAt: number; lastSeenAt: number },
  p: ProgressRecord,
  modules: ModuleDef[],
  scenarios: Scenario[],
  now: number,
): StudentRow {
  const mods = modules.map((m, i) => ({
    id: m.id,
    unitsDone: unitsDone(p, m),
    unitsTotal: m.units.length,
    quizBest: p.quiz[String(m.id)]?.best ?? null,
    quizPassed: quizPassed(p, m),
    completed: moduleCompleted(p, m),
    open: moduleOpen(p, modules, i),
  }));
  const simsDone = scenarios.filter((s) => simDone(p, s)).length;
  const simsResolved = scenarios.filter((s) => simResolved(p, s)).length;
  return {
    id: student.id,
    name: student.name,
    joinedAt: student.joinedAt,
    lastSeenAt: student.lastSeenAt,
    online: now - student.lastSeenAt < ONLINE_WINDOW_MS,
    percent: coursePercent(p, modules, scenarios),
    points: p.points,
    updatedAt: p.updatedAt,
    modules: mods,
    simsDone,
    simsResolved,
    simsTotal: scenarios.length,
    courseCompleted: mods.every((m) => m.completed) && simsResolved === scenarios.length,
  };
}

export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.replace(/\s+/g, ' ').trim();
  if (name.length < 2 || name.length > 60) return null;
  return name;
}

export function cleanText(raw: unknown, max: number): string | null {
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (text.length === 0 || text.length > max) return null;
  return text;
}

export function isInt(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}
