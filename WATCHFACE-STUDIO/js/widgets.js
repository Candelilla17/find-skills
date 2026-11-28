// Widgets de datos y de esfera: clima, altímetro, barómetro, gráfico, brújula, métricas, fase lunar,
// anillos de actividad, bisel y ventana de fecha. Se dibujan igual en todas las marcas.

export const WIDGET_TIPOS = new Set([
  'clima', 'altimetro', 'barometro', 'grafico', 'brujula', 'contador', 'luna', 'anillos', 'bisel', 'ventana_fecha',
]);

const DIA_MS = 86400000;
const CICLO_LUNAR_DIAS = 29.530588853;
const LUNA_NUEVA_REFERENCIA = Date.UTC(2000, 0, 6, 18, 14);
const ETIQUETA_CONDICION = {
  soleado: 'Soleado',
  parcial: 'Parcialmente nublado',
  nublado: 'Nublado',
  lluvia: 'Lluvia',
  tormenta: 'Tormenta',
  nieve: 'Nieve',
  niebla: 'Niebla',
};

/** Fase lunar de 0 (luna nueva) a 1 (siguiente luna nueva), según el ciclo sinódico medio. */
export function faseLunar(fecha = new Date()) {
  const dias = (fecha.getTime() - LUNA_NUEVA_REFERENCIA) / DIA_MS;
  return (((dias / CICLO_LUNAR_DIAS) % 1) + 1) % 1;
}

/** Números de un texto escrito a mano ("12, 40 7"). Lo que no es número se ignora. */
export function parseValores(texto) {
  return String(texto ?? '')
    .split(/[,;\s]+/)
    .filter((v) => v !== '')
    .map((v) => Number(v))
    .filter((n) => Number.isFinite(n));
}

function fuente(nombre, tamano, peso = 'normal') {
  const familia = String(nombre || 'Arial').replace(/["\\]/g, '');
  return `${peso === 'negrita' ? 'bold ' : ''}${tamano}px "${familia}", Arial, sans-serif`;
}

function rectRedondeado(ctx, x, y, ancho, alto, radio) {
  if (ctx.roundRect) ctx.roundRect(x, y, ancho, alto, radio);
  else ctx.rect(x, y, ancho, alto);
}

const limitar = (valor, min, max) => Math.min(max, Math.max(min, valor));

/** Medidas de cada widget, en píxeles locales y centradas en su origen. */
function medidas(el) {
  const t = el.tamano;
  switch (el.tipo) {
    case 'clima': return { W: t * 5, H: t * 4.6 };
    case 'altimetro':
    case 'barometro': return { W: t * 4.4, H: t * 2.9 };
    case 'contador': return { W: t * 4.6, H: t * 2.8 };
    case 'grafico': return { W: el.ancho, H: el.alto };
    case 'brujula':
    case 'anillos':
    case 'bisel': return { W: el.radio * 2, H: el.radio * 2 };
    case 'luna': return { W: t, H: t };
    case 'ventana_fecha': return { W: t * 2.2, H: t * 1.8 };
    default: return { W: t, H: t };
  }
}

export function limitesWidget(ctx, el) {
  const { W, H } = medidas(el);
  return { x0: -W / 2, y0: -H / 2, x1: W / 2, y1: H / 2 };
}

// ---------------------------------------------------------------------------
// Iconos del clima
// ---------------------------------------------------------------------------

function sol(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.moveTo(x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35);
    ctx.lineTo(x + Math.cos(a) * r * 1.85, y + Math.sin(a) * r * 1.85);
  }
  ctx.stroke();
}

function nube(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x - s * 0.25, y, s * 0.24, 0, Math.PI * 2);
  ctx.arc(x + s * 0.05, y - s * 0.16, s * 0.32, 0, Math.PI * 2);
  ctx.arc(x + s * 0.36, y + s * 0.02, s * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - s * 0.25, y, s * 0.83, s * 0.26);
}

function dibujarIconoClima(ctx, condicion, s) {
  ctx.save();
  ctx.lineWidth = Math.max(1.5, s * 0.08);
  ctx.lineCap = 'round';
  switch (condicion) {
    case 'parcial':
      sol(ctx, -s * 0.22, -s * 0.22, s * 0.3);
      nube(ctx, s * 0.12, s * 0.1, s * 0.6);
      break;
    case 'nublado':
      nube(ctx, 0, 0, s * 0.8);
      break;
    case 'lluvia':
      nube(ctx, 0, -s * 0.18, s * 0.8);
      for (const x of [-s * 0.25, 0, s * 0.25]) {
        ctx.beginPath();
        ctx.moveTo(x, s * 0.28);
        ctx.lineTo(x - s * 0.08, s * 0.5);
        ctx.stroke();
      }
      break;
    case 'tormenta':
      nube(ctx, 0, -s * 0.18, s * 0.8);
      ctx.beginPath();
      ctx.moveTo(s * 0.05, s * 0.2);
      ctx.lineTo(-s * 0.12, s * 0.45);
      ctx.lineTo(s * 0.04, s * 0.45);
      ctx.lineTo(-s * 0.08, s * 0.7);
      ctx.lineTo(s * 0.16, s * 0.38);
      ctx.lineTo(s * 0.02, s * 0.38);
      ctx.closePath();
      ctx.fill();
      break;
    case 'nieve':
      nube(ctx, 0, -s * 0.18, s * 0.8);
      for (const x of [-s * 0.25, 0, s * 0.25]) {
        ctx.beginPath();
        ctx.arc(x, s * 0.4, s * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'niebla':
      for (const y of [-s * 0.25, 0, s * 0.25]) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.4, y);
        ctx.lineTo(s * 0.4, y);
        ctx.stroke();
      }
      break;
    default:
      sol(ctx, 0, 0, s * 0.42);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Widgets
// ---------------------------------------------------------------------------

function dibujarClima(ctx, el) {
  const t = el.tamano;
  const { H } = medidas(el);
  ctx.save();
  ctx.fillStyle = el.color;
  ctx.strokeStyle = el.color;
  ctx.translate(0, -H * 0.22);
  dibujarIconoClima(ctx, el.condicion, t * 1.3);
  ctx.restore();

  const unidad = el.unidad === 'f' ? 'F' : 'C';
  const valor = unidad === 'F' ? (el.temperatura * 9) / 5 + 32 : el.temperatura;
  ctx.fillStyle = el.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fuente(el.fuente, t * 0.9, 'negrita');
  ctx.fillText(`${Math.round(valor)}°${unidad}`, 0, H * 0.14);
  ctx.globalAlpha *= 0.85;
  ctx.font = fuente(el.fuente, t * 0.4);
  ctx.fillText(ETIQUETA_CONDICION[el.condicion] ?? '', 0, H * 0.36);
  if (el.ciudad) {
    ctx.globalAlpha *= 0.6;
    ctx.font = fuente(el.fuente, t * 0.34);
    ctx.fillText(el.ciudad, 0, H * 0.47);
  }
}

function dibujarAltimetro(ctx, el) {
  const t = el.tamano;
  const { H } = medidas(el);
  const valor = el.unidad === 'ft' ? el.altitud * 3.28084 : el.altitud;
  ctx.fillStyle = el.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fuente(el.fuente, t * 0.42, 'negrita');
  ctx.globalAlpha *= 0.75;
  ctx.fillText(el.etiqueta, 0, -H * 0.3);
  ctx.globalAlpha /= 0.75;
  ctx.font = fuente(el.fuente, t * 1.05, 'negrita');
  ctx.fillText(String(Math.round(valor)), 0, H * 0.08);
  ctx.font = fuente(el.fuente, t * 0.42);
  ctx.globalAlpha *= 0.75;
  ctx.fillText(el.unidad, 0, H * 0.38);
}

function dibujarBarometro(ctx, el) {
  const t = el.tamano;
  const { W, H } = medidas(el);
  const tendencia = { subiendo: 'Subiendo', estable: 'Estable', bajando: 'Bajando' }[el.tendencia] ?? 'Estable';
  ctx.fillStyle = el.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fuente(el.fuente, t * 0.42, 'negrita');
  ctx.globalAlpha *= 0.75;
  ctx.fillText(el.etiqueta, 0, -H * 0.3);
  ctx.globalAlpha /= 0.75;
  ctx.font = fuente(el.fuente, t * 0.95, 'negrita');
  ctx.fillText(String(Math.round(el.presion)), 0, H * 0.06);
  ctx.font = fuente(el.fuente, t * 0.4);
  ctx.globalAlpha *= 0.75;
  ctx.fillText(`hPa · ${tendencia}`, 0, H * 0.3);
  ctx.globalAlpha /= 0.75;
  const relleno = limitar((el.presion - 950) / 100, 0, 1);
  ctx.fillStyle = el.colorFondo;
  rectRedondeado(ctx, -W * 0.35, H * 0.42, W * 0.7, t * 0.18, t * 0.09);
  ctx.fill();
  ctx.fillStyle = el.color;
  rectRedondeado(ctx, -W * 0.35, H * 0.42, W * 0.7 * relleno, t * 0.18, t * 0.09);
  ctx.fill();
}

function dibujarContador(ctx, el) {
  const t = el.tamano;
  const { H } = medidas(el);
  ctx.fillStyle = el.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalAlpha *= 0.8;
  ctx.font = fuente(el.fuente, t * 0.42, 'negrita');
  ctx.fillText(el.etiqueta, 0, -H * 0.32);
  ctx.globalAlpha /= 0.8;
  ctx.font = fuente(el.fuente, t * 1.0, 'negrita');
  ctx.fillText(el.valor, 0, H * 0.06);
  ctx.globalAlpha *= 0.7;
  ctx.font = fuente(el.fuente, t * 0.4);
  ctx.fillText(el.unidad, 0, H * 0.36);
}

function dibujarGrafico(ctx, el) {
  const { W, H } = medidas(el);
  const valores = parseValores(el.valores).map((v) => Math.max(0, v));
  const pad = Math.max(4, Math.min(W, H) * 0.06);
  const etiquetaAlto = el.tamano * 1.4;
  const x0 = -W / 2 + pad;
  const y0 = -H / 2 + etiquetaAlto;
  const anchoArea = W - pad * 2;
  const altoArea = H - etiquetaAlto - pad;

  ctx.fillStyle = el.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = fuente(el.fuente, el.tamano * 0.9, 'negrita');
  ctx.globalAlpha *= 0.8;
  ctx.fillText(el.etiqueta, -W / 2 + pad, -H / 2 + etiquetaAlto / 2);
  ctx.globalAlpha /= 0.8;

  ctx.fillStyle = el.colorFondo;
  ctx.fillRect(x0, y0 + altoArea, anchoArea, Math.max(1, pad * 0.25));
  if (!valores.length) return;

  const maximo = Math.max(1, ...valores);
  const paso = anchoArea / valores.length;
  if (el.estilo === 'linea') {
    ctx.strokeStyle = el.color;
    ctx.lineWidth = Math.max(2, pad * 0.5);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    valores.forEach((v, i) => {
      const x = x0 + paso * i + paso / 2;
      const y = y0 + altoArea - (v / maximo) * altoArea;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.fillStyle = el.color;
    valores.forEach((v, i) => {
      ctx.beginPath();
      ctx.arc(x0 + paso * i + paso / 2, y0 + altoArea - (v / maximo) * altoArea, Math.max(1.5, pad * 0.35), 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    ctx.fillStyle = el.color;
    valores.forEach((v, i) => {
      const alto = (v / maximo) * altoArea;
      ctx.fillRect(x0 + paso * i + paso * 0.15, y0 + altoArea - alto, paso * 0.7, alto);
    });
  }
}

function dibujarBrujula(ctx, el) {
  const R = el.radio;
  const rumbo = ((Math.round(el.rumbo) % 360) + 360) % 360;
  const t = Math.max(6, R * 0.12);
  ctx.strokeStyle = el.colorFondo;
  ctx.lineWidth = Math.max(2, R * 0.05);
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = el.color;
  ctx.fillStyle = el.color;
  for (let d = 0; d < 360; d += 10) {
    const a = ((d - rumbo) * Math.PI) / 180;
    const largo = d % 30 === 0 ? R * 0.16 : R * 0.07;
    ctx.lineWidth = d % 30 === 0 ? Math.max(2, R * 0.03) : Math.max(1, R * 0.015);
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * R, -Math.cos(a) * R);
    ctx.lineTo(Math.sin(a) * (R - largo), -Math.cos(a) * (R - largo));
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fuente(el.fuente, t * 1.2, 'negrita');
  for (const [d, letra] of [[0, 'N'], [90, 'E'], [180, 'S'], [270, 'O']]) {
    const a = ((d - rumbo) * Math.PI) / 180;
    ctx.fillText(letra, Math.sin(a) * R * 0.66, -Math.cos(a) * R * 0.66);
  }

  ctx.beginPath();
  ctx.moveTo(0, -R * 0.52);
  ctx.lineTo(-t * 0.5, -R * 0.78);
  ctx.lineTo(t * 0.5, -R * 0.78);
  ctx.closePath();
  ctx.fill();

  ctx.font = fuente(el.fuente, t * 1.1);
  ctx.fillText(`${rumbo}°`, 0, R * 0.22);
}

function dibujarLuna(ctx, el) {
  const r = el.tamano / 2;
  const fase = faseLunar();
  const ladoLuz = fase < 0.5 ? 1 : -1;
  const terminador = r * Math.cos(2 * Math.PI * fase);

  ctx.fillStyle = el.colorSombra;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = el.color;
  ctx.beginPath();
  if (ladoLuz > 0) ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
  else ctx.arc(0, 0, r, Math.PI / 2, (3 * Math.PI) / 2);
  ctx.closePath();
  ctx.fill();

  if (terminador > 0) {
    ctx.fillStyle = el.colorSombra;
    ctx.beginPath();
    ctx.ellipse(0, 0, terminador, r, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (terminador < 0) {
    ctx.fillStyle = el.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, -terminador, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function dibujarAnillos(ctx, el) {
  const valores = parseValores(el.valores);
  while (valores.length < 3) valores.push(0);
  const colores = [el.color, el.colorSegundo, el.colorTercero];
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const r = el.radio - i * el.grosor * 1.5;
    if (r <= el.grosor) break;
    ctx.lineWidth = el.grosor;
    ctx.strokeStyle = el.colorFondo;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    const v = limitar(valores[i], 0, 100);
    if (v > 0) {
      ctx.strokeStyle = colores[i];
      ctx.beginPath();
      ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + (v / 100) * Math.PI * 2);
      ctx.stroke();
    }
  }
}

function dibujarBisel(ctx, el) {
  const R = el.radio;
  const grosorFino = Math.max(1, R * 0.02);
  ctx.strokeStyle = el.color;
  ctx.fillStyle = el.color;
  for (let m = 0; m < 60; m++) {
    const a = (m / 60) * Math.PI * 2;
    const largo = m % 5 === 0 ? R * 0.12 : R * 0.05;
    ctx.lineWidth = m % 5 === 0 ? grosorFino * 2 : grosorFino;
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * R, -Math.cos(a) * R);
    ctx.lineTo(Math.sin(a) * (R - largo), -Math.cos(a) * (R - largo));
    ctx.stroke();
  }
  ctx.font = fuente(el.fuente, el.tamano, 'negrita');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const radioTexto = R - R * 0.22;
  for (let m = 5; m < 60; m += 5) {
    const a = (m / 60) * Math.PI * 2;
    ctx.fillText(String(m), Math.sin(a) * radioTexto, -Math.cos(a) * radioTexto);
  }
  ctx.fillText('0', 0, -radioTexto);
}

function dibujarVentanaFecha(ctx, el) {
  const { W, H } = medidas(el);
  ctx.fillStyle = el.colorFondo;
  ctx.beginPath();
  rectRedondeado(ctx, -W / 2, -H / 2, W, H, H * 0.18);
  ctx.fill();
  ctx.fillStyle = el.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fuente(el.fuente, el.tamano, 'negrita');
  ctx.fillText(String(new Date().getDate()), 0, 0);
}

/** Dibuja un widget en coordenadas locales (el origen es el centro del elemento). */
export function dibujarWidget(ctx, el) {
  ctx.save();
  switch (el.tipo) {
    case 'clima': dibujarClima(ctx, el); break;
    case 'altimetro': dibujarAltimetro(ctx, el); break;
    case 'barometro': dibujarBarometro(ctx, el); break;
    case 'contador': dibujarContador(ctx, el); break;
    case 'grafico': dibujarGrafico(ctx, el); break;
    case 'brujula': dibujarBrujula(ctx, el); break;
    case 'luna': dibujarLuna(ctx, el); break;
    case 'anillos': dibujarAnillos(ctx, el); break;
    case 'bisel': dibujarBisel(ctx, el); break;
    case 'ventana_fecha': dibujarVentanaFecha(ctx, el); break;
    default: break;
  }
  ctx.restore();
}
