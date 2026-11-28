// Modelo de elementos del diseño: campos editables, creación, normalización,
// medidas, selección por punto y dibujo sobre el canvas.

export const FUENTES_BASE = ['Arial', 'Georgia', 'Verdana', 'Courier New'];

/** Hora usada en la vista fija de edición (10:10:30, la pose habitual en catálogos). */
export const HORA_FIJA = Object.freeze({ h: 10, m: 10, s: 30 });

export const ETIQUETAS_TIPO = Object.freeze({
  texto: 'Texto',
  hora_digital: 'Hora digital',
  fecha: 'Fecha',
  bateria: 'Batería',
  marcadores: 'Marcadores',
  manecilla: 'Manecilla',
  imagen: 'Imagen',
});

const ROMANOS = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const COLOR_HEX = /^#[0-9a-f]{6}$/i;
const SRC_IMAGEN = /^data:image\/(png|jpeg|webp);base64,/;
const CLAVES_BASE = new Set(['nombre', 'color', 'x', 'y', 'rot', 'escala', 'opacidad']);
const CLAVES_ESCALABLES = ['radio', 'tamano', 'largo', 'ancho', 'alto'];

// ---------------------------------------------------------------------------
// Definición de campos editables (usados por el panel de propiedades)
// ---------------------------------------------------------------------------

const CAMPO = {
  nombre: { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
  texto: { clave: 'texto', etiqueta: 'Contenido', tipo: 'texto' },
  fuente: { clave: 'fuente', etiqueta: 'Tipografía', tipo: 'fuente' },
  tamano: { clave: 'tamano', etiqueta: 'Tamaño (px)', tipo: 'numero', min: 2, max: 400, paso: 1 },
  color: { clave: 'color', etiqueta: 'Color', tipo: 'color' },
  x: { clave: 'x', etiqueta: 'Posición X (px)', tipo: 'numero', min: -2000, max: 2000, paso: 1 },
  y: { clave: 'y', etiqueta: 'Posición Y (px)', tipo: 'numero', min: -2000, max: 2000, paso: 1 },
  rot: { clave: 'rot', etiqueta: 'Rotación (°)', tipo: 'rango', min: -180, max: 180, paso: 1 },
  escala: { clave: 'escala', etiqueta: 'Escala', tipo: 'rango', min: 0.2, max: 3, paso: 0.05 },
  opacidad: { clave: 'opacidad', etiqueta: 'Opacidad', tipo: 'rango', min: 0, max: 1, paso: 0.05 },
};

const FORMATO_HORA = {
  clave: 'formato', etiqueta: 'Formato', tipo: 'select',
  opciones: [
    { valor: '24', etiqueta: '24 horas' },
    { valor: '12', etiqueta: '12 horas (AM/PM)' },
  ],
};

const FORMATO_FECHA = {
  clave: 'formato', etiqueta: 'Formato', tipo: 'select',
  opciones: [
    { valor: 'dia-numero', etiqueta: 'Solo el día (28)' },
    { valor: 'dia-semana', etiqueta: 'Día de la semana (sáb 28)' },
    { valor: 'fecha-completa', etiqueta: 'Fecha completa (sáb, 28 nov)' },
  ],
};

const ESTILO_MARCADORES = {
  clave: 'estilo', etiqueta: 'Estilo', tipo: 'select',
  opciones: [
    { valor: 'puntos', etiqueta: 'Puntos' },
    { valor: 'lineas', etiqueta: 'Líneas' },
    { valor: 'numeros', etiqueta: 'Números arábigos' },
    { valor: 'romanos', etiqueta: 'Números romanos' },
  ],
};

const TIPO_MANECILLA = {
  clave: 'tipoManecilla', etiqueta: 'Manecilla', tipo: 'select',
  opciones: [
    { valor: 'hora', etiqueta: 'Horas' },
    { valor: 'minuto', etiqueta: 'Minutos' },
    { valor: 'segundo', etiqueta: 'Segundos' },
  ],
};

const POSICION = [CAMPO.x, CAMPO.y];
const APARIENCIA = [CAMPO.rot, CAMPO.escala, CAMPO.opacidad];

const CAMPOS_TIPO = {
  texto: [CAMPO.nombre, CAMPO.texto, CAMPO.fuente, CAMPO.tamano, CAMPO.color, ...POSICION, ...APARIENCIA],
  hora_digital: [CAMPO.nombre, FORMATO_HORA, CAMPO.fuente, CAMPO.tamano, CAMPO.color, ...POSICION, ...APARIENCIA],
  fecha: [CAMPO.nombre, FORMATO_FECHA, CAMPO.fuente, CAMPO.tamano, CAMPO.color, ...POSICION, ...APARIENCIA],
  bateria: [
    CAMPO.nombre,
    { clave: 'nivel', etiqueta: 'Nivel mostrado (%)', tipo: 'rango', min: 0, max: 100, paso: 1 },
    { clave: 'tamano', etiqueta: 'Altura (px)', tipo: 'numero', min: 4, max: 200, paso: 1 },
    CAMPO.color, ...POSICION, ...APARIENCIA,
  ],
  marcadores: [
    CAMPO.nombre, ESTILO_MARCADORES,
    { clave: 'cantidad', etiqueta: 'Cantidad', tipo: 'numero', min: 1, max: 60, paso: 1 },
    { clave: 'radio', etiqueta: 'Radio (px)', tipo: 'numero', min: 0, max: 1000, paso: 1 },
    { clave: 'tamano', etiqueta: 'Tamaño (px)', tipo: 'numero', min: 1, max: 200, paso: 1 },
    CAMPO.fuente, CAMPO.color, ...POSICION, CAMPO.escala, CAMPO.opacidad,
  ],
  manecilla: [
    CAMPO.nombre, TIPO_MANECILLA,
    { clave: 'largo', etiqueta: 'Largo (px)', tipo: 'numero', min: 4, max: 1000, paso: 1 },
    { clave: 'ancho', etiqueta: 'Grosor (px)', tipo: 'numero', min: 1, max: 200, paso: 1 },
    CAMPO.color, ...POSICION, CAMPO.opacidad,
  ],
  imagen: [
    CAMPO.nombre,
    { clave: 'ancho', etiqueta: 'Ancho (px)', tipo: 'numero', min: 4, max: 2000, paso: 1 },
    { clave: 'alto', etiqueta: 'Alto (px)', tipo: 'numero', min: 4, max: 2000, paso: 1 },
    ...POSICION, ...APARIENCIA,
  ],
};

/** Campos del panel de propiedades para un elemento; las tipografías personalizadas se suman a las base. */
export function camposDe(elemento, fuentes = FUENTES_BASE) {
  const disponibles = [...new Set([...fuentes, elemento.fuente].filter(Boolean))];
  return CAMPOS_TIPO[elemento.tipo].map((campo) => (
    campo.tipo === 'fuente'
      ? { ...campo, tipo: 'select', opciones: disponibles.map((f) => ({ valor: f, etiqueta: f })) }
      : campo
  ));
}

// ---------------------------------------------------------------------------
// Utilidades y valores por defecto
// ---------------------------------------------------------------------------

export function idUnico() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const limitar = (valor, min, max) => Math.min(max, Math.max(min, valor));

function numero(valor, min, max, defecto) {
  const n = typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : valor;
  return typeof n === 'number' && Number.isFinite(n) ? limitar(n, min, max) : defecto;
}

function textoLimitado(valor, max) {
  return typeof valor === 'string' ? valor.trim().slice(0, max) : '';
}

export function colorValido(valor, defecto) {
  return typeof valor === 'string' && COLOR_HEX.test(valor) ? valor.toLowerCase() : defecto;
}

/** Valores iniciales de cada tipo, calculados a partir del tamaño del diseño. */
function defectos(tipo, { ancho, alto }, datos = {}) {
  const lado = Math.min(ancho, alto);
  const base = { x: ancho / 2, y: alto / 2, rot: 0, escala: 1, opacidad: 1, color: '#ffffff' };
  switch (tipo) {
    case 'texto':
      return { ...base, texto: 'Texto', fuente: 'Arial', tamano: 32 };
    case 'hora_digital':
      return { ...base, formato: '24', fuente: 'Verdana', tamano: Math.round(lado * 0.16) };
    case 'fecha':
      return { ...base, formato: 'dia-numero', fuente: 'Arial', tamano: 18, color: '#9aa3b5' };
    case 'bateria':
      return { ...base, nivel: 75, tamano: 14, color: '#34d399' };
    case 'marcadores':
      return { ...base, estilo: 'puntos', cantidad: 12, radio: Math.round(lado * 0.41), tamano: 6, fuente: 'Arial', color: '#e8eaf0' };
    case 'manecilla': {
      const tipoManecilla = ['hora', 'minuto', 'segundo'].includes(datos.tipoManecilla) ? datos.tipoManecilla : 'hora';
      const largo = { hora: 0.24, minuto: 0.34, segundo: 0.38 }[tipoManecilla] ?? 0.24;
      const grosor = { hora: 10, minuto: 7, segundo: 2 }[tipoManecilla] ?? 10;
      return {
        ...base,
        tipoManecilla,
        largo: Math.round(lado * largo),
        ancho: grosor,
        color: tipoManecilla === 'segundo' ? '#ff5a4e' : '#f5f6fa',
      };
    }
    case 'imagen':
      return { ...base, src: '', ancho: Math.round(lado * 0.4), alto: Math.round(lado * 0.4) };
    default:
      return base;
  }
}

// ---------------------------------------------------------------------------
// Creación y normalización (también valida datos importados desde JSON)
// ---------------------------------------------------------------------------

export function normalizarElemento(bruto, contexto) {
  if (!bruto || typeof bruto !== 'object') throw new Error('Uno de los elementos del archivo no es válido.');
  const { tipo } = bruto;
  const campos = CAMPOS_TIPO[tipo];
  if (!campos) throw new Error(`Tipo de elemento no admitido: "${String(tipo).slice(0, 30)}".`);

  const d = defectos(tipo, contexto, bruto);
  const el = {
    id: typeof bruto.id === 'string' && bruto.id ? bruto.id.slice(0, 64) : idUnico(),
    tipo,
    nombre: textoLimitado(bruto.nombre, 60) || ETIQUETAS_TIPO[tipo],
    visible: bruto.visible !== false,
    bloqueado: bruto.bloqueado === true,
    color: colorValido(bruto.color, d.color),
    x: numero(bruto.x, -2000, 2000, d.x),
    y: numero(bruto.y, -2000, 2000, d.y),
    rot: numero(bruto.rot, -180, 180, 0),
    escala: numero(bruto.escala, 0.2, 3, 1),
    opacidad: numero(bruto.opacidad, 0, 1, 1),
  };

  for (const campo of campos) {
    if (CLAVES_BASE.has(campo.clave)) continue;
    const { clave } = campo;
    switch (campo.tipo) {
      case 'texto':
        el[clave] = typeof bruto[clave] === 'string' ? bruto[clave].slice(0, 200) : d[clave];
        break;
      case 'fuente':
        el[clave] = textoLimitado(bruto[clave], 40) || d[clave];
        break;
      case 'select':
        el[clave] = campo.opciones.some((o) => o.valor === bruto[clave]) ? bruto[clave] : d[clave];
        break;
      default:
        el[clave] = numero(bruto[clave], campo.min, campo.max, d[clave]);
    }
  }

  if (tipo === 'imagen') {
    el.src = typeof bruto.src === 'string' && SRC_IMAGEN.test(bruto.src) ? bruto.src : '';
  }
  return el;
}

export function crearElemento(tipo, contexto, datos = {}) {
  if (!CAMPOS_TIPO[tipo]) throw new Error(`Tipo de elemento no admitido: "${tipo}".`);
  const base = {
    ...defectos(tipo, contexto, datos),
    ...datos,
    tipo,
    nombre: datos.nombre ?? ETIQUETAS_TIPO[tipo],
  };
  return normalizarElemento(base, contexto);
}

export function clonarElemento(elemento, contexto) {
  return normalizarElemento({
    ...elemento,
    id: idUnico(),
    nombre: `${elemento.nombre} copia`.slice(0, 60),
    x: elemento.x + 12,
    y: elemento.y + 12,
  }, contexto);
}

export function normalizarFondo(fondo) {
  const base = { tipo: 'color', color: '#101114', color2: '#2a2f3a', angulo: 90 };
  if (!fondo || typeof fondo !== 'object') return base;
  return {
    tipo: fondo.tipo === 'degradado' ? 'degradado' : 'color',
    color: colorValido(fondo.color, base.color),
    color2: colorValido(fondo.color2, base.color2),
    angulo: numero(fondo.angulo, 0, 360, base.angulo),
  };
}

/** Convierte una plantilla (posiciones relativas, tamaños en base 450 px) al tamaño real del diseño. */
export function elementosDePlantilla(plantilla, ancho, alto) {
  const factor = Math.min(ancho, alto) / (plantilla.tamanoBase || 450);
  return plantilla.elementos.map((original) => {
    const escalado = { ...original };
    for (const clave of CLAVES_ESCALABLES) {
      if (typeof escalado[clave] === 'number') escalado[clave] = Math.round(escalado[clave] * factor);
    }
    escalado.x = Math.round((original.x ?? 0.5) * ancho);
    escalado.y = Math.round((original.y ?? 0.5) * alto);
    escalado.id = idUnico();
    return normalizarElemento(escalado, { ancho, alto });
  });
}

export function crearDisenoNuevo({ tipo, ancho, alto, plantilla, nombre }) {
  const ahora = new Date().toISOString();
  return {
    version: 1,
    id: idUnico(),
    nombre: nombre || `Esfera ${tipo.nombre.toLowerCase()} ${ancho}×${alto}`,
    tipo: tipo.id,
    forma: tipo.forma,
    ancho,
    alto,
    fondo: normalizarFondo(plantilla?.fondo),
    fuentes: [],
    elementos: plantilla ? elementosDePlantilla(plantilla, ancho, alto) : [],
    creadoEn: ahora,
    actualizadoEn: ahora,
  };
}

// ---------------------------------------------------------------------------
// Texto y hora
// ---------------------------------------------------------------------------

export function formatearHora({ h, m }, formato) {
  const minutos = String(m).padStart(2, '0');
  if (formato === '12') {
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${minutos} ${h < 12 ? 'AM' : 'PM'}`;
  }
  return `${String(h).padStart(2, '0')}:${minutos}`;
}

export function formatearFecha(formato, fecha = new Date()) {
  const opciones = formato === 'dia-semana'
    ? { weekday: 'short', day: 'numeric' }
    : formato === 'fecha-completa'
      ? { weekday: 'short', day: 'numeric', month: 'short' }
      : { day: 'numeric' };
  return new Intl.DateTimeFormat('es', opciones).format(fecha).replace(/\./g, '');
}

function contenidoTexto(el, hora) {
  if (el.tipo === 'hora_digital') return formatearHora(hora, el.formato);
  if (el.tipo === 'fecha') return formatearFecha(el.formato);
  return el.texto ?? '';
}

function fuenteCss(nombre, tamano) {
  const familia = String(nombre || 'Arial').replace(/["\\]/g, '');
  return `${tamano}px "${familia}", Arial, sans-serif`;
}

function rectanguloRedondeado(ctx, x, y, ancho, alto, radio) {
  if (ctx.roundRect) ctx.roundRect(x, y, ancho, alto, radio);
  else ctx.rect(x, y, ancho, alto);
}

// ---------------------------------------------------------------------------
// Transformación: posición, rotación y escala
// ---------------------------------------------------------------------------

/** Ángulo (grados, sentido horario desde las 12) de una manecilla según la hora. */
export function anguloManecilla(tipo, { h, m, s }) {
  if (tipo === 'minuto') return (m + s / 60) * 6;
  if (tipo === 'segundo') return s * 6;
  return ((h % 12) + m / 60 + s / 3600) * 30;
}

export function matrizElemento(el, hora = HORA_FIJA) {
  const grados = el.tipo === 'manecilla' ? anguloManecilla(el.tipoManecilla, hora) : (el.rot ?? 0);
  return {
    x: el.x,
    y: el.y,
    angulo: (grados * Math.PI) / 180,
    escala: el.escala ?? 1,
  };
}

/** Caja local (sin transformar) que ocupa el elemento, centrada en su origen. */
export function limitesLocales(ctx, el, hora = HORA_FIJA) {
  switch (el.tipo) {
    case 'texto':
    case 'hora_digital':
    case 'fecha': {
      ctx.save();
      ctx.font = fuenteCss(el.fuente, el.tamano);
      const ancho = Math.max(ctx.measureText(contenidoTexto(el, hora)).width, 4);
      ctx.restore();
      const alto = el.tamano * 1.2;
      return { x0: -ancho / 2, y0: -alto / 2, x1: ancho / 2, y1: alto / 2 };
    }
    case 'bateria': {
      const ancho = el.tamano * 2.6;
      const alto = el.tamano;
      return { x0: -ancho / 2 - 2, y0: -alto / 2 - 2, x1: ancho / 2 + 6, y1: alto / 2 + 2 };
    }
    case 'marcadores': {
      const r = el.radio + el.tamano * 2 + 6;
      return { x0: -r, y0: -r, x1: r, y1: r };
    }
    case 'manecilla': {
      const a = el.ancho / 2 + 2;
      return { x0: -a, y0: -el.largo, x1: a, y1: el.largo * 0.18 + 2 };
    }
    case 'imagen':
      return { x0: -el.ancho / 2, y0: -el.alto / 2, x1: el.ancho / 2, y1: el.alto / 2 };
    default:
      return { x0: 0, y0: 0, x1: 0, y1: 0 };
  }
}

/** ¿El punto (coordenadas del diseño) cae sobre el elemento? Tiene en cuenta rotación y escala. */
export function puntoEnElemento(ctx, el, px, py, hora = HORA_FIJA) {
  if (!el.visible) return false;
  const m = matrizElemento(el, hora);
  const dx = px - m.x;
  const dy = py - m.y;
  const c = Math.cos(m.angulo);
  const s = Math.sin(m.angulo);
  const lx = (dx * c + dy * s) / m.escala;
  const ly = (-dx * s + dy * c) / m.escala;

  if (el.tipo === 'marcadores') {
    const distancia = Math.hypot(lx, ly);
    const margen = el.tamano * 2 + 6;
    return distancia >= el.radio - margen && distancia <= el.radio + margen;
  }

  const b = limitesLocales(ctx, el, hora);
  const tolerancia = 3;
  return lx >= b.x0 - tolerancia && lx <= b.x1 + tolerancia
    && ly >= b.y0 - tolerancia && ly <= b.y1 + tolerancia;
}

// ---------------------------------------------------------------------------
// Imágenes: caché y aviso al terminar de cargar
// ---------------------------------------------------------------------------

const cacheImagenes = new Map();
let alCargarImagen = null;

/** Registra una función que se llama cuando una imagen termina de cargarse (para redibujar). */
export function alCargarRecurso(callback) {
  alCargarImagen = callback;
}

function obtenerImagen(src) {
  if (!src) return null;
  let img = cacheImagenes.get(src);
  if (!img) {
    if (cacheImagenes.size > 40) cacheImagenes.clear();
    img = new Image();
    img.onload = () => alCargarImagen?.();
    img.src = src;
    cacheImagenes.set(src, img);
  }
  return img;
}

/** Promesa que se resuelve cuando todas las imágenes del diseño están decodificadas. */
export function esperarImagenes(elementos) {
  const pendientes = elementos
    .filter((e) => e.tipo === 'imagen' && e.src)
    .map((e) => obtenerImagen(e.src))
    .filter(Boolean);
  return Promise.all(pendientes.map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())));
}

// ---------------------------------------------------------------------------
// Dibujo
// ---------------------------------------------------------------------------

function dibujarTexto(ctx, texto, fuente, tamano) {
  ctx.font = fuenteCss(fuente, tamano);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(texto, 0, 0);
}

function dibujarBateria(ctx, el) {
  const alto = el.tamano;
  const ancho = alto * 2.6;
  const grosor = Math.max(1.5, alto * 0.12);
  const x0 = -ancho / 2;
  const y0 = -alto / 2;

  ctx.lineWidth = grosor;
  ctx.beginPath();
  rectanguloRedondeado(ctx, x0, y0, ancho, alto, alto * 0.22);
  ctx.stroke();

  ctx.fillRect(x0 + ancho + 1, -alto / 4, ancho * 0.06, alto / 2);

  const relleno = grosor + 2;
  const anchoNivel = (ancho - relleno * 2) * (Math.min(100, Math.max(0, el.nivel)) / 100);
  if (anchoNivel >= 1) {
    ctx.fillStyle = el.nivel <= 20 ? '#f87171' : el.color;
    ctx.beginPath();
    rectanguloRedondeado(ctx, x0 + relleno, y0 + relleno, anchoNivel, alto - relleno * 2, 2);
    ctx.fill();
  }
}

function dibujarMarcadores(ctx, el) {
  const n = el.cantidad;
  for (let i = 0; i < n; i++) {
    const angulo = (i / n) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angulo) * el.radio;
    const y = Math.sin(angulo) * el.radio;

    if (el.estilo === 'puntos') {
      ctx.beginPath();
      ctx.arc(x, y, el.tamano / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (el.estilo === 'lineas') {
      const largo = el.tamano * 2.5;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angulo);
      ctx.fillRect(-largo / 2, -Math.max(1, el.tamano * 0.25), largo, Math.max(1, el.tamano * 0.5));
      ctx.restore();
    } else {
      // Números: solo en las horas completas (en 12 posiciones, todas).
      if ((i * 12) % n !== 0) continue;
      const k = ((i * 12) / n) % 12;
      const etiqueta = el.estilo === 'romanos' ? ROMANOS[k] : String(k === 0 ? 12 : k);
      ctx.font = fuenteCss(el.fuente, el.tamano);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(etiqueta, x, y);
    }
  }
}

/** Manecilla apuntando hacia arriba desde su pivote; la rotación la aporta la matriz. */
function dibujarManecilla(ctx, el) {
  const a = el.ancho / 2;
  const largo = el.largo;
  const cola = largo * 0.18;
  ctx.beginPath();
  ctx.moveTo(0, -largo);
  ctx.lineTo(a, 0);
  ctx.lineTo(0, cola);
  ctx.lineTo(-a, 0);
  ctx.closePath();
  ctx.fill();
}

function dibujarImagen(ctx, el) {
  const img = obtenerImagen(el.src);
  const w = el.ancho;
  const h = el.alto;
  if (img && img.complete && img.naturalWidth) {
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
  } else {
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 2;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

/** Dibuja un elemento en coordenadas del diseño, aplicando su posición, rotación, escala y opacidad. */
export function dibujarElemento(ctx, el, hora = HORA_FIJA) {
  if (!el.visible) return;
  const m = matrizElemento(el, hora);
  ctx.save();
  ctx.globalAlpha = el.opacidad ?? 1;
  ctx.translate(m.x, m.y);
  ctx.rotate(m.angulo);
  ctx.scale(m.escala, m.escala);
  ctx.fillStyle = el.color;
  ctx.strokeStyle = el.color;

  switch (el.tipo) {
    case 'texto':
    case 'hora_digital':
    case 'fecha':
      dibujarTexto(ctx, contenidoTexto(el, hora), el.fuente, el.tamano);
      break;
    case 'bateria':
      dibujarBateria(ctx, el);
      break;
    case 'marcadores':
      dibujarMarcadores(ctx, el);
      break;
    case 'manecilla':
      dibujarManecilla(ctx, el);
      break;
    case 'imagen':
      dibujarImagen(ctx, el);
      break;
    default:
      break;
  }
  ctx.restore();
}

/** Marco discontinuo y pivote del elemento seleccionado. */
export function dibujarSeleccion(ctx, el, hora = HORA_FIJA) {
  if (!el.visible) return;
  const m = matrizElemento(el, hora);
  const b = limitesLocales(ctx, el, hora);
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(m.angulo);
  ctx.scale(m.escala, m.escala);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.5 / m.escala;
  ctx.setLineDash([5 / m.escala, 4 / m.escala]);
  ctx.strokeRect(b.x0 - 4, b.y0 - 4, b.x1 - b.x0 + 8, b.y1 - b.y0 + 8);
  ctx.setLineDash([]);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(0, 0, 3 / m.escala, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
