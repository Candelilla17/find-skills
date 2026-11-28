// Transferencia sin servidor: el diseño viaja como texto comprimido (para copiar, pegar o enviar por
// cualquier app) o como archivo con la hoja de compartir del sistema (dispositivos cercanos).
import { exportarDisenoComoJson, nombreArchivo, validarDiseno } from './almacenamiento.js';
import { idUnico } from './elementos.js';

const PREFIJO = 'WFS1:';
/** Tamaño máximo del código de texto. Por encima, conviene enviar el archivo o el paquete. */
export const LIMITE_CODIGO = 400000;

function bytesABase64Url(bytes) {
  let binario = '';
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlABytes(texto) {
  const normal = texto.replace(/-/g, '+').replace(/_/g, '/');
  const conRelleno = normal + '='.repeat((4 - (normal.length % 4)) % 4);
  return Uint8Array.from(atob(conRelleno), (c) => c.charCodeAt(0));
}

async function transformar(bytes, transformador) {
  const flujo = new Blob([bytes]).stream().pipeThrough(transformador);
  return new Uint8Array(await new Response(flujo).arrayBuffer());
}

/** Convierte un diseño en un código de texto corto (comprimido y sin caracteres especiales). */
export async function codificarDiseno(diseno) {
  const json = exportarDisenoComoJson(diseno);
  const comprimido = await transformar(new TextEncoder().encode(json), new CompressionStream('gzip'));
  const codigo = PREFIJO + bytesABase64Url(comprimido);
  if (codigo.length > LIMITE_CODIGO) {
    throw new Error('El diseño es demasiado grande para copiarlo como código. Usa "Compartir archivo" o descarga el paquete.');
  }
  return codigo;
}

/** Reconstruye un diseño desde un código. Lanza un error legible si el código no sirve. */
export async function decodificarDiseno(codigo) {
  const texto = String(codigo ?? '').trim();
  if (!texto.startsWith(PREFIJO)) throw new Error('El código no es de WatchFace Studio.');
  let json;
  try {
    const bytes = await transformar(base64UrlABytes(texto.slice(PREFIJO.length)), new DecompressionStream('gzip'));
    json = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error('El código está incompleto o dañado. Copia de nuevo el código completo.');
  }
  return { ...validarDiseno(json), id: idUnico() };
}

/** Archivo JSON del diseño, listo para la hoja de compartir del sistema. */
export function archivoDeDiseno(diseno) {
  return new File([exportarDisenoComoJson(diseno)], `${nombreArchivo(diseno.nombre)}.json`, { type: 'application/json' });
}

/** ¿El navegador puede compartir este archivo con otras apps o dispositivos cercanos? */
export function puedeCompartirArchivo(archivo) {
  return Boolean(globalThis.navigator?.canShare && archivo && navigator.canShare({ files: [archivo] }));
}

/** Abre la hoja para compartir del sistema. Devuelve false si el usuario la cancela. */
export async function compartirArchivo(archivo, titulo) {
  try {
    await navigator.share({ files: [archivo], title: titulo, text: titulo });
    return true;
  } catch (error) {
    if (error?.name === 'AbortError') return false;
    throw error;
  }
}
