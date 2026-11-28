// Verifica que existan todos los archivos definidos en la arquitectura del proyecto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

const ARCHIVOS_ESPERADOS = [
  'index.html',
  'pages/editor.html',
  'pages/catalogo.html',
  'pages/tienda.html',
  'pages/mis-disenos.html',
  'pages/producto.html',
  'pages/marcas.html',
  'css/main.css',
  'css/editor.css',
  'css/store.css',
  'css/responsive.css',
  'js/app.js',
  'js/reloj.js',
  'js/editor.js',
  'js/imagenes.js',
  'js/elementos.js',
  'js/almacenamiento.js',
  'js/catalogo.js',
  'js/ventas.js',
  'js/mis-disenos.js',
  'js/marcas.js',
  'data/tipos-reloj.json',
  'data/plantillas.json',
  'data/productos.json',
  'data/marcas.json',
];

test('existen todos los archivos de la arquitectura', () => {
  const faltantes = ARCHIVOS_ESPERADOS.filter((ruta) => !existsSync(join(RAIZ, ruta)));
  assert.deepEqual(faltantes, []);
});

test('tipos de reloj: cada imagen y forma referenciada es válida', () => {
  const tipos = JSON.parse(readFileSync(join(RAIZ, 'data/tipos-reloj.json'), 'utf8'));
  const formas = new Set(['circulo', 'cuadrado', 'rectangulo']);
  assert.equal(tipos.length, 4, 'deben existir 4 tipos de reloj');
  for (const tipo of tipos) {
    assert.ok(formas.has(tipo.forma), `forma inválida en ${tipo.id}`);
    assert.ok(existsSync(join(RAIZ, tipo.imagen)), `falta la imagen ${tipo.imagen}`);
    const ids = tipo.resoluciones.map((r) => r.id);
    assert.ok(ids.includes(tipo.predeterminada), `predeterminada fuera de resoluciones en ${tipo.id}`);
    for (const r of tipo.resoluciones) assert.equal(r.id, `${r.ancho}x${r.alto}`);
  }
});

test('plantillas: los IDs son únicos y el fondo está definido', () => {
  const plantillas = JSON.parse(readFileSync(join(RAIZ, 'data/plantillas.json'), 'utf8'));
  const ids = plantillas.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const p of plantillas) {
    assert.ok(p.fondo && p.fondo.tipo, `plantilla ${p.id} sin fondo`);
    assert.ok(Array.isArray(p.elementos) && p.elementos.length > 0, `plantilla ${p.id} sin elementos`);
  }
});
