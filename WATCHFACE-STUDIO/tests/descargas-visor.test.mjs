// Descargas dentro del visor de artefactos: la capacidad "downloads" recibe el archivo y devuelve
// si se guardó, si la persona lo rechazó o si no está disponible. Se simula el visor con globalThis.claude.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { descargarArchivo } from '../js/almacenamiento.js';

afterEach(() => { delete globalThis.claude; });

test('en el visor, descargar entrega el archivo a la capacidad y devuelve true', async () => {
  const llamadas = [];
  globalThis.claude = {
    use: async (nombre) => (nombre === 'downloads'
      ? { save: async (req) => { llamadas.push(req); return { status: 'saved' }; } }
      : null),
  };
  const blob = new Blob(['{"a":1}'], { type: 'application/json' });
  assert.equal(await descargarArchivo(blob, 'esfera.json'), true);
  assert.equal(llamadas[0].filename, 'esfera.json');
  assert.ok(llamadas[0].data instanceof Blob);
});

test('en el visor, si la persona rechaza la descarga, devuelve false sin error', async () => {
  globalThis.claude = {
    use: async () => ({ save: async () => { throw Object.assign(new Error('no'), { code: 'declined' }); } }),
  };
  assert.equal(await descargarArchivo(new Blob(['x']), 'a.png'), false);
});

test('en el visor sin capacidad de descargas, avisa en lugar de fallar en silencio', async () => {
  globalThis.claude = { use: async () => null };
  await assert.rejects(descargarArchivo(new Blob(['x']), 'a.zip'), /no está disponible en este visor/);
});

test('en el visor, un formato no permitido muestra un mensaje claro', async () => {
  globalThis.claude = {
    use: async () => ({ save: async () => { throw Object.assign(new Error('x'), { code: 'rejected_extension' }); } }),
  };
  await assert.rejects(descargarArchivo(new Blob(['x']), 'a.exe'), /no está permitido/);
});
