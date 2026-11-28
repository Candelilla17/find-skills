// Paquete para otra tienda: un ZIP con el diseño, la imagen de presentación, la ficha del listado,
// la lista de verificación y las instrucciones. El ZIP se escribe aquí (formato estándar, sin compresión)
// para no depender de librerías externas.
import { exportarDisenoComoJson } from './almacenamiento.js';
import { etiquetaInstalable } from './app.js';

const TABLA_CRC = (() => {
  const tabla = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabla[n] = c >>> 0;
  }
  return tabla;
})();

/** Suma de verificación CRC-32 (la que usa el formato ZIP). */
export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) crc = TABLA_CRC[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function fechaDos(fecha) {
  const anio = Math.max(1980, fecha.getFullYear());
  return ((anio - 1980) << 9) | ((fecha.getMonth() + 1) << 5) | fecha.getDate();
}

function concatenar(partes) {
  const total = partes.reduce((suma, p) => suma + p.length, 0);
  const salida = new Uint8Array(total);
  let pos = 0;
  for (const p of partes) {
    salida.set(p, pos);
    pos += p.length;
  }
  return salida;
}

/** Escribe un ZIP con las entradas [{ nombre, datos: Uint8Array }] y devuelve sus bytes. */
export function crearZip(entradas, fecha = new Date()) {
  const codificador = new TextEncoder();
  const fecha16 = fechaDos(fecha);
  const partes = [];
  const centrales = [];
  let offset = 0;

  for (const { nombre, datos } of entradas) {
    const nombreBytes = codificador.encode(nombre);
    const crc = crc32(datos);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true);
    local.setUint16(10, 0, true);
    local.setUint16(12, fecha16, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, datos.length, true);
    local.setUint32(22, datos.length, true);
    local.setUint16(26, nombreBytes.length, true);
    local.setUint16(28, 0, true);
    partes.push(new Uint8Array(local.buffer), nombreBytes, datos);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x0800, true);
    central.setUint16(10, 0, true);
    central.setUint16(12, 0, true);
    central.setUint16(14, fecha16, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, datos.length, true);
    central.setUint32(24, datos.length, true);
    central.setUint16(28, nombreBytes.length, true);
    central.setUint16(30, 0, true);
    central.setUint16(32, 0, true);
    central.setUint16(34, 0, true);
    central.setUint16(36, 0, true);
    central.setUint32(38, 0, true);
    central.setUint32(42, offset, true);
    centrales.push(new Uint8Array(central.buffer), nombreBytes);

    offset += 30 + nombreBytes.length + datos.length;
  }

  const tamanoCentral = centrales.reduce((suma, p) => suma + p.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true);
  fin.setUint16(4, 0, true);
  fin.setUint16(6, 0, true);
  fin.setUint16(8, entradas.length, true);
  fin.setUint16(10, entradas.length, true);
  fin.setUint32(12, tamanoCentral, true);
  fin.setUint32(16, offset, true);
  fin.setUint16(20, 0, true);

  return concatenar([...partes, ...centrales, new Uint8Array(fin.buffer)]);
}

const TEXTO_INSTALACION = {
  no: 'Esta esfera es solo de referencia: la marca no permite instalar esferas de terceros desde un archivo.',
  pendiente: 'Para instalarla hace falta convertir el diseño al formato de la marca, con su herramienta oficial o un generador específico.',
  no_aplica: 'No hay un formato de instalación definido para este diseño genérico.',
  desconocido: 'No se conoce el formato de instalación de esta marca. Confirma los requisitos de la tienda y del fabricante.',
};

function textoLeeme(ficha) {
  return [
    `PAQUETE PARA OTRA TIENDA: ${ficha.titulo}`,
    `Generado: ${ficha.generadoEn}`,
    '',
    'Contenido',
    '- diseno.json: el diseño completo. Se puede importar de nuevo en WatchFace Studio.',
    '- vista-previa.png: imagen de presentación para el listado.',
    '- ficha.json: título, descripción, precio, categoría y compatibilidad.',
    '- lista-de-verificacion.txt: pasos antes de subir la esfera a otra tienda.',
    '',
    'Importante',
    TEXTO_INSTALACION[ficha.instalable] ?? TEXTO_INSTALACION.desconocido,
    'Este paquete no es un archivo instalable en el reloj. Cada tienda exige su propio formato y sus propias reglas.',
    '',
  ].join('\n');
}

function textoVerificacion(ficha) {
  return [
    'LISTA DE VERIFICACIÓN',
    '',
    '[ ] Confirma el formato que pide la tienda y usa su herramienta oficial.',
    `[ ] Revisa las medidas: ${ficha.resolucion.ancho} x ${ficha.resolucion.alto} px (confirma la ficha técnica del modelo).`,
    '[ ] Usa vista-previa.png como imagen principal del listado.',
    `[ ] Copia el título y la descripción de ficha.json.`,
    `[ ] Define el precio (${ficha.moneda} ${ficha.precio}) y la categoría (${ficha.categoria}).`,
    '[ ] Revisa la política de la tienda sobre derechos de imagen y tipografías antes de publicar.',
    '',
  ].join('\n');
}

/**
 * Construye el paquete (Blob ZIP) para otra tienda a partir de un diseño y su imagen de presentación.
 * marcas: catálogo de marcas (data/marcas.json) para conocer el estado de instalación.
 */
export async function paqueteParaTienda({ diseno, presentacion, titulo, descripcion = '', precio = 0, moneda = 'USD', categoria = '', marcas = [], fecha = new Date() }) {
  const marca = marcas.find((m) => m.id === diseno.marca);
  const instalable = marca ? marca.instalable : (diseno.marcaNombre ? 'desconocido' : 'no_aplica');
  const ficha = {
    titulo: String(titulo || diseno.nombre).slice(0, 80),
    descripcion: String(descripcion).slice(0, 1000),
    precio: Number(precio) || 0,
    moneda,
    categoria,
    forma: diseno.forma,
    resolucion: { ancho: diseno.ancho, alto: diseno.alto },
    marca: diseno.marcaNombre || marca?.nombre || '',
    modelo: diseno.modeloNombre || '',
    instalable,
    estadoInstalable: etiquetaInstalable(instalable),
    exportacion: ['diseno.json', 'vista-previa.png', 'ficha.json'],
    generadoEn: fecha.toISOString(),
  };
  const codificador = new TextEncoder();
  const imagen = new Uint8Array(await presentacion.arrayBuffer());
  const entradas = [
    { nombre: 'diseno.json', datos: codificador.encode(exportarDisenoComoJson(diseno)) },
    { nombre: 'vista-previa.png', datos: imagen },
    { nombre: 'ficha.json', datos: codificador.encode(JSON.stringify(ficha, null, 2)) },
    { nombre: 'lista-de-verificacion.txt', datos: codificador.encode(textoVerificacion(ficha)) },
    { nombre: 'LEEME.txt', datos: codificador.encode(textoLeeme(ficha)) },
  ];
  return new Blob([crearZip(entradas, fecha)], { type: 'application/zip' });
}
