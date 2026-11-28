// Pruebas de los elementos añadidos en la versión profesional: GPS, reloj de arena, track,
// ajustes de imagen y estilos de texto. Comprueban límites, valores por defecto y el formato JSON.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camposDe, crearElemento, fraccionArena, normalizarElemento } from '../js/elementos.js';
import { exportarDisenoComoJson, importarDisenoDesdeTexto, validarDiseno } from '../js/almacenamiento.js';

const CONTEXTO = { ancho: 450, alto: 450 };

test('GPS: valores por defecto y señal limitada entre 0 y 4 barras', () => {
  const gps = crearElemento('gps', CONTEXTO);
  assert.equal(gps.senal, 3);
  assert.match(gps.texto, /N/);
  const ajustado = normalizarElemento({ tipo: 'gps', senal: 9, tamano: 500 }, CONTEXTO);
  assert.equal(ajustado.senal, 4);
  assert.equal(ajustado.tamano, 200);
});

test('Reloj de arena: llenado limitado a 0-100 y modo de llenado válido', () => {
  const arena = normalizarElemento({ tipo: 'arena', llenado: 250, automatico: 'inventado' }, CONTEXTO);
  assert.equal(arena.llenado, 100);
  assert.equal(arena.automatico, 'tiempo');
});

test('Reloj de arena: en modo tiempo sigue los segundos; en manual usa el llenado', () => {
  const arena = crearElemento('arena', CONTEXTO);
  assert.equal(fraccionArena(arena, { h: 0, m: 0, s: 30 }), 0.5);
  assert.equal(fraccionArena(arena, { h: 0, m: 0, s: 60 }), 1);
  const manual = { ...arena, automatico: 'manual', llenado: 20 };
  assert.equal(fraccionArena(manual, { h: 0, m: 0, s: 45 }), 0.2);
});

test('Track: progreso limitado a 0-100 y colores no válidos sustituidos', () => {
  const track = normalizarElemento({ tipo: 'track', valor: 180, color: 'verde', colorFondo: '#123456' }, CONTEXTO);
  assert.equal(track.valor, 100);
  assert.equal(track.color, '#34d399');
  assert.equal(track.colorFondo, '#123456');
});

test('Imagen: zoom, brillo, desenfoque y recorte dentro de rango', () => {
  const img = normalizarElemento({
    tipo: 'imagen', src: 'data:image/png;base64,AAAA', zoom: 10, brillo: -50,
    recorte: 'estrella', ajuste: 'cubrir', desenfoque: 99,
  }, CONTEXTO);
  assert.equal(img.zoom, 3);
  assert.equal(img.brillo, 0);
  assert.equal(img.recorte, 'ninguno');
  assert.equal(img.ajuste, 'cubrir');
  assert.equal(img.desenfoque, 20);
});

test('Texto: negrita y sombra solo admiten valores válidos', () => {
  const texto = normalizarElemento({ tipo: 'texto', peso: 'XL', sombra: 'mucha' }, CONTEXTO);
  assert.equal(texto.peso, 'normal');
  assert.equal(texto.sombra, 'no');
});

test('El panel de la imagen incluye ajuste, recorte, zoom y color', () => {
  const claves = camposDe(crearElemento('imagen', CONTEXTO)).map((c) => c.clave);
  for (const clave of ['ajuste', 'recorte', 'zoom', 'brillo', 'contraste', 'saturacion']) {
    assert.ok(claves.includes(clave), `falta el campo ${clave}`);
  }
});

test('Exportar e importar conserva GPS, reloj de arena y track', () => {
  const diseno = validarDiseno({
    version: 1, ancho: 450, alto: 450, forma: 'circulo', tipo: 'circular',
    fondo: { tipo: 'color', color: '#000000' }, fuentes: [],
    elementos: [crearElemento('gps', CONTEXTO), crearElemento('arena', CONTEXTO), crearElemento('track', CONTEXTO)],
  });
  const importado = importarDisenoDesdeTexto(exportarDisenoComoJson(diseno));
  assert.deepEqual(importado.elementos.map((e) => e.tipo), ['gps', 'arena', 'track']);
});
