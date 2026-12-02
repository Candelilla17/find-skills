import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute } from './route.ts';

test('rutas principales', () => {
  assert.deepEqual(parseRoute(''), { view: 'inicio' });
  assert.deepEqual(parseRoute('#/'), { view: 'inicio' });
  assert.deepEqual(parseRoute('#/modulos'), { view: 'modulos' });
  assert.deepEqual(parseRoute('#/modulos/areas'), { view: 'modulo', id: 'areas' });
  assert.deepEqual(parseRoute('#/simulaciones'), { view: 'simulaciones' });
  assert.deepEqual(parseRoute('#/simulaciones/sim-control'), { view: 'simulacion', id: 'sim-control' });
  assert.deepEqual(parseRoute('#/cierre'), { view: 'cierre' });
});

test('tolera barras finales, parámetros de consulta y rutas desconocidas', () => {
  assert.deepEqual(parseRoute('#/modulos/areas/'), { view: 'modulo', id: 'areas' });
  assert.deepEqual(parseRoute('#/modulos?x=1'), { view: 'modulos' });
  assert.deepEqual(parseRoute('#/desconocida'), { view: 'inicio' });
});
