// Esfera: forma de la pantalla, fondo, composición de elementos, exportación a PNG
// y la imagen de presentación (la esfera dentro de una carcasa sobre fondo de estudio).
import { HORA_FIJA, dibujarElemento, dibujarSeleccion, esperarImagenes } from './elementos.js';

/** Hora de visualización: fija (10:10:30) o la hora real del equipo. */
export function obtenerHora(modo = 'fija', ahora = new Date()) {
  if (modo === 'en-vivo') {
    return { h: ahora.getHours(), m: ahora.getMinutes(), s: ahora.getSeconds() };
  }
  return { ...HORA_FIJA };
}

/** Traza el contorno de la pantalla: círculo, cuadrado o rectángulo redondeado. */
export function trazarForma(ctx, forma, ancho, alto) {
  ctx.beginPath();
  if (forma === 'circulo') {
    ctx.arc(ancho / 2, alto / 2, Math.min(ancho, alto) / 2, 0, Math.PI * 2);
  } else if (forma === 'rectangulo') {
    const radio = Math.min(ancho, alto) * 0.28;
    if (ctx.roundRect) ctx.roundRect(0, 0, ancho, alto, radio);
    else ctx.rect(0, 0, ancho, alto);
  } else {
    ctx.rect(0, 0, ancho, alto);
  }
  ctx.closePath();
}

function pintarFondo(ctx, fondo, ancho, alto) {
  if (fondo.tipo === 'degradado') {
    const angulo = ((fondo.angulo ?? 90) * Math.PI) / 180;
    const cx = ancho / 2;
    const cy = alto / 2;
    const radio = Math.max(ancho, alto) / 2;
    const dx = Math.cos(angulo) * radio;
    const dy = Math.sin(angulo) * radio;
    const gradiente = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    gradiente.addColorStop(0, fondo.color);
    gradiente.addColorStop(1, fondo.color2);
    ctx.fillStyle = gradiente;
  } else {
    ctx.fillStyle = fondo.color;
  }
  ctx.fillRect(0, 0, ancho, alto);
}

function dibujarGuias(ctx, ancho, alto, guias) {
  ctx.save();
  ctx.strokeStyle = '#f472b6';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  if (guias.x) {
    ctx.beginPath();
    ctx.moveTo(ancho / 2, 0);
    ctx.lineTo(ancho / 2, alto);
    ctx.stroke();
  }
  if (guias.y) {
    ctx.beginPath();
    ctx.moveTo(0, alto / 2);
    ctx.lineTo(ancho, alto / 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Dibuja el diseño completo en un contexto 2D con coordenadas del diseño.
 * opciones: { hora, recortar (true), guias, contorno, seleccion }
 */
export function renderizarDiseno(ctx, diseno, opciones = {}) {
  const { ancho, alto, forma, fondo, elementos } = diseno;
  const hora = opciones.hora ?? HORA_FIJA;

  ctx.save();
  ctx.clearRect(0, 0, ancho, alto);
  if (opciones.recortar !== false) {
    trazarForma(ctx, forma, ancho, alto);
    ctx.clip();
  }
  pintarFondo(ctx, fondo, ancho, alto);
  for (const el of elementos) dibujarElemento(ctx, el, hora);
  ctx.restore();

  if (opciones.guias) dibujarGuias(ctx, ancho, alto, opciones.guias);

  if (opciones.contorno) {
    ctx.save();
    trazarForma(ctx, forma, ancho, alto);
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.6)';
    ctx.stroke();
    ctx.restore();
  }

  if (opciones.seleccion) {
    const el = elementos.find((e) => e.id === opciones.seleccion);
    if (el) dibujarSeleccion(ctx, el, hora);
  }
}

function aBlob(lienzo, mensaje) {
  return new Promise((resolver, rechazar) => {
    lienzo.toBlob((blob) => (blob ? resolver(blob) : rechazar(new Error(mensaje))), 'image/png');
  });
}

/** Genera un PNG del diseño a la escala indicada (1 = tamaño real del reloj). */
export async function generarPng(diseno, { escala = 1, recortar = true, hora } = {}) {
  await esperarImagenes(diseno.elementos);
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(diseno.ancho * escala);
  lienzo.height = Math.round(diseno.alto * escala);
  const ctx = lienzo.getContext('2d');
  ctx.setTransform(lienzo.width / diseno.ancho, 0, 0, lienzo.height / diseno.alto, 0, 0);
  renderizarDiseno(ctx, diseno, { hora: hora ?? HORA_FIJA, recortar });
  return aBlob(lienzo, 'No se pudo generar la imagen PNG.');
}

/**
 * Imagen de presentación: la esfera dentro de una carcasa de reloj, sobre un fondo de estudio,
 * con el nombre y las medidas. Pensada para catálogo y redes.
 */
export async function generarPresentacion(diseno, { tamano = 1200, hora, subtitulo = '' } = {}) {
  await esperarImagenes(diseno.elementos);
  const lienzo = document.createElement('canvas');
  lienzo.width = tamano;
  lienzo.height = tamano;
  const ctx = lienzo.getContext('2d');

  const fondo = ctx.createRadialGradient(tamano / 2, tamano * 0.4, tamano * 0.05, tamano / 2, tamano / 2, tamano * 0.75);
  fondo.addColorStop(0, '#1d2433');
  fondo.addColorStop(1, '#05060a');
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, tamano, tamano);

  const escala = (tamano * 0.56) / Math.max(diseno.ancho, diseno.alto);
  const w = diseno.ancho * escala;
  const h = diseno.alto * escala;
  const x = (tamano - w) / 2;
  const y = tamano * 0.2;
  const margen = tamano * 0.03;

  // Carcasa: círculo, rectángulo redondeado o cuadrado según la forma de la pantalla.
  const radioCarcasa = diseno.forma === 'circulo'
    ? Math.min(w, h) / 2 + margen
    : diseno.forma === 'rectangulo'
      ? Math.min(w, h) * 0.3 + margen
      : margen * 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = tamano * 0.05;
  ctx.shadowOffsetY = tamano * 0.015;
  ctx.fillStyle = '#262c3a';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x - margen, y - margen, w + margen * 2, h + margen * 2, radioCarcasa);
  else ctx.rect(x - margen, y - margen, w + margen * 2, h + margen * 2);
  ctx.fill();
  ctx.restore();

  // La pantalla se dibuja aparte (a doble resolución) para no borrar la carcasa al limpiar.
  const pantalla = document.createElement('canvas');
  pantalla.width = Math.round(w * 2);
  pantalla.height = Math.round(h * 2);
  const pctx = pantalla.getContext('2d');
  pctx.setTransform(pantalla.width / diseno.ancho, 0, 0, pantalla.height / diseno.alto, 0, 0);
  renderizarDiseno(pctx, diseno, { hora: hora ?? HORA_FIJA, recortar: true });
  ctx.drawImage(pantalla, x, y, w, h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f5f6fa';
  ctx.font = `600 ${Math.round(tamano * 0.045)}px Arial, sans-serif`;
  ctx.fillText(diseno.nombre, tamano / 2, tamano * 0.86, tamano * 0.9);
  if (subtitulo) {
    ctx.fillStyle = '#9aa3b5';
    ctx.font = `${Math.round(tamano * 0.028)}px Arial, sans-serif`;
    ctx.fillText(subtitulo, tamano / 2, tamano * 0.92, tamano * 0.9);
  }
  ctx.fillStyle = '#7dd3fc';
  ctx.font = `bold ${Math.round(tamano * 0.02)}px Arial, sans-serif`;
  ctx.fillText('WATCHFACE STUDIO', tamano / 2, tamano * 0.965);

  return aBlob(lienzo, 'No se pudo generar la imagen de presentación.');
}
