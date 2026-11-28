// Widgets de datos (clima, altímetro, barómetro, gráfico, brújula, métricas, luna, anillos, bisel,
// ventana de fecha), paletas de color y plantillas nuevas. El clima se prueba con un servicio simulado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  adaptarDiseno, aplicarPaleta, crearDisenoNuevo, crearElemento, elementosDePlantilla, limitesLocales, normalizarElemento,
} from '../js/elementos.js';
import { faseLunar, parseValores } from '../js/widgets.js';
import { consultarClima, mapearCodigoClima, parseClima } from '../js/datos.js';

const CTX = { ancho: 450, alto: 450 };
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const cargar = (ruta) => JSON.parse(readFileSync(join(RAIZ, ruta), 'utf8'));

test('fase lunar: luna nueva de referencia y luna llena a media lunación', () => {
  const nueva = faseLunar(new Date(Date.UTC(2000, 0, 6, 18, 14)));
  assert.ok(nueva < 0.001 || nueva > 0.999, `fase de luna nueva: ${nueva}`);
  const llena = faseLunar(new Date(Date.UTC(2000, 0, 6, 18, 14) + 14.765294 * 86400000));
  assert.ok(Math.abs(llena - 0.5) < 0.001, `fase de luna llena: ${llena}`);
  const hoy = faseLunar();
  assert.ok(hoy >= 0 && hoy < 1);
});

test('parseValores lee números separados por comas, espacios o punto y coma', () => {
  assert.deepEqual(parseValores('12, 40 7; x 9'), [12, 40, 7, 9]);
  assert.deepEqual(parseValores(''), []);
  assert.deepEqual(parseValores(null), []);
});

test('códigos del servicio de clima se traducen a condiciones del widget', () => {
  assert.equal(mapearCodigoClima(0), 'soleado');
  assert.equal(mapearCodigoClima(2), 'parcial');
  assert.equal(mapearCodigoClima(3), 'nublado');
  assert.equal(mapearCodigoClima(45), 'niebla');
  assert.equal(mapearCodigoClima(63), 'lluvia');
  assert.equal(mapearCodigoClima(75), 'nieve');
  assert.equal(mapearCodigoClima(96), 'tormenta');
  assert.equal(mapearCodigoClima(999), 'nublado');
});

test('parseClima devuelve temperatura, condición y presión; error si falta la temperatura', () => {
  const datos = parseClima({ current: { temperature_2m: 18.44, weather_code: 63, surface_pressure: 1009.6 } });
  assert.deepEqual(datos, { temperatura: 18.4, condicion: 'lluvia', presion: 1010 });
  assert.throws(() => parseClima({ current: { weather_code: 0 } }), /temperatura/);
});

test('consultarClima usa el servicio indicado y propaga errores HTTP', async () => {
  const llamadas = [];
  const ok = async (url) => {
    llamadas.push(url);
    return { ok: true, json: async () => ({ current: { temperature_2m: 21, weather_code: 0, surface_pressure: 1015 } }) };
  };
  const datos = await consultarClima(40.4, -3.7, ok);
  assert.equal(datos.condicion, 'soleado');
  assert.match(llamadas[0], /latitude=40\.4/);
  assert.match(llamadas[0], /surface_pressure/);
  const fallido = async () => ({ ok: false, status: 503 });
  await assert.rejects(consultarClima(0, 0, fallido), /503/);
});

test('normalizar: valores de los widgets quedan dentro de rango y las opciones válidas', () => {
  const clima = normalizarElemento({ tipo: 'clima', temperatura: 999, condicion: 'volcan', unidad: 'k' }, CTX);
  assert.equal(clima.temperatura, 60);
  assert.equal(clima.condicion, 'soleado');
  assert.equal(clima.unidad, 'c');
  const brujula = normalizarElemento({ tipo: 'brujula', rumbo: 900 }, CTX);
  assert.equal(brujula.rumbo, 359);
  const anillos = normalizarElemento({ tipo: 'anillos', grosor: -4, colorSegundo: 'verde' }, CTX);
  assert.equal(anillos.grosor, 2);
  assert.match(anillos.colorSegundo, /^#[0-9a-f]{6}$/);
  const altimetro = normalizarElemento({ tipo: 'altimetro', altitud: 99999, unidad: 'ft' }, CTX);
  assert.equal(altimetro.altitud, 9000);
  assert.equal(altimetro.unidad, 'ft');
});

test('cada widget nuevo tiene valores por defecto y medidas positivas', () => {
  const tipos = ['clima', 'altimetro', 'barometro', 'grafico', 'brujula', 'contador', 'luna', 'anillos', 'bisel', 'ventana_fecha'];
  for (const tipo of tipos) {
    const el = crearElemento(tipo, CTX);
    const b = limitesLocales({}, el);
    assert.ok(b.x1 > b.x0 && b.y1 > b.y0, `medidas de ${tipo}`);
    assert.ok(Math.abs(b.x0 + b.x1) < 1e-6, `${tipo} centrado en X`);
  }
});

test('paleta: cambia el fondo, los textos, los acentos y la manecilla de segundos', () => {
  const paletas = cargar('data/paletas.json');
  const paleta = paletas.find((p) => p.id === 'naranja');
  const diseno = crearDisenoNuevo({ tipo: { id: 'circular', nombre: 'Circular', forma: 'circulo' }, ancho: 450, alto: 450, plantilla: cargar('data/plantillas.json')[0] });
  aplicarPaleta(diseno, paleta);
  assert.equal(diseno.fondo.color, paleta.fondo);
  const segundos = diseno.elementos.find((e) => e.tipoManecilla === 'segundo');
  assert.equal(segundos.color, paleta.acento);
  const horas = diseno.elementos.find((e) => e.tipoManecilla === 'hora');
  assert.equal(horas.color, paleta.texto);
  assert.equal(paletas.length, 4);
});

test('plantillas nuevas: los elementos se crean sin errores y hay ocho plantillas', () => {
  const plantillas = cargar('data/plantillas.json');
  assert.equal(plantillas.length, 8);
  for (const plantilla of plantillas) {
    const elementos = elementosDePlantilla(plantilla, 396, 396);
    assert.equal(elementos.length, plantilla.elementos.length, `plantilla ${plantilla.id}`);
  }
});

test('adaptar un diseño con widgets conserva sus tipos y escala el bisel y los anillos', () => {
  const original = {
    ...crearDisenoNuevo({ tipo: { id: 'circular', nombre: 'Circular', forma: 'circulo' }, ancho: 466, alto: 466 }),
    elementos: [crearElemento('bisel', CTX, { radio: 200 }), crearElemento('anillos', CTX, { radio: 180, grosor: 10 })],
  };
  const copia = adaptarDiseno(original, { ancho: 396, alto: 396, forma: 'circulo', tipo: 'circular' });
  assert.deepEqual(copia.elementos.map((e) => e.tipo), ['bisel', 'anillos']);
  assert.equal(copia.elementos[0].radio, Math.round(200 * 396 / 466));
  assert.equal(copia.elementos[1].grosor, Math.round(10 * 396 / 466));
});
