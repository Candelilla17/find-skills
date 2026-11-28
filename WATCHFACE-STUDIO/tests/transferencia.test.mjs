// Transferencia sin servidor: código de texto de ida y vuelta, ZIP del paquete para otra tienda
// (se lee de vuelta con un lector independiente) y rechazo de códigos dañados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codificarDiseno, decodificarDiseno, LIMITE_CODIGO } from '../js/transferencia.js';
import { crc32, crearZip, paqueteParaTienda } from '../js/paquete.js';
import { crearDisenoNuevo, crearElemento } from '../js/elementos.js';

const TIPO = { id: 'circular', nombre: 'Circular', forma: 'circulo' };

function disenoDePrueba(extra = {}) {
  return {
    ...crearDisenoNuevo({ tipo: TIPO, ancho: 466, alto: 466, nombre: 'Prueba de envío' }),
    elementos: [crearElemento('texto', { ancho: 466, alto: 466 }, { texto: 'Hola' }), crearElemento('clima', { ancho: 466, alto: 466 })],
    ...extra,
  };
}

/** Lector independiente del ZIP (formato estándar sin compresión): devuelve nombre y contenido. */
function leerZip(bytes) {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fin = -1;
  for (let i = bytes.length - 22; i >= 0; i--) {
    if (vista.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  }
  assert.ok(fin >= 0, 'falta el registro de fin de ZIP');
  const cantidad = vista.getUint16(fin + 10, true);
  let pos = vista.getUint32(fin + 16, true);
  const decoder = new TextDecoder();
  const entradas = {};
  for (let i = 0; i < cantidad; i++) {
    assert.equal(vista.getUint32(pos, true), 0x02014b50, 'entrada del directorio central');
    const tamano = vista.getUint32(pos + 20, true);
    const longitudNombre = vista.getUint16(pos + 28, true);
    const offsetLocal = vista.getUint32(pos + 42, true);
    const nombre = decoder.decode(bytes.subarray(pos + 46, pos + 46 + longitudNombre));
    assert.equal(vista.getUint32(offsetLocal, true), 0x04034b50, `cabecera local de ${nombre}`);
    const nombreLocal = vista.getUint16(offsetLocal + 26, true);
    const inicio = offsetLocal + 30 + nombreLocal;
    const datos = bytes.subarray(inicio, inicio + tamano);
    assert.equal(crc32(datos), vista.getUint32(pos + 16, true), `CRC de ${nombre}`);
    entradas[nombre] = datos;
    pos += 46 + longitudNombre;
  }
  return entradas;
}

test('CRC-32 coincide con el valor estándar', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('ZIP: las entradas se pueden leer de vuelta con su contenido exacto', () => {
  const codificador = new TextEncoder();
  const bytes = crearZip([
    { nombre: 'a.txt', datos: codificador.encode('hola') },
    { nombre: 'carpeta-ñ/b.json', datos: codificador.encode('{"x":1}') },
  ], new Date(2026, 10, 28));
  const entradas = leerZip(bytes);
  assert.equal(new TextDecoder().decode(entradas['a.txt']), 'hola');
  assert.equal(new TextDecoder().decode(entradas['carpeta-ñ/b.json']), '{"x":1}');
});

test('código de transferencia: ida y vuelta conserva nombre, elementos y medidas', async () => {
  const original = disenoDePrueba();
  const codigo = await codificarDiseno(original);
  assert.ok(codigo.startsWith('WFS1:'));
  assert.ok(codigo.length < LIMITE_CODIGO);
  assert.match(codigo, /^WFS1:[A-Za-z0-9_-]+$/, 'solo caracteres seguros para copiar');
  const recibido = await decodificarDiseno(codigo);
  assert.equal(recibido.nombre, 'Prueba de envío');
  assert.equal(recibido.ancho, 466);
  assert.deepEqual(recibido.elementos.map((e) => e.tipo), ['texto', 'clima']);
  assert.notEqual(recibido.id, original.id, 'el diseño recibido tiene un id nuevo');
});

test('código de transferencia: rechaza textos que no son de la app o están dañados', async () => {
  await assert.rejects(decodificarDiseno('hola'), /no es de WatchFace Studio/);
  await assert.rejects(decodificarDiseno('WFS1:esto-no-es-gzip'), /incompleto o dañado/);
  const codigo = await codificarDiseno(disenoDePrueba());
  await assert.rejects(decodificarDiseno(codigo.slice(0, codigo.length - 12)), /incompleto o dañado/);
});

test('paquete para tienda: contiene diseño, vista previa, ficha, lista y LEEME', async () => {
  const presentacion = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])], { type: 'image/png' });
  const marcas = [{ id: 'apple', nombre: 'Apple Watch', instalable: 'no', modelos: [] }];
  const diseno = disenoDePrueba({ marca: 'apple', modelo: 'apple-45', marcaNombre: 'Apple Watch', modeloNombre: 'Apple Watch Series 45 mm' });
  const paquete = await paqueteParaTienda({
    diseno, presentacion, titulo: 'Esfera de prueba', descripcion: 'Una prueba', precio: 4.5, moneda: 'USD', categoria: 'Circular', marcas,
  });
  assert.equal(paquete.type, 'application/zip');
  const entradas = leerZip(new Uint8Array(await paquete.arrayBuffer()));
  assert.deepEqual(Object.keys(entradas).sort(), ['LEEME.txt', 'diseno.json', 'ficha.json', 'lista-de-verificacion.txt', 'vista-previa.png'].sort());
  const ficha = JSON.parse(new TextDecoder().decode(entradas['ficha.json']));
  assert.equal(ficha.titulo, 'Esfera de prueba');
  assert.equal(ficha.precio, 4.5);
  assert.equal(ficha.instalable, 'no');
  assert.equal(ficha.resolucion.ancho, 466);
  const leeme = new TextDecoder().decode(entradas['LEEME.txt']);
  assert.match(leeme, /no permite instalar esferas de terceros/);
  const diseñoDescargado = JSON.parse(new TextDecoder().decode(entradas['diseno.json']));
  assert.equal(diseñoDescargado.nombre, 'Prueba de envío');
});

test('paquete para diseño genérico sin marca indica que no hay formato de instalación', async () => {
  const presentacion = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });
  const paquete = await paqueteParaTienda({ diseno: disenoDePrueba(), presentacion, marcas: [] });
  const entradas = leerZip(new Uint8Array(await paquete.arrayBuffer()));
  const ficha = JSON.parse(new TextDecoder().decode(entradas['ficha.json']));
  assert.equal(ficha.instalable, 'no_aplica');
});

test('paquete con marca escrita a mano queda como formato no verificado', async () => {
  const presentacion = new Blob([new Uint8Array([1])], { type: 'image/png' });
  const diseno = disenoDePrueba({ marca: 'personalizada', marcaNombre: 'Casio', modeloNombre: 'GBD' });
  const paquete = await paqueteParaTienda({ diseno, presentacion, marcas: [] });
  const entradas = leerZip(new Uint8Array(await paquete.arrayBuffer()));
  const ficha = JSON.parse(new TextDecoder().decode(entradas['ficha.json']));
  assert.equal(ficha.instalable, 'desconocido');
  assert.equal(ficha.marca, 'Casio');
});
