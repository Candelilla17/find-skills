// Pruebas de las horas y fechas nuevas (palabras, zonas, calendario), de los mensajes y de la
// marca y el modelo de cada diseño. Usan fechas fijas para que el resultado no dependa del día.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  camposDe, crearElemento, datosCalendario, formatearFecha, formatearZona, horaDeZona,
  horaEnPalabras, normalizarElemento,
} from '../js/elementos.js';
import { exportarDisenoComoJson, importarDisenoDesdeTexto, validarDiseno } from '../js/almacenamiento.js';

const CONTEXTO = { ancho: 450, alto: 450 };
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

test('hora en palabras: en punto, cuartos, medias y minutos', () => {
  assert.equal(horaEnPalabras({ h: 10, m: 10 }), 'Son las diez y diez');
  assert.equal(horaEnPalabras({ h: 13, m: 45 }), 'Son las dos menos cuarto');
  assert.equal(horaEnPalabras({ h: 1, m: 0 }), 'Es la una en punto');
  assert.equal(horaEnPalabras({ h: 0, m: 30 }), 'Son las doce y media');
  assert.equal(horaEnPalabras({ h: 9, m: 15 }), 'Son las nueve y cuarto');
  assert.equal(horaEnPalabras({ h: 12, m: 40 }), 'Es la una menos veinte');
  assert.equal(horaEnPalabras({ h: 23, m: 59 }), 'Son las doce menos uno');
});

test('formatos de fecha nuevos', () => {
  const fecha = new Date(2026, 10, 28);
  assert.equal(formatearFecha('numerico', fecha), '28/11');
  assert.match(formatearFecha('dia-mes', fecha), /28 nov/);
  assert.match(formatearFecha('mes-anio', fecha), /noviembre de 2026/);
  assert.equal(formatearFecha('semana-larga', fecha), 'sábado');
});

test('calendario: primer día de la semana, días del mes y día de hoy', () => {
  const datos = datosCalendario(new Date(2026, 10, 28));
  assert.equal(datos.primero, 6, '1 de noviembre de 2026 es domingo (columna 6 con lunes = 0)');
  assert.equal(datos.dias, 30);
  assert.equal(datos.hoy, 28);
  assert.match(datos.titulo, /^Noviembre de 2026$/);
});

test('zonas horarias: hora de otra ciudad a partir de un instante fijo', () => {
  const instante = new Date('2026-11-28T12:00:00Z');
  assert.deepEqual(horaDeZona('UTC', instante), { h: 12, m: 0 });
  assert.deepEqual(horaDeZona('Asia/Tokyo', instante), { h: 21, m: 0 });
  assert.equal(formatearZona('America/New_York', '12', instante), '7:00 AM');
});

test('zona horaria no válida no rompe el diseño', () => {
  assert.equal(formatearZona('Marte/Olympus_Mons'), '--:--');
  const zona = normalizarElemento({ tipo: 'hora_zona', zona: 'Marte/Olympus_Mons' }, CONTEXTO);
  assert.equal(zona.zona, 'Europe/Madrid');
});

test('mensaje: remitente, texto y contador dentro de rango', () => {
  const mensaje = normalizarElemento({ tipo: 'mensajes', badge: 150, remitente: 'Ana', texto: 'Hola' }, CONTEXTO);
  assert.equal(mensaje.badge, 99);
  assert.equal(mensaje.remitente, 'Ana');
  const claves = camposDe(mensaje).map((c) => c.clave);
  assert.ok(claves.includes('remitente') && claves.includes('texto') && claves.includes('badge'));
});

test('hora binaria, calendario y segunda zona tienen valores por defecto válidos', () => {
  const binaria = crearElemento('hora_binaria', CONTEXTO);
  assert.ok(binaria.tamano >= 2);
  assert.notEqual(binaria.color, binaria.colorApagado);
  const calendario = crearElemento('calendario', CONTEXTO);
  assert.match(calendario.colorHoy, /^#[0-9a-f]{6}$/i);
  const zona = crearElemento('hora_zona', CONTEXTO);
  assert.equal(zona.zona, 'Europe/Madrid');
});

test('marca y modelo se conservan al validar y al exportar e importar', () => {
  const base = { version: 1, ancho: 450, alto: 450, forma: 'circulo', tipo: 'circular', fondo: { tipo: 'color' }, elementos: [] };
  const diseno = validarDiseno({ ...base, marca: 'samsung', modelo: 'galaxy-44' });
  assert.equal(diseno.marca, 'samsung');
  assert.equal(diseno.modelo, 'galaxy-44');
  const importado = importarDisenoDesdeTexto(exportarDisenoComoJson(diseno));
  assert.equal(importado.marca, 'samsung');
  assert.equal(importado.modelo, 'galaxy-44');
});

test('marca no textual se sustituye por vacío (diseño genérico)', () => {
  const diseno = validarDiseno({ version: 1, ancho: 450, alto: 450, forma: 'circulo', fondo: {}, elementos: [], marca: 42 });
  assert.equal(diseno.marca, '');
  assert.equal(diseno.modelo, '');
});

test('catálogo de marcas: cada modelo tiene forma y resolución válidas', () => {
  const marcas = JSON.parse(readFileSync(join(RAIZ, 'data/marcas.json'), 'utf8'));
  const formas = new Set(['circulo', 'cuadrado', 'rectangulo']);
  const ids = new Set();
  for (const marca of marcas) {
    assert.ok(['no', 'pendiente', 'no_aplica', 'desconocido'].includes(marca.instalable), `estado de instalación de ${marca.id}`);
    assert.ok(marca.exportacion.length > 0 && marca.resumen.length > 0);
    for (const modelo of marca.modelos) {
      assert.ok(formas.has(modelo.forma), `forma de ${modelo.id}`);
      assert.ok(Number.isInteger(modelo.resolucion.ancho) && modelo.resolucion.ancho >= 100);
      assert.ok(Number.isInteger(modelo.resolucion.alto) && modelo.resolucion.alto >= 100);
      assert.ok(!ids.has(modelo.id), `id de modelo repetido: ${modelo.id}`);
      ids.add(modelo.id);
    }
  }
  const idsMarcas = marcas.map((m) => m.id);
  for (const id of ['apple', 'samsung', 'huawei', 'garmin', 'multiplataforma']) assert.ok(idsMarcas.includes(id), id);
  assert.ok(marcas.length >= 9, 'catálogo ampliado');
});
