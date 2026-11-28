// Adaptación de un diseño a otro modelo (otra forma y resolución) y marca escrita a mano.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adaptarDiseno, crearDisenoNuevo, crearElemento } from '../js/elementos.js';
import { etiquetaInstalable, etiquetaMarcaModelo } from '../js/app.js';
import { validarDiseno } from '../js/almacenamiento.js';

const TIPO = { id: 'circular', nombre: 'Circular', forma: 'circulo' };
const CTX = { ancho: 466, alto: 466 };

function disenoCon(elementos) {
  return { ...crearDisenoNuevo({ tipo: TIPO, ancho: 466, alto: 466 }), elementos };
}

test('adaptar: escala posiciones por ejes y tamaños con el factor menor', () => {
  const original = disenoCon([crearElemento('texto', CTX, { x: 233, y: 233, tamano: 40 })]);
  const copia = adaptarDiseno(original, {
    ancho: 396, alto: 484, forma: 'rectangulo', tipo: 'rectangular',
    marca: 'apple', modelo: 'apple-45', marcaNombre: 'Apple Watch', modeloNombre: 'Apple Watch Series 45 mm',
  });
  const texto = copia.elementos[0];
  assert.equal(texto.x, Math.round((233 * 396) / 466));
  assert.equal(texto.y, Math.round((233 * 484) / 466));
  assert.equal(texto.tamano, Math.round(40 * Math.min(396 / 466, 484 / 466)));
  assert.equal(copia.forma, 'rectangulo');
  assert.equal(copia.ancho, 396);
  assert.equal(copia.alto, 484);
  assert.equal(copia.marca, 'apple');
  assert.equal(copia.modeloNombre, 'Apple Watch Series 45 mm');
});

test('adaptar no modifica el original y genera ids nuevos', () => {
  const original = disenoCon([crearElemento('marcadores', CTX), crearElemento('texto', CTX)]);
  const antes = JSON.stringify(original);
  const copia = adaptarDiseno(original, { ancho: 352, alto: 430, forma: 'rectangulo', tipo: 'rectangular' });
  assert.equal(JSON.stringify(original), antes, 'el original debe quedar igual');
  assert.notEqual(copia.id, original.id);
  assert.equal(copia.elementos.length, original.elementos.length);
  assert.ok(copia.elementos.every((e, i) => e.id !== original.elementos[i].id));
});

test('adaptar conserva los tipos de elemento, incluidas las horas y mensajes nuevos', () => {
  const tipos = ['hora_palabras', 'hora_binaria', 'calendario', 'mensajes', 'gps', 'hora_zona'];
  const original = disenoCon(tipos.map((t) => crearElemento(t, CTX)));
  const copia = adaptarDiseno(original, { ancho: 410, alto: 502, forma: 'rectangulo', tipo: 'rectangular' });
  assert.deepEqual(copia.elementos.map((e) => e.tipo), tipos);
});

test('adaptar a un modelo cuadrado mantiene el fondo y las fuentes', () => {
  const original = { ...disenoCon([]), fuentes: [{ nombre: 'Mi fuente', dataURL: 'data:font/ttf;base64,AAAA' }] };
  const copia = adaptarDiseno(original, { ancho: 336, alto: 336, forma: 'cuadrado', tipo: 'cuadrado' });
  assert.deepEqual(copia.fondo, original.fondo);
  assert.deepEqual(copia.fuentes, original.fuentes);
});

test('etiqueta de instalación: el estado desconocido se describe como no verificado', () => {
  assert.match(etiquetaInstalable('desconocido'), /No verificado/);
  assert.equal(etiquetaInstalable('valor-raro'), 'Estado desconocido');
});

test('marca y modelo escritos a mano se conservan al validar el diseño', () => {
  const diseno = validarDiseno({
    version: 1, ancho: 450, alto: 450, forma: 'circulo', fondo: {}, elementos: [],
    marca: 'personalizada', modelo: 'personalizado', marcaNombre: 'Casio', modeloNombre: 'GBD-H2000',
  });
  assert.equal(diseno.marcaNombre, 'Casio');
  assert.equal(diseno.modeloNombre, 'GBD-H2000');
  const sinNombre = validarDiseno({ version: 1, ancho: 450, alto: 450, forma: 'circulo', fondo: {}, elementos: [], marcaNombre: 7 });
  assert.equal(sinNombre.marcaNombre, '');
});

test('etiqueta marca · modelo sin repetir la marca', () => {
  assert.equal(etiquetaMarcaModelo('Apple Watch', 'Apple Watch Series 45 mm'), 'Apple Watch Series 45 mm');
  assert.equal(etiquetaMarcaModelo('Garmin', 'Venu 3'), 'Garmin · Venu 3');
  assert.equal(etiquetaMarcaModelo('Casio', undefined), 'Casio');
});
