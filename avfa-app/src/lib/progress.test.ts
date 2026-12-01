import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODULES } from '../data/modules.ts';
import { SIMULATIONS } from '../data/simulations.ts';
import {
  EMPTY_PROGRESS,
  canTakeTest,
  finalGrade,
  gradeTest,
  isApproved,
  moduleState,
  nextStep,
  participationScore,
  recordSim,
  recordTest,
  setExposition,
  setReflection,
  setReviewed,
  summary,
  type Progress,
} from './progress.ts';

const [legislacion, areas] = MODULES;
const [simControl, simPatrullaje] = SIMULATIONS;
const LONG_REFLECTION = 'Verificaría primero la competencia de la autoridad y la norma aplicable al lugar del hecho.';

/** Módulo con revisión, aporte suficiente y simulación asociada resuelta al 100 %. */
function participating(p: Progress, modId: string, simId: string): Progress {
  let next = setReviewed(p, modId, true);
  next = setReflection(next, modId, LONG_REFLECTION);
  return recordSim(next, simId, 100);
}

test('el contenido tiene 2 módulos, 2 simulaciones y pruebas de 5 preguntas válidas', () => {
  assert.equal(MODULES.length, 2);
  assert.equal(SIMULATIONS.length, 2);
  for (const m of MODULES) {
    assert.equal(m.test.length, 5, `prueba de ${m.id}`);
    for (const q of m.test) assert.ok(q.answer >= 0 && q.answer < q.options.length);
  }
});

test('cada paso de simulación tiene una retroalimentación por opción y una respuesta válida', () => {
  for (const s of SIMULATIONS) {
    assert.ok(s.steps.length >= 3, `${s.id} debe tener varios pasos`);
    for (const step of s.steps) {
      assert.equal(step.feedback.length, step.options.length, `${s.id}: ${step.title}`);
      assert.ok(step.answer >= 0 && step.answer < step.options.length);
    }
  }
});

test('la integración es consistente: cada simulación apunta a un módulo y viceversa', () => {
  assert.equal(legislacion.relatedSimId, simControl.id);
  assert.equal(simControl.relatedModuleId, legislacion.id);
  assert.equal(areas.relatedSimId, simPatrullaje.id);
  assert.equal(simPatrullaje.relatedModuleId, areas.id);
});

test('la prueba escrita solo se habilita con revisión de contenidos y aporte de al menos 40 caracteres', () => {
  assert.equal(canTakeTest(EMPTY_PROGRESS, legislacion.id), false);

  const reviewedOnly = setReviewed(EMPTY_PROGRESS, legislacion.id, true);
  assert.equal(canTakeTest(reviewedOnly, legislacion.id), false, 'falta el aporte');

  const shortAporte = setReflection(reviewedOnly, legislacion.id, 'Muy corto');
  assert.equal(canTakeTest(shortAporte, legislacion.id), false, 'aporte demasiado corto');

  const ok = setReflection(reviewedOnly, legislacion.id, LONG_REFLECTION);
  assert.equal(canTakeTest(ok, legislacion.id), true);
});

test('participación: revisión 20 + aporte 30 + simulación proporcional hasta 50', () => {
  assert.equal(participationScore(EMPTY_PROGRESS, legislacion), 0);
  assert.equal(participationScore(participating(EMPTY_PROGRESS, legislacion.id, simControl.id), legislacion), 100);

  const halfSim = recordSim(EMPTY_PROGRESS, simControl.id, 50);
  assert.equal(participationScore(halfSim, legislacion), 25);
});

test('calificación final = 40 % participación + 60 % prueba escrita', () => {
  const full = participating(EMPTY_PROGRESS, legislacion.id, simControl.id);
  assert.equal(finalGrade(full, legislacion), 40, 'participación total sin prueba: 40');

  const withTest80 = recordTest(full, legislacion.id, 80);
  assert.equal(finalGrade(withTest80, legislacion), 88); // 40 + 48
  assert.equal(isApproved(withTest80, legislacion), true);

  const withTest60 = recordTest(full, legislacion.id, 60);
  assert.equal(finalGrade(withTest60, legislacion), 76); // 40 + 36
  assert.equal(isApproved(withTest60, legislacion), false, 'con prueba de 60 no se culmina');
});

test('la prueba conserva el mejor puntaje y cuenta los intentos', () => {
  let p = recordTest(EMPTY_PROGRESS, legislacion.id, 80);
  p = recordTest(p, legislacion.id, 60);
  assert.equal(p.modules[legislacion.id].testBest, 80);
  assert.equal(p.modules[legislacion.id].testAttempts, 2);
});

test('el módulo 2 solo se habilita al culminar el módulo 1', () => {
  assert.equal(moduleState(EMPTY_PROGRESS, MODULES, 0), 'open');
  assert.equal(moduleState(EMPTY_PROGRESS, MODULES, 1), 'locked');

  const half = recordTest(participating(EMPTY_PROGRESS, legislacion.id, simControl.id), legislacion.id, 60);
  assert.equal(moduleState(half, MODULES, 1), 'locked', 'sin culminar el módulo 1 no se habilita el 2');

  const done = recordTest(participating(EMPTY_PROGRESS, legislacion.id, simControl.id), legislacion.id, 100);
  assert.equal(moduleState(done, MODULES, 0), 'approved');
  assert.equal(moduleState(done, MODULES, 1), 'open');
});

test('una simulación se resuelve con 75 o más y conserva el mejor puntaje', () => {
  let p = recordSim(EMPTY_PROGRESS, simControl.id, 50);
  assert.equal(p.sims[simControl.id], 50);
  p = recordSim(p, simControl.id, 75);
  p = recordSim(p, simControl.id, 25);
  assert.equal(p.sims[simControl.id], 75);
});

test('gradeTest: 4 de 5 aciertos = 80; respuestas vacías cuentan como incorrectas', () => {
  const answers = legislacion.test.map((q) => q.answer);
  answers[0] = (legislacion.test[0].answer + 1) % legislacion.test[0].options.length;
  const r = gradeTest(legislacion.test, answers);
  assert.equal(r.score, 80);
  assert.equal(r.results[0].correct, false);
  assert.equal(r.results[0].correctIndex, legislacion.test[0].answer);

  const empty = gradeTest(legislacion.test, [null, null, null, null, null]);
  assert.equal(empty.score, 0);
});

test('nextStep: módulos en orden, luego simulaciones, luego el cierre, al final ruta completada', () => {
  const start = nextStep(EMPTY_PROGRESS);
  assert.equal(start.kind, 'module');
  assert.equal((start as { id: string }).id, 'legislacion');

  // Culmina el módulo 1 (la simulación 1 queda resuelta como parte de su participación).
  const afterFirst = recordTest(participating(EMPTY_PROGRESS, legislacion.id, simControl.id), legislacion.id, 100);
  const second = nextStep(afterFirst);
  assert.equal(second.kind, 'module');
  assert.equal((second as { id: string }).id, 'areas');

  // Culmina el módulo 2 y la simulación 2: solo falta la exposición final.
  const allModules = recordTest(participating(afterFirst, areas.id, simPatrullaje.id), areas.id, 100);
  assert.deepEqual(nextStep(allModules), { kind: 'cierre' });
  assert.deepEqual(nextStep(setExposition(allModules, true)), { kind: 'done' });
});

test('nextStep pasa a la simulación pendiente cuando los módulos ya están culminados', () => {
  // Módulo 1 culminado con simulación resuelta.
  let p = recordTest(participating(EMPTY_PROGRESS, legislacion.id, simControl.id), legislacion.id, 100);
  // Módulo 2 culminado sin simulación: revisión 20 + aporte 30 + prueba 100 → 0.4·50 + 0.6·100 = 80.
  p = recordTest(setReviewed(setReflection(p, areas.id, LONG_REFLECTION), areas.id, true), areas.id, 100);
  assert.equal(isApproved(p, areas), true);

  const step = nextStep(p);
  assert.equal(step.kind, 'sim');
  assert.equal((step as { id: string }).id, simPatrullaje.id);
});

test('summary: 5 elementos (2 módulos, 2 simulaciones, exposición) y porcentaje combinado', () => {
  let p = recordTest(participating(EMPTY_PROGRESS, legislacion.id, simControl.id), legislacion.id, 100);
  const s = summary(p);
  assert.equal(s.modulesApproved, 1);
  assert.equal(s.simsDone, 1);
  assert.equal(s.exposition, false);
  assert.equal(s.pct, Math.round((2 / 5) * 100));

  p = setExposition(p, true);
  assert.equal(summary(p).pct, Math.round((3 / 5) * 100));
});
