// Validación y preparación de imágenes y tipografías propias del usuario.

const TIPOS_IMAGEN = ['image/png', 'image/jpeg', 'image/webp'];
const EXTENSIONES_FUENTE = ['ttf', 'otf', 'woff', 'woff2'];
export const MAX_BYTES_IMAGEN = 8 * 1024 * 1024;
export const MAX_BYTES_FUENTE = 2 * 1024 * 1024;

async function primerosBytes(archivo, cantidad = 12) {
  return new Uint8Array(await archivo.slice(0, cantidad).arrayBuffer());
}

const ascii = (bytes, inicio, fin) => String.fromCharCode(...bytes.slice(inicio, fin));

/** Valida tipo declarado, tamaño y firma binaria (PNG, JPEG o WEBP). Lanza Error con mensaje para el usuario. */
export async function validarImagen(archivo) {
  if (!archivo) throw new Error('No se seleccionó ningún archivo.');
  if (!TIPOS_IMAGEN.includes(archivo.type)) throw new Error('Formato no admitido. Usa PNG, JPG o WEBP.');
  if (archivo.size === 0) throw new Error('El archivo está vacío.');
  if (archivo.size > MAX_BYTES_IMAGEN) throw new Error('La imagen supera el límite de 8 MB.');

  const bytes = await primerosBytes(archivo, 12);
  const esPng = bytes[0] === 0x89 && ascii(bytes, 1, 4) === 'PNG';
  const esJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const esWebp = ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP';
  if (!esPng && !esJpeg && !esWebp) throw new Error('El contenido del archivo no es una imagen válida.');
  return true;
}

function cargarImagen(archivo) {
  return new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolver(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rechazar(new Error('No se pudo decodificar la imagen.'));
    };
    img.src = url;
  });
}

/** Reduce la imagen para que su lado mayor no supere `ladoMaximo` y devuelve un data URL ligero. */
export async function optimizarImagen(archivo, ladoMaximo = 1024) {
  const img = await cargarImagen(archivo);
  const anchoOriginal = img.naturalWidth;
  const altoOriginal = img.naturalHeight;
  if (anchoOriginal < 16 || altoOriginal < 16) {
    throw new Error('La imagen es demasiado pequeña (mínimo 16 × 16 píxeles).');
  }

  const escala = Math.min(1, ladoMaximo / Math.max(anchoOriginal, altoOriginal));
  const ancho = Math.round(anchoOriginal * escala);
  const alto = Math.round(altoOriginal * escala);

  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  lienzo.getContext('2d').drawImage(img, 0, 0, ancho, alto);

  // PNG conserva la transparencia; el resto se comprime a WEBP (o PNG si el navegador no lo codifica).
  const formato = archivo.type === 'image/png' ? 'image/png' : 'image/webp';
  return { dataUrl: lienzo.toDataURL(formato, 0.92), ancho, alto };
}

/** Valida extensión, tamaño y cabecera de una tipografía. */
export async function validarFuente(archivo) {
  if (!archivo) throw new Error('No se seleccionó ningún archivo.');
  const extension = (archivo.name.split('.').pop() || '').toLowerCase();
  if (!EXTENSIONES_FUENTE.includes(extension)) {
    throw new Error('Formato de tipografía no admitido. Usa TTF, OTF, WOFF o WOFF2.');
  }
  if (archivo.size === 0) throw new Error('El archivo está vacío.');
  if (archivo.size > MAX_BYTES_FUENTE) throw new Error('La tipografía supera el límite de 2 MB.');

  const bytes = await primerosBytes(archivo, 4);
  const cabecera = ascii(bytes, 0, 4);
  const valida = (bytes[0] === 0 && bytes[1] === 1 && bytes[2] === 0 && bytes[3] === 0)
    || ['OTTO', 'true', 'wOFF', 'wOF2'].includes(cabecera);
  if (!valida) throw new Error('El archivo no contiene una tipografía válida.');
  return true;
}

export function leerComoDataUrl(archivo) {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(lector.result);
    lector.onerror = () => rechazar(new Error('No se pudo leer el archivo.'));
    lector.readAsDataURL(archivo);
  });
}

/** Nombre de familia tipográfica seguro a partir del nombre del archivo. */
export function nombreFuenteDesdeArchivo(nombreArchivo) {
  const base = nombreArchivo
    .replace(/\.[^.]+$/, '')
    .replace(/[^\p{L}\p{N} -]/gu, '')
    .trim()
    .slice(0, 40);
  return base || 'Tipografía personal';
}

/** Registra la tipografía en el documento para que el canvas pueda usarla. */
export async function registrarFuente(nombre, dataUrl) {
  const respuesta = await fetch(dataUrl);
  const buffer = await respuesta.arrayBuffer();
  const cara = new FontFace(nombre, buffer);
  await cara.load();
  document.fonts.add(cara);
  return cara;
}
