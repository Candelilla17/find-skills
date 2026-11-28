// Pruebas unitarias de la lógica pura: geometría de manecillas, modelo de elementos,
// validación y formato JSON de los diseños, validación de publicaciones y formatos.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  anguloManecilla, crearDisenoNuevo, crearElemento, elementosDePlantilla,
  formatearFecha, formatearHora, matrizElemento, normalizarElemento, puntoEnElemento,
} from '../js/elementos.js';
import {
  exportarDisenoComoJson, importarDisenoDesdeTexto, nombreArchivo, validarDiseno,
} from '../js/almacenamiento.js';
import { obtenerHora } from '../js/reloj.js';
import { formatearPrecio } from '../js/app.js';
import { validarPublicacion } from '../js/ventas.js';
import { nombreFuenteDesdeArchivo } from '../js/imagenes.js';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const cargar = (ruta) => JSON.parse(readFileSync(join(RAIZ, ruta), 'utf8'));

const CONTEXTO = { ancho: 450, alto: 450 };
const TIPO_CIRCULAR = { id: 'circular', nombre: 'Circular', forma: 'circulo' };

/** Contexto mínimo de canvas para las pruebas de medición de texto. */
const ctxFalso = {
  save() {},
  restore() {},
  set font(_v) {},
  measureText: (t) => ({ width: t.length * 10 }),
};

test('ángulos de manecillas según la hora', () => {
  assert.equal(anguloManecilla('hora', { h: 3, m: 0, s: 0 }), 90);
  assert.equal(anguloManecilla('minuto', { h: 0, m: 15, s: 0 }), 90);
  assert.equal(anguloManecilla('segundo', { h: 0, m: 0, s: 30 }), 180);
  assert.ok(Math.abs(anguloManecilla('hora', { h: 10, m: 10, s: 30 }) - 305.25) < 1e-9);
  assert.equal(anguloManecilla('hora', { h: 15, m: 0, s: 0 }), 90, 'las 15 h equivalen a las 3');
});

test('la vista fija es 10:10:30 y la vista en vivo usa la hora indicada', () => {
  assert.deepEqual(obtenerHora('fija'), { h: 10, m: 10, s: 30 });
  assert.deepEqual(obtenerHora('en-vivo', new Date(2026, 0, 1, 7, 8, 9)), { h: 7, m: 8, s: 9 });
});

test('formato de hora de 24 y 12 horas', () => {
  assert.equal(formatearHora({ h: 9, m: 5 }, '24'), '09:05');
  assert.equal(formatearHora({ h: 0, m: 5 }, '12'), '12:05 AM');
  assert.equal(formatearHora({ h: 15, m: 30 }, '12'), '3:30 PM');
  assert.equal(formatearHora({ h: 12, m: 0 }, '12'), '12:00 PM');
});

test('formato de fecha en español', () => {
  const fecha = new Date(2026, 10, 28);
  assert.equal(formatearFecha('dia-numero', fecha), '28');
  assert.match(formatearFecha('dia-semana', fecha), /28$/);
  assert.match(formatearFecha('fecha-completa', fecha), /28/);
});

test('crear un elemento lo centra y aplica valores por defecto del tipo', () => {
  const el = crearElemento('marcadores', CONTEXTO);
  assert.equal(el.x, 225);
  assert.equal(el.y, 225);
  assert.equal(el.estilo, 'puntos');
  assert.equal(el.cantidad, 12);
  assert.equal(el.radio, Math.round(450 * 0.41));
  assert.equal(el.visible, true);
  assert.equal(el.bloqueado, false);
  assert.match(el.id, /\S{8,}/);
});

test('normalizar limita valores fuera de rango y corrige opciones no válidas', () => {
  const el = normalizarElemento({
    tipo: 'manecilla', largo: 99999, ancho: -4, tipoManecilla: 'inventada', color: 'rojo', rot: 720, opacidad: 9,
  }, CONTEXTO);
  assert.equal(el.largo, 1000);
  assert.equal(el.ancho, 1);
  assert.equal(el.tipoManecilla, 'hora');
  assert.equal(el.color, '#f5f6fa');
  assert.equal(el.rot, 180);
  assert.equal(el.opacidad, 1);
});

test('tipos de elemento desconocidos se rechazan', () => {
  assert.throws(() => normalizarElemento({ tipo: 'script' }, CONTEXTO), /no admitido/);
  assert.throws(() => normalizarElemento(null, CONTEXTO), /no es válido/);
});

test('las imágenes solo admiten PNG, JPEG o WEBP en data URL', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  const script = 'javascript:alert(1)';
  assert.equal(normalizarElemento({ tipo: 'imagen', src: png }, CONTEXTO).src, png);
  assert.equal(normalizarElemento({ tipo: 'imagen', src: script }, CONTEXTO).src, '');
});

test('una plantilla se adapta al tamaño real del diseño', () => {
  const plantilla = cargar('data/plantillas.json').find((p) => p.id === 'clasico');
  const elementos = elementosDePlantilla(plantilla, 390, 390);
  const hora = elementos.find((e) => e.nombre === 'Hora');
  assert.equal(hora.largo, Math.round(100 * 390 / 450));
  assert.equal(hora.x, 195);
  assert.equal(hora.y, 195);
});

test('crear un diseño nuevo toma la forma del tipo y el fondo de la plantilla', () => {
  const plantilla = cargar('data/plantillas.json').find((p) => p.id === 'digital');
  const diseno = crearDisenoNuevo({ tipo: TIPO_CIRCULAR, ancho: 466, alto: 466, plantilla });
  assert.equal(diseno.forma, 'circulo');
  assert.equal(diseno.fondo.tipo, 'degradado');
  assert.equal(diseno.elementos.length, plantilla.elementos.length);
  assert.equal(diseno.version, 1);
});

test('posición de un punto respecto a un texto centrado', () => {
  const el = crearElemento('texto', CONTEXTO, { texto: 'Hola', tamano: 20, fuente: 'Arial' });
  assert.equal(puntoEnElemento(ctxFalso, el, 225, 225), true, 'el centro del texto');
  assert.equal(puntoEnElemento(ctxFalso, el, 400, 225), false, 'lejos del texto');
  el.visible = false;
  assert.equal(puntoEnElemento(ctxFalso, el, 225, 225), false, 'un elemento oculto no se selecciona');
});

test('los marcadores se seleccionan por el anillo, no por el centro', () => {
  const el = crearElemento('marcadores', CONTEXTO, { radio: 100, tamano: 6 });
  assert.equal(puntoEnElemento(ctxFalso, el, 325, 225), true, 'sobre el anillo');
  assert.equal(puntoEnElemento(ctxFalso, el, 225, 225), false, 'en el centro');
});

test('la matriz de una manecilla usa la hora, no la rotación manual', () => {
  const el = crearElemento('manecilla', CONTEXTO, { tipoManecilla: 'minuto', rot: 45 });
  const m = matrizElemento(el, { h: 10, m: 15, s: 0 });
  assert.ok(Math.abs(m.angulo - (90 * Math.PI) / 180) < 1e-9);
});

test('validar diseño: rechaza estructuras incorrectas', () => {
  const base = { version: 1, ancho: 450, alto: 450, forma: 'circulo', fondo: {}, elementos: [] };
  assert.throws(() => validarDiseno({ ...base, version: 2 }), /versión/);
  assert.throws(() => validarDiseno({ ...base, ancho: 50 }), /entre 100 y 1000/);
  assert.throws(() => validarDiseno({ ...base, forma: 'triangulo' }), /forma/);
  assert.throws(() => validarDiseno({ ...base, elementos: new Array(301).fill({ tipo: 'texto' }) }), /máximo 300/);
  assert.throws(() => validarDiseno('texto'), /no contiene un diseño/);
});

test('validar diseño: descarta tipografías con datos no válidos', () => {
  const diseno = validarDiseno({
    version: 1, ancho: 450, alto: 450, forma: 'circulo', fondo: { tipo: 'color', color: '#000000' }, elementos: [],
    fuentes: [
      { nombre: 'Buena', dataURL: 'data:font/ttf;base64,AAAA' },
      { nombre: 'Mala', dataURL: 'data:text/html;base64,PGgxPg==' },
    ],
  });
  assert.deepEqual(diseno.fuentes.map((f) => f.nombre), ['Buena']);
});

test('exportar e importar JSON conserva el diseño y asigna un id nuevo', () => {
  const plantilla = cargar('data/plantillas.json').find((p) => p.id === 'minimalista');
  const original = crearDisenoNuevo({ tipo: TIPO_CIRCULAR, ancho: 466, alto: 466, plantilla, nombre: 'Prueba' });
  const texto = exportarDisenoComoJson(original);
  const importado = importarDisenoDesdeTexto(texto);
  assert.equal(importado.nombre, 'Prueba');
  assert.equal(importado.elementos.length, original.elementos.length);
  assert.notEqual(importado.id, original.id);
  assert.deepEqual(importado.elementos.map((e) => e.tipo), original.elementos.map((e) => e.tipo));
});

test('importar JSON mal formado produce un mensaje claro', () => {
  assert.throws(() => importarDisenoDesdeTexto('{ no es json'), /no es un JSON válido/);
});

test('validar publicación: título, precio, moneda y situación', () => {
  const buena = { titulo: 'Esfera azul', descripcion: '', precio: '4.5', moneda: 'USD', situacion: 'publicado' };
  assert.equal(validarPublicacion(buena), null);
  assert.match(validarPublicacion({ ...buena, titulo: 'ab' }), /entre 3 y 80/);
  assert.match(validarPublicacion({ ...buena, precio: '-1' }), /entre 0 y 100 000/);
  assert.match(validarPublicacion({ ...buena, precio: '1.234' }), /dos decimales/);
  assert.match(validarPublicacion({ ...buena, moneda: 'XYZ' }), /moneda/);
  assert.match(validarPublicacion({ ...buena, situacion: 'vendido' }), /situación/);
  assert.match(validarPublicacion({ ...buena, descripcion: 'x'.repeat(1001) }), /1000/);
});

test('formato de precios', () => {
  assert.equal(formatearPrecio(0, 'USD'), 'Gratuito');
  assert.match(formatearPrecio(4.5, 'USD'), /4,50/);
  assert.match(formatearPrecio(12, 'EUR'), /12,00/);
});

test('nombres de archivo y tipografía seguros', () => {
  assert.equal(nombreArchivo('Clásico de prueba!'), 'clasico-de-prueba');
  assert.equal(nombreArchivo(''), 'esfera');
  assert.equal(nombreFuenteDesdeArchivo('Mi-Fuente_01.ttf'), 'Mi-Fuente01');
  assert.equal(nombreFuenteDesdeArchivo('.ttf'), 'Tipografía personal');
});
