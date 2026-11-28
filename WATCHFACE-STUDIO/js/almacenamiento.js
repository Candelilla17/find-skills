// Persistencia local (IndexedDB), validación de datos y formato JSON de los diseños.
import { normalizarElemento, normalizarFondo, idUnico } from './elementos.js';

export const FORMATO_JSON = 'watchface-studio';
const NOMBRE_BD = 'watchface-studio';
const VERSION_BD = 1;
export const ALMACEN_DISENOS = 'disenos';
export const ALMACEN_PUBLICACIONES = 'publicaciones';
const FORMAS = ['circulo', 'cuadrado', 'rectangulo'];
const FUENTE_DATA = /^data:(font\/(ttf|otf|woff2?)|application\/(octet-stream|x-font-ttf|font-sfnt|font-woff2?|vnd\.ms-opentype));base64,/;
const MAX_ELEMENTOS = 300;
const MAX_FUENTES = 10;

// ---------------------------------------------------------------------------
// IndexedDB
// ---------------------------------------------------------------------------

let bdPromesa = null;

export function abrirBaseDeDatos() {
  if (bdPromesa) return bdPromesa;
  bdPromesa = new Promise((resolver, rechazar) => {
    if (!globalThis.indexedDB) {
      rechazar(new Error('Este navegador no admite IndexedDB, necesario para guardar proyectos.'));
      return;
    }
    const peticion = indexedDB.open(NOMBRE_BD, VERSION_BD);
    peticion.onupgradeneeded = () => {
      const bd = peticion.result;
      if (!bd.objectStoreNames.contains(ALMACEN_DISENOS)) {
        bd.createObjectStore(ALMACEN_DISENOS, { keyPath: 'id' });
      }
      if (!bd.objectStoreNames.contains(ALMACEN_PUBLICACIONES)) {
        bd.createObjectStore(ALMACEN_PUBLICACIONES, { keyPath: 'id' });
      }
    };
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => {
      bdPromesa = null;
      rechazar(new Error('No se pudo abrir el almacenamiento local del navegador.'));
    };
  });
  return bdPromesa;
}

async function operar(almacen, modo, operacion) {
  const bd = await abrirBaseDeDatos();
  return new Promise((resolver, rechazar) => {
    const transaccion = bd.transaction(almacen, modo);
    const peticion = operacion(transaccion.objectStore(almacen));
    transaccion.oncomplete = () => resolver(peticion?.result);
    transaccion.onerror = () => rechazar(transaccion.error ?? new Error('Error en el almacenamiento local.'));
    transaccion.onabort = () => rechazar(transaccion.error ?? new Error('La operación de almacenamiento fue cancelada.'));
  });
}

// ---------------------------------------------------------------------------
// Validación de diseños (también para archivos JSON importados)
// ---------------------------------------------------------------------------

function fechaIso(valor) {
  return typeof valor === 'string' && !Number.isNaN(Date.parse(valor)) ? valor : new Date().toISOString();
}

function limpiarNombreFuente(nombre) {
  return nombre.replace(/[^\p{L}\p{N} -]/gu, '').trim().slice(0, 40);
}

/** Valida y normaliza un diseño. Lanza Error con un mensaje legible si la estructura no es válida. */
export function validarDiseno(datos) {
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) {
    throw new Error('El archivo no contiene un diseño válido.');
  }
  if (datos.version !== 1) throw new Error('La versión del archivo no es compatible con este estudio.');

  const ancho = Number(datos.ancho);
  const alto = Number(datos.alto);
  const medidaValida = (n) => Number.isInteger(n) && n >= 100 && n <= 1000;
  if (!medidaValida(ancho) || !medidaValida(alto)) {
    throw new Error('Las medidas del diseño deben ser enteros entre 100 y 1000 píxeles.');
  }
  if (!FORMAS.includes(datos.forma)) throw new Error('La forma de la pantalla no es válida.');
  if (!Array.isArray(datos.elementos) || datos.elementos.length > MAX_ELEMENTOS) {
    throw new Error(`La lista de elementos no es válida (máximo ${MAX_ELEMENTOS}).`);
  }

  const contexto = { ancho, alto };
  const fuentes = (Array.isArray(datos.fuentes) ? datos.fuentes : [])
    .filter((f) => f && typeof f.nombre === 'string' && FUENTE_DATA.test(f.dataURL ?? ''))
    .slice(0, MAX_FUENTES)
    .map((f) => ({ nombre: limpiarNombreFuente(f.nombre) || 'Tipografía personal', dataURL: f.dataURL }));

  return {
    version: 1,
    id: typeof datos.id === 'string' && datos.id ? datos.id.slice(0, 64) : idUnico(),
    nombre: String(datos.nombre ?? 'Sin título').trim().slice(0, 80) || 'Sin título',
    tipo: typeof datos.tipo === 'string' ? datos.tipo.slice(0, 40) : 'circular',
    marca: typeof datos.marca === 'string' ? datos.marca.slice(0, 60) : '',
    modelo: typeof datos.modelo === 'string' ? datos.modelo.slice(0, 60) : '',
    marcaNombre: typeof datos.marcaNombre === 'string' ? datos.marcaNombre.slice(0, 60) : '',
    modeloNombre: typeof datos.modeloNombre === 'string' ? datos.modeloNombre.slice(0, 60) : '',
    forma: datos.forma,
    ancho,
    alto,
    fondo: normalizarFondo(datos.fondo),
    fuentes,
    elementos: datos.elementos.map((e) => normalizarElemento(e, contexto)),
    creadoEn: fechaIso(datos.creadoEn),
    actualizadoEn: fechaIso(datos.actualizadoEn),
  };
}

// ---------------------------------------------------------------------------
// Diseños guardados
// ---------------------------------------------------------------------------

export async function guardarDiseno(diseno) {
  const copia = structuredClone(validarDiseno(diseno));
  copia.actualizadoEn = new Date().toISOString();
  await operar(ALMACEN_DISENOS, 'readwrite', (almacen) => almacen.put(copia));
  return copia.id;
}

export async function obtenerDiseno(id) {
  const diseno = await operar(ALMACEN_DISENOS, 'readonly', (almacen) => almacen.get(id));
  return diseno ?? null;
}

export async function listarDisenos() {
  const lista = await operar(ALMACEN_DISENOS, 'readonly', (almacen) => almacen.getAll());
  return (lista ?? []).sort((a, b) => String(b.actualizadoEn).localeCompare(String(a.actualizadoEn)));
}

export function eliminarDiseno(id) {
  return operar(ALMACEN_DISENOS, 'readwrite', (almacen) => almacen.delete(id));
}

export async function duplicarDiseno(id) {
  const original = await obtenerDiseno(id);
  if (!original) throw new Error('El diseño que intentas duplicar ya no existe.');
  const copia = {
    ...original,
    id: idUnico(),
    nombre: `${original.nombre} (copia)`.slice(0, 80),
    creadoEn: new Date().toISOString(),
  };
  return guardarDiseno(copia);
}

// ---------------------------------------------------------------------------
// Publicaciones de la tienda (almacenadas localmente hasta contar con backend)
// ---------------------------------------------------------------------------

export async function guardarPublicacion(publicacion) {
  const copia = structuredClone(publicacion);
  copia.actualizadoEn = new Date().toISOString();
  await operar(ALMACEN_PUBLICACIONES, 'readwrite', (almacen) => almacen.put(copia));
  return copia.id;
}

export async function listarPublicaciones() {
  const lista = await operar(ALMACEN_PUBLICACIONES, 'readonly', (almacen) => almacen.getAll());
  return (lista ?? []).sort((a, b) => String(b.actualizadoEn).localeCompare(String(a.actualizadoEn)));
}

export async function obtenerPublicacion(id) {
  const publicacion = await operar(ALMACEN_PUBLICACIONES, 'readonly', (almacen) => almacen.get(id));
  return publicacion ?? null;
}

export function eliminarPublicacion(id) {
  return operar(ALMACEN_PUBLICACIONES, 'readwrite', (almacen) => almacen.delete(id));
}

// ---------------------------------------------------------------------------
// JSON y archivos
// ---------------------------------------------------------------------------

export function exportarDisenoComoJson(diseno) {
  return JSON.stringify({ formato: FORMATO_JSON, ...diseno }, null, 2);
}

/** Convierte el texto de un archivo JSON en un diseño nuevo y válido (con id nuevo). */
export function importarDisenoDesdeTexto(texto) {
  let datos;
  try {
    datos = JSON.parse(texto);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  return { ...validarDiseno(datos), id: idUnico() };
}

export function nombreArchivo(texto) {
  const limpio = String(texto || 'esfera')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase()
    .slice(0, 60);
  return limpio || 'esfera';
}

const MENSAJE_DESCARGA = {
  rejected_extension: 'Ese tipo de archivo no está permitido para descargar.',
  too_large: 'El archivo es demasiado grande para descargarlo desde este visor.',
  rate_limited: 'Ya hay una descarga pendiente. Espera un momento y vuelve a intentarlo.',
  host_unavailable: 'Esta app no puede guardar archivos. Abre WatchFace Studio en un navegador para descargarlo.',
  not_signed: 'No se pudo firmar el archivo para descargarlo.',
};

/**
 * Entrega un archivo al usuario. Dentro del visor de artefactos usa la capacidad "downloads" (el visor
 * pide confirmación y guarda solo si la persona acepta). En un navegador normal usa un enlace de descarga.
 * Devuelve true si se guardó y false si la persona lo rechazó (no se reintenta). Lanza Error si no es posible.
 */
export async function descargarArchivo(blob, nombre) {
  if (globalThis.claude?.use) {
    const descargas = await globalThis.claude.use('downloads');
    if (!descargas) {
      throw new Error('La descarga de archivos no está disponible en este visor. Abre WatchFace Studio en tu navegador o usa el código de transferencia.');
    }
    try {
      await descargas.save({ filename: nombre, data: blob });
      return true;
    } catch (error) {
      if (error?.code === 'declined') return false;
      throw new Error(MENSAJE_DESCARGA[error?.code] ?? 'No se pudo guardar el archivo en este visor.');
    }
  }
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
