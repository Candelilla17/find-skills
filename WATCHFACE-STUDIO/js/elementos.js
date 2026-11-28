// Modelo de elementos del diseño: campos editables, creación, normalización,
// medidas, selección por punto y dibujo sobre el canvas.

import { WIDGET_TIPOS, dibujarWidget, limitesWidget } from './widgets.js';

export const FUENTES_BASE = ['Arial', 'Georgia', 'Verdana', 'Courier New'];

/** Hora usada en la vista fija de edición (10:10:30, la pose habitual en catálogos). */
export const HORA_FIJA = Object.freeze({ h: 10, m: 10, s: 30 });

/** Zonas horarias ofrecidas para la segunda hora del reloj. */
export const ZONAS = Object.freeze([
  { id: 'Europe/Madrid', nombre: 'Madrid' },
  { id: 'America/Mexico_City', nombre: 'Ciudad de México' },
  { id: 'America/Bogota', nombre: 'Bogotá' },
  { id: 'America/New_York', nombre: 'Nueva York' },
  { id: 'Asia/Tokyo', nombre: 'Tokio' },
]);

export const ETIQUETAS_TIPO = Object.freeze({
  texto: 'Texto',
  hora_digital: 'Hora digital',
  hora_palabras: 'Hora en palabras',
  hora_binaria: 'Hora binaria',
  hora_zona: 'Segunda zona',
  fecha: 'Fecha',
  calendario: 'Calendario',
  mensajes: 'Mensaje',
  bateria: 'Batería',
  gps: 'GPS',
  arena: 'Reloj de arena',
  track: 'Track',
  marcadores: 'Marcadores',
  manecilla: 'Manecilla',
  imagen: 'Imagen',
  clima: 'Clima',
  altimetro: 'Altímetro',
  barometro: 'Barómetro',
  grafico: 'Gráfico',
  brujula: 'Brújula',
  contador: 'Métrica',
  luna: 'Fase lunar',
  anillos: 'Anillos de actividad',
  bisel: 'Bisel',
  ventana_fecha: 'Ventana de fecha',
});

const ROMANOS = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const NUMEROS_ES = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez',
  'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte',
  'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete',
  'veintiocho', 'veintinueve'];
const HORAS_ES = ['doce', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once'];
const DIAS_CORTOS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const COLOR_HEX = /^#[0-9a-f]{6}$/i;
const SRC_IMAGEN = /^data:image\/(png|jpeg|webp);base64,/;
const CLAVES_BASE = new Set(['nombre', 'color', 'x', 'y', 'rot', 'escala', 'opacidad']);
const CLAVES_ESCALABLES = ['radio', 'tamano', 'largo', 'ancho', 'alto', 'grosor'];
const TIPOS_TEXTO = new Set(['texto', 'hora_digital', 'hora_palabras', 'hora_zona', 'fecha']);

// ---------------------------------------------------------------------------
// Definición de campos editables (panel de propiedades y barra contextual)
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
    { valor: 'dia-semana', etiqueta: 'Día y semana corta (sáb 28)' },
    { valor: 'fecha-completa', etiqueta: 'Fecha completa (sáb, 28 nov)' },
    { valor: 'dia-mes', etiqueta: 'Día y mes (28 nov)' },
    { valor: 'numerico', etiqueta: 'Numérica (28/11)' },
    { valor: 'semana-larga', etiqueta: 'Día de la semana (sábado)' },
    { valor: 'mes-anio', etiqueta: 'Mes y año (noviembre 2026)' },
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

const PESO = {
  clave: 'peso', etiqueta: 'Grosor de letra', tipo: 'select',
  opciones: [
    { valor: 'normal', etiqueta: 'Normal' },
    { valor: 'negrita', etiqueta: 'Negrita' },
  ],
};

const SOMBRA = {
  clave: 'sombra', etiqueta: 'Sombra', tipo: 'select',
  opciones: [
    { valor: 'no', etiqueta: 'Sin sombra' },
    { valor: 'si', etiqueta: 'Con sombra' },
  ],
};

const ZONA = {
  clave: 'zona', etiqueta: 'Zona horaria', tipo: 'select',
  opciones: ZONAS.map((z) => ({ valor: z.id, etiqueta: z.nombre })),
};

const AJUSTE = {
  clave: 'ajuste', etiqueta: 'Ajuste', tipo: 'select',
  opciones: [
    { valor: 'contener', etiqueta: 'Contener (ver completa)' },
    { valor: 'cubrir', etiqueta: 'Cubrir (llenar el marco)' },
    { valor: 'estirar', etiqueta: 'Estirar' },
  ],
};

const RECORTE = {
  clave: 'recorte', etiqueta: 'Recorte', tipo: 'select',
  opciones: [
    { valor: 'ninguno', etiqueta: 'Rectángulo' },
    { valor: 'redondeado', etiqueta: 'Esquinas redondeadas' },
    { valor: 'circulo', etiqueta: 'Círculo' },
  ],
};

const LLENADO_ARENA = {
  clave: 'automatico', etiqueta: 'Llenado', tipo: 'select',
  opciones: [
    { valor: 'tiempo', etiqueta: 'Según los segundos (animado)' },
    { valor: 'manual', etiqueta: 'Manual' },
  ],
};

const CONDICIONES = [
  { valor: 'soleado', etiqueta: 'Soleado' },
  { valor: 'parcial', etiqueta: 'Parcialmente nublado' },
  { valor: 'nublado', etiqueta: 'Nublado' },
  { valor: 'lluvia', etiqueta: 'Lluvia' },
  { valor: 'tormenta', etiqueta: 'Tormenta' },
  { valor: 'nieve', etiqueta: 'Nieve' },
  { valor: 'niebla', etiqueta: 'Niebla' },
];
const UNIDAD_TEMP = [{ valor: 'c', etiqueta: 'Celsius (°C)' }, { valor: 'f', etiqueta: 'Fahrenheit (°F)' }];
const UNIDAD_ALTURA = [{ valor: 'm', etiqueta: 'Metros' }, { valor: 'ft', etiqueta: 'Pies' }];
const TENDENCIA = [
  { valor: 'subiendo', etiqueta: 'Subiendo' },
  { valor: 'estable', etiqueta: 'Estable' },
  { valor: 'bajando', etiqueta: 'Bajando' },
];
const ESTILO_GRAFICO = [{ valor: 'barras', etiqueta: 'Barras' }, { valor: 'linea', etiqueta: 'Línea' }];

const POSICION = [CAMPO.x, CAMPO.y];
const APARIENCIA = [CAMPO.rot, CAMPO.escala, CAMPO.opacidad];

const CAMPOS_TIPO = {
  texto: [CAMPO.nombre, CAMPO.texto, CAMPO.fuente, CAMPO.tamano, PESO, SOMBRA, CAMPO.color, ...POSICION, ...APARIENCIA],
  hora_digital: [CAMPO.nombre, FORMATO_HORA, CAMPO.fuente, CAMPO.tamano, PESO, SOMBRA, CAMPO.color, ...POSICION, ...APARIENCIA],
  hora_palabras: [CAMPO.nombre, CAMPO.fuente, CAMPO.tamano, PESO, SOMBRA, CAMPO.color, ...POSICION, ...APARIENCIA],
  hora_binaria: [
    CAMPO.nombre,
    { clave: 'tamano', etiqueta: 'Tamaño del punto (px)', tipo: 'numero', min: 2, max: 100, paso: 1 },
    CAMPO.color,
    { clave: 'colorApagado', etiqueta: 'Color apagado', tipo: 'color' },
    ...POSICION, ...APARIENCIA,
  ],
  hora_zona: [CAMPO.nombre, ZONA, FORMATO_HORA, CAMPO.fuente, CAMPO.tamano, CAMPO.color, ...POSICION, ...APARIENCIA],
  fecha: [CAMPO.nombre, FORMATO_FECHA, CAMPO.fuente, CAMPO.tamano, PESO, SOMBRA, CAMPO.color, ...POSICION, ...APARIENCIA],
  calendario: [
    CAMPO.nombre, CAMPO.fuente, CAMPO.tamano, CAMPO.color,
    { clave: 'colorHoy', etiqueta: 'Color del día actual', tipo: 'color' },
    ...POSICION, ...APARIENCIA,
  ],
  mensajes: [
    CAMPO.nombre,
    { clave: 'remitente', etiqueta: 'Remitente', tipo: 'texto' },
    { clave: 'texto', etiqueta: 'Mensaje', tipo: 'texto' },
    CAMPO.fuente, CAMPO.tamano,
    { clave: 'badge', etiqueta: 'Mensajes nuevos (contador)', tipo: 'rango', min: 0, max: 99, paso: 1 },
    CAMPO.color,
    { clave: 'colorFondo', etiqueta: 'Color de la burbuja', tipo: 'color' },
    ...POSICION, ...APARIENCIA,
  ],
  bateria: [
    CAMPO.nombre,
    { clave: 'nivel', etiqueta: 'Nivel mostrado (%)', tipo: 'rango', min: 0, max: 100, paso: 1 },
    { clave: 'tamano', etiqueta: 'Altura (px)', tipo: 'numero', min: 4, max: 200, paso: 1 },
    CAMPO.color, ...POSICION, ...APARIENCIA,
  ],
  gps: [
    CAMPO.nombre,
    { clave: 'texto', etiqueta: 'Coordenadas', tipo: 'texto' },
    { clave: 'senal', etiqueta: 'Señal (barras)', tipo: 'rango', min: 0, max: 4, paso: 1 },
    { clave: 'tamano', etiqueta: 'Tamaño (px)', tipo: 'numero', min: 4, max: 200, paso: 1 },
    CAMPO.color, ...POSICION, ...APARIENCIA,
  ],
  arena: [
    CAMPO.nombre, LLENADO_ARENA,
    { clave: 'llenado', etiqueta: 'Llenado manual (%)', tipo: 'rango', min: 0, max: 100, paso: 1 },
    { clave: 'tamano', etiqueta: 'Altura (px)', tipo: 'numero', min: 8, max: 400, paso: 1 },
    { clave: 'color', etiqueta: 'Color del marco', tipo: 'color' },
    { clave: 'colorArena', etiqueta: 'Color de la arena', tipo: 'color' },
    ...POSICION, ...APARIENCIA,
  ],
  track: [
    CAMPO.nombre,
    { clave: 'valor', etiqueta: 'Progreso (%)', tipo: 'rango', min: 0, max: 100, paso: 1 },
    { clave: 'radio', etiqueta: 'Radio (px)', tipo: 'numero', min: 10, max: 1000, paso: 1 },
    { clave: 'grosor', etiqueta: 'Grosor (px)', tipo: 'numero', min: 1, max: 200, paso: 1 },
    { clave: 'color', etiqueta: 'Color del progreso', tipo: 'color' },
    { clave: 'colorFondo', etiqueta: 'Color de la pista', tipo: 'color' },
    { clave: 'texto', etiqueta: 'Etiqueta', tipo: 'texto' },
    { clave: 'tamano', etiqueta: 'Tamaño de la etiqueta (px)', tipo: 'numero', min: 2, max: 200, paso: 1 },
    CAMPO.fuente,
    ...POSICION, CAMPO.opacidad,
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
    AJUSTE, RECORTE,
    { clave: 'zoom', etiqueta: 'Zoom de la imagen', tipo: 'rango', min: 0.5, max: 3, paso: 0.05 },
    { clave: 'despX', etiqueta: 'Desplazamiento X (px)', tipo: 'numero', min: -2000, max: 2000, paso: 1 },
    { clave: 'despY', etiqueta: 'Desplazamiento Y (px)', tipo: 'numero', min: -2000, max: 2000, paso: 1 },
    { clave: 'brillo', etiqueta: 'Brillo (%)', tipo: 'rango', min: 0, max: 200, paso: 1 },
    { clave: 'contraste', etiqueta: 'Contraste (%)', tipo: 'rango', min: 0, max: 200, paso: 1 },
    { clave: 'saturacion', etiqueta: 'Saturación (%)', tipo: 'rango', min: 0, max: 200, paso: 1 },
    { clave: 'desenfoque', etiqueta: 'Desenfoque (px)', tipo: 'rango', min: 0, max: 20, paso: 1 },
    ...POSICION, ...APARIENCIA,
  ],
  clima: [
    CAMPO.nombre,
    { clave: 'condicion', etiqueta: 'Condición', tipo: 'select', opciones: CONDICIONES },
    { clave: 'temperatura', etiqueta: 'Temperatura', tipo: 'numero', min: -60, max: 60, paso: 1 },
    { clave: 'unidad', etiqueta: 'Unidad', tipo: 'select', opciones: UNIDAD_TEMP },
    { clave: 'ciudad', etiqueta: 'Ciudad', tipo: 'texto' },
    CAMPO.fuente, CAMPO.tamano, CAMPO.color, ...POSICION, ...APARIENCIA,
  ],
  altimetro: [
    CAMPO.nombre,
    { clave: 'altitud', etiqueta: 'Altitud', tipo: 'numero', min: -500, max: 9000, paso: 1 },
    { clave: 'unidad', etiqueta: 'Unidad', tipo: 'select', opciones: UNIDAD_ALTURA },
    { clave: 'etiqueta', etiqueta: 'Etiqueta', tipo: 'texto' },
    CAMPO.fuente, CAMPO.tamano, CAMPO.color, ...POSICION, ...APARIENCIA,
  ],
  barometro: [
    CAMPO.nombre,
    { clave: 'presion', etiqueta: 'Presión (hPa)', tipo: 'numero', min: 870, max: 1085, paso: 1 },
    { clave: 'tendencia', etiqueta: 'Tendencia', tipo: 'select', opciones: TENDENCIA },
    { clave: 'etiqueta', etiqueta: 'Etiqueta', tipo: 'texto' },
    CAMPO.fuente, CAMPO.tamano, CAMPO.color,
    { clave: 'colorFondo', etiqueta: 'Color de la barra', tipo: 'color' },
    ...POSICION, ...APARIENCIA,
  ],
  grafico: [
    CAMPO.nombre,
    { clave: 'valores', etiqueta: 'Valores (separados por coma)', tipo: 'texto' },
    { clave: 'estilo', etiqueta: 'Estilo', tipo: 'select', opciones: ESTILO_GRAFICO },
    { clave: 'etiqueta', etiqueta: 'Título', tipo: 'texto' },
    CAMPO.fuente,
    { clave: 'tamano', etiqueta: 'Tamaño del título (px)', tipo: 'numero', min: 4, max: 100, paso: 1 },
    { clave: 'color', etiqueta: 'Color de los datos', tipo: 'color' },
    { clave: 'colorFondo', etiqueta: 'Color de la base', tipo: 'color' },
    { clave: 'ancho', etiqueta: 'Ancho (px)', tipo: 'numero', min: 40, max: 440, paso: 1 },
    { clave: 'alto', etiqueta: 'Alto (px)', tipo: 'numero', min: 30, max: 300, paso: 1 },
    ...POSICION, CAMPO.opacidad,
  ],
  brujula: [
    CAMPO.nombre,
    { clave: 'rumbo', etiqueta: 'Rumbo (°)', tipo: 'numero', min: 0, max: 359, paso: 1 },
    { clave: 'radio', etiqueta: 'Radio (px)', tipo: 'numero', min: 20, max: 600, paso: 1 },
    CAMPO.fuente, CAMPO.color,
    { clave: 'colorFondo', etiqueta: 'Color de la escala', tipo: 'color' },
    ...POSICION, CAMPO.opacidad,
  ],
  contador: [
    CAMPO.nombre,
    { clave: 'etiqueta', etiqueta: 'Etiqueta', tipo: 'texto' },
    { clave: 'valor', etiqueta: 'Valor', tipo: 'texto' },
    { clave: 'unidad', etiqueta: 'Unidad', tipo: 'texto' },
    CAMPO.fuente, CAMPO.tamano, CAMPO.color, ...POSICION, ...APARIENCIA,
  ],
  luna: [
    CAMPO.nombre,
    { clave: 'tamano', etiqueta: 'Diámetro (px)', tipo: 'numero', min: 10, max: 400, paso: 1 },
    CAMPO.color,
    { clave: 'colorSombra', etiqueta: 'Color de la sombra', tipo: 'color' },
    ...POSICION, ...APARIENCIA,
  ],
  anillos: [
    CAMPO.nombre,
    { clave: 'valores', etiqueta: 'Progreso de cada anillo (%)', tipo: 'texto' },
    { clave: 'radio', etiqueta: 'Radio (px)', tipo: 'numero', min: 20, max: 600, paso: 1 },
    { clave: 'grosor', etiqueta: 'Grosor (px)', tipo: 'numero', min: 2, max: 120, paso: 1 },
    { clave: 'color', etiqueta: 'Color del anillo 1', tipo: 'color' },
    { clave: 'colorSegundo', etiqueta: 'Color del anillo 2', tipo: 'color' },
    { clave: 'colorTercero', etiqueta: 'Color del anillo 3', tipo: 'color' },
    { clave: 'colorFondo', etiqueta: 'Color de la pista', tipo: 'color' },
    ...POSICION, CAMPO.opacidad,
  ],
  bisel: [
    CAMPO.nombre,
    { clave: 'radio', etiqueta: 'Radio (px)', tipo: 'numero', min: 40, max: 600, paso: 1 },
    { clave: 'tamano', etiqueta: 'Tamaño de los números (px)', tipo: 'numero', min: 4, max: 100, paso: 1 },
    CAMPO.fuente, CAMPO.color, ...POSICION, CAMPO.opacidad,
  ],
  ventana_fecha: [
    CAMPO.nombre, CAMPO.fuente, CAMPO.tamano, CAMPO.color,
    { clave: 'colorFondo', etiqueta: 'Color de la ventana', tipo: 'color' },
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
      return { ...base, texto: 'Texto', fuente: 'Arial', tamano: 32, peso: 'normal', sombra: 'no' };
    case 'hora_digital':
      return { ...base, formato: '24', fuente: 'Verdana', tamano: Math.round(lado * 0.16), peso: 'normal', sombra: 'no' };
    case 'hora_palabras':
      return { ...base, y: Math.round(alto * 0.36), fuente: 'Georgia', tamano: Math.round(lado * 0.055), peso: 'normal', sombra: 'no' };
    case 'hora_binaria':
      return { ...base, tamano: Math.max(2, Math.round(lado * 0.03)), color: '#7dd3fc', colorApagado: '#2a3143' };
    case 'hora_zona':
      return { ...base, y: Math.round(alto * 0.6), zona: 'Europe/Madrid', formato: '24', fuente: 'Arial', tamano: Math.round(lado * 0.06), color: '#9aa3b5' };
    case 'fecha':
      return { ...base, formato: 'dia-numero', fuente: 'Arial', tamano: 18, color: '#9aa3b5', peso: 'normal', sombra: 'no' };
    case 'calendario':
      return { ...base, y: Math.round(alto * 0.62), fuente: 'Arial', tamano: Math.max(6, Math.round(lado * 0.03)), color: '#e5e7eb', colorHoy: '#38bdf8' };
    case 'mensajes':
      return {
        ...base, y: Math.round(alto * 0.84), remitente: 'Ana', texto: 'Hola, ¿nos vemos a las 18:00?', fuente: 'Arial',
        tamano: Math.max(6, Math.round(lado * 0.04)), badge: 2, color: '#f5f6fa', colorFondo: '#1f2937',
      };
    case 'bateria':
      return { ...base, nivel: 75, tamano: 14, color: '#34d399' };
    case 'gps':
      return { ...base, y: Math.round(alto * 0.3), texto: '41.39° N · 2.17° E', senal: 3, tamano: Math.max(4, Math.round(lado * 0.05)), color: '#7dd3fc' };
    case 'arena':
      return {
        ...base, y: Math.round(alto * 0.86), automatico: 'tiempo', llenado: 50, tamano: Math.round(lado * 0.18),
        color: '#e5e7eb', colorArena: '#f59e0b',
      };
    case 'track':
      return {
        ...base, valor: 65, radio: Math.round(lado * 0.42), grosor: Math.max(2, Math.round(lado * 0.05)),
        color: '#34d399', colorFondo: '#2a3143', texto: '', tamano: Math.max(4, Math.round(lado * 0.07)), fuente: 'Arial',
      };
    case 'marcadores':
      return { ...base, estilo: 'puntos', cantidad: 12, radio: Math.round(lado * 0.41), tamano: 6, fuente: 'Arial', color: '#e8eaf0' };
    case 'manecilla': {
      const tipoManecilla = ['hora', 'minuto', 'segundo'].includes(datos.tipoManecilla) ? datos.tipoManecilla : 'hora';
      const largo = { hora: 0.24, minuto: 0.34, segundo: 0.38 }[tipoManecilla];
      const grosor = { hora: 10, minuto: 7, segundo: 2 }[tipoManecilla];
      return {
        ...base,
        tipoManecilla,
        largo: Math.round(lado * largo),
        ancho: grosor,
        color: tipoManecilla === 'segundo' ? '#ff5a4e' : '#f5f6fa',
      };
    }
    case 'imagen':
      return {
        ...base, src: '', ancho: Math.round(lado * 0.4), alto: Math.round(lado * 0.4),
        ajuste: 'contener', recorte: 'ninguno', zoom: 1, despX: 0, despY: 0,
        brillo: 100, contraste: 100, saturacion: 100, desenfoque: 0,
      };
    case 'clima':
      return { ...base, y: Math.round(alto * 0.3), condicion: 'soleado', temperatura: 21, unidad: 'c', ciudad: 'Madrid', fuente: 'Arial', tamano: Math.max(6, Math.round(lado * 0.06)), color: '#ffffff' };
    case 'altimetro':
      return { ...base, x: Math.round(ancho * 0.3), y: Math.round(alto * 0.72), altitud: 120, unidad: 'm', etiqueta: 'ALTITUD', fuente: 'Arial', tamano: Math.max(6, Math.round(lado * 0.07)), color: '#f5f6fa' };
    case 'barometro':
      return { ...base, x: Math.round(ancho * 0.7), y: Math.round(alto * 0.72), presion: 1013, tendencia: 'estable', etiqueta: 'PRESIÓN', fuente: 'Arial', tamano: Math.max(6, Math.round(lado * 0.07)), color: '#f5f6fa', colorFondo: '#2a3143' };
    case 'grafico':
      return { ...base, y: Math.round(alto * 0.8), valores: '4200,6100,5300,7800,6900,8400,7100', estilo: 'barras', etiqueta: 'PASOS 7 DÍAS', fuente: 'Arial', tamano: Math.max(4, Math.round(lado * 0.03)), color: '#34d399', colorFondo: '#2a3143', ancho: Math.round(lado * 0.36), alto: Math.round(lado * 0.18) };
    case 'brujula':
      return { ...base, rumbo: 337, radio: Math.round(lado * 0.42), fuente: 'Arial', color: '#ffffff', colorFondo: '#3b4252' };
    case 'contador':
      return { ...base, y: Math.round(alto * 0.72), etiqueta: 'PASOS', valor: '6955', unidad: '/10000', fuente: 'Arial', tamano: Math.max(6, Math.round(lado * 0.035)), color: '#ffffff' };
    case 'luna':
      return { ...base, y: Math.round(alto * 0.25), tamano: Math.round(lado * 0.22), color: '#f5f5f0', colorSombra: '#1d2230' };
    case 'anillos':
      return { ...base, valores: '72,55,40', radio: Math.round(lado * 0.42), grosor: Math.max(2, Math.round(lado * 0.03)), color: '#f43f5e', colorSegundo: '#34d399', colorTercero: '#38bdf8', colorFondo: '#2a3143' };
    case 'bisel':
      return { ...base, radio: Math.round(lado * 0.45), tamano: Math.max(4, Math.round(lado * 0.03)), fuente: 'Arial', color: '#f5f6fa' };
    case 'ventana_fecha':
      return { ...base, x: Math.round(ancho * 0.8), tamano: Math.max(6, Math.round(lado * 0.08)), fuente: 'Arial', color: '#f5f6fa', colorFondo: '#1f2937' };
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
      case 'color':
        el[clave] = colorValido(bruto[clave], d[clave]);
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
    marca: '',
    modelo: '',
    marcaNombre: '',
    modeloNombre: '',
    fondo: normalizarFondo(plantilla?.fondo),
    fuentes: [],
    elementos: plantilla ? elementosDePlantilla(plantilla, ancho, alto) : [],
    creadoEn: ahora,
    actualizadoEn: ahora,
  };
}

// ---------------------------------------------------------------------------
// Horas: formatos, palabras, zonas horarias
// ---------------------------------------------------------------------------

export function formatearHora({ h, m }, formato) {
  const minutos = String(m).padStart(2, '0');
  if (formato === '12') {
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${minutos} ${h < 12 ? 'AM' : 'PM'}`;
  }
  return `${String(h).padStart(2, '0')}:${minutos}`;
}

/** La hora escrita con palabras en español: "Son las diez y diez", "Es la una en punto". */
export function horaEnPalabras({ h, m }) {
  let hora = h;
  let sufijo;
  if (m === 0) sufijo = ' en punto';
  else if (m === 15) sufijo = ' y cuarto';
  else if (m === 30) sufijo = ' y media';
  else if (m === 45) { sufijo = ' menos cuarto'; hora = (h + 1) % 24; }
  else if (m < 30) sufijo = ` y ${NUMEROS_ES[m]}`;
  else { sufijo = ` menos ${NUMEROS_ES[60 - m]}`; hora = (h + 1) % 24; }

  const numeroHora = hora % 12;
  const prefijo = numeroHora === 1 ? 'Es la una' : `Son las ${HORAS_ES[numeroHora]}`;
  return `${prefijo}${sufijo}`;
}

/** Hora actual de una zona horaria (IANA), sin depender de la zona del equipo. */
export function horaDeZona(zona, ahora = new Date()) {
  const partes = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zona,
  }).formatToParts(ahora);
  const valor = (tipo) => Number(partes.find((p) => p.type === tipo)?.value);
  return { h: valor('hour'), m: valor('minute') };
}

export function formatearZona(zona, formato = '24', ahora = new Date()) {
  try {
    return formatearHora(horaDeZona(zona, ahora), formato);
  } catch {
    return '--:--';
  }
}

export function formatearFecha(formato, fecha = new Date()) {
  if (formato === 'numerico') {
    return `${String(fecha.getDate()).padStart(2, '0')}/${String(fecha.getMonth() + 1).padStart(2, '0')}`;
  }
  const opciones = {
    'dia-numero': { day: 'numeric' },
    'dia-semana': { weekday: 'short', day: 'numeric' },
    'fecha-completa': { weekday: 'short', day: 'numeric', month: 'short' },
    'dia-mes': { day: 'numeric', month: 'short' },
    'semana-larga': { weekday: 'long' },
    'mes-anio': { month: 'long', year: 'numeric' },
  }[formato] ?? { day: 'numeric' };
  return new Intl.DateTimeFormat('es', opciones).format(fecha).replace(/\./g, '');
}

/** Datos del mes actual para el calendario: título, columna del día 1 (lunes = 0), días y día de hoy. */
export function datosCalendario(ahora = new Date()) {
  const anio = ahora.getFullYear();
  const mes = ahora.getMonth();
  const titulo = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' }).format(ahora);
  return {
    titulo: titulo.charAt(0).toUpperCase() + titulo.slice(1),
    primero: (new Date(anio, mes, 1).getDay() + 6) % 7,
    dias: new Date(anio, mes + 1, 0).getDate(),
    hoy: ahora.getDate(),
  };
}

function contenidoTexto(el, hora) {
  switch (el.tipo) {
    case 'hora_digital': return formatearHora(hora, el.formato);
    case 'hora_palabras': return horaEnPalabras(hora);
    case 'hora_zona': return formatearZona(el.zona, el.formato);
    case 'fecha': return formatearFecha(el.formato);
    default: return el.texto ?? '';
  }
}

function fuenteCss(nombre, tamano, peso = 'normal') {
  const familia = String(nombre || 'Arial').replace(/["\\]/g, '');
  return `${peso === 'negrita' ? 'bold ' : ''}${tamano}px "${familia}", Arial, sans-serif`;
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

/** Fracción de arena en la mitad inferior: según los segundos o según el llenado manual. */
export function fraccionArena(el, hora = HORA_FIJA) {
  if (el.automatico === 'manual') return limitar(el.llenado / 100, 0, 1);
  return limitar(hora.s / 60, 0, 1);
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

/** Geometría del indicador GPS (icono, nombre, barras y coordenadas), en píxeles locales. */
function geometriaGps(ctx, el) {
  const t = el.tamano;
  ctx.save();
  ctx.font = `bold ${t * 0.85}px Arial, sans-serif`;
  const anchoGps = ctx.measureText('GPS').width;
  ctx.font = fuenteCss('Arial', t * 0.8);
  const anchoCoordenadas = el.texto ? ctx.measureText(el.texto).width : 0;
  ctx.restore();

  const pin = t * 0.6;
  const hueco = t * 0.25;
  const separacion = t * 0.5;
  const barras = t * 1.24;
  const anchoLinea1 = pin + hueco + anchoGps + separacion + barras;
  return {
    t, pin, hueco, separacion, barras, anchoLinea1,
    W: Math.max(anchoLinea1, anchoCoordenadas) + t * 0.6,
    H: t * 2.6,
  };
}

/** Medidas del calendario: celdas de 1.6 × el tamaño de letra, 8 filas (título, días de la semana y 6 semanas). */
function medidasCalendario(el) {
  const celda = el.tamano * 1.6;
  return { celda, W: celda * 7, H: celda * 8 };
}

function medidasBinaria(el) {
  const r = el.tamano * 0.42;
  const cs = el.tamano * 2.4;
  const rs = el.tamano * 1.9;
  return { r, cs, rs };
}

function medirTexto(ctx, texto, fuente, tamano, peso = 'normal') {
  ctx.save();
  ctx.font = fuenteCss(fuente, tamano, peso);
  const ancho = ctx.measureText(texto).width;
  ctx.restore();
  return ancho;
}

/** Parte un texto en líneas que no superen `maxAncho`; el ctx debe tener la fuente ya fijada. */
function dividirEnLineas(ctx, texto, maxAncho) {
  const palabras = String(texto ?? '').split(/\s+/).filter(Boolean);
  const lineas = [];
  let actual = '';
  for (const palabra of palabras) {
    const candidata = actual ? `${actual} ${palabra}` : palabra;
    if (!actual || ctx.measureText(candidata).width <= maxAncho) {
      actual = candidata;
    } else {
      lineas.push(actual);
      actual = palabra;
    }
  }
  if (actual || !lineas.length) lineas.push(actual);
  return lineas;
}

/** Burbuja de mensaje: remitente, texto en hasta tres líneas y contador opcional. */
function geometriaMensaje(ctx, el) {
  const t = el.tamano;
  const pad = t * 0.7;
  const maxTexto = t * 13;
  ctx.save();
  ctx.font = fuenteCss(el.fuente, t);
  const lineas = dividirEnLineas(ctx, el.texto, maxTexto).slice(0, 3);
  const anchoTexto = Math.max(0, ...lineas.map((linea) => ctx.measureText(linea).width));
  ctx.font = fuenteCss(el.fuente, t * 0.8, 'negrita');
  const anchoRemitente = ctx.measureText(el.remitente || '').width;
  ctx.restore();
  return {
    t,
    pad,
    lineas,
    ancho: Math.max(anchoTexto, anchoRemitente, t * 4) + pad * 2,
    alto: pad * 2 + (1 + lineas.length) * t * 1.3,
  };
}

/** Caja local (sin transformar) que ocupa el elemento, centrada en su origen. */
export function limitesLocales(ctx, el, hora = HORA_FIJA) {
  if (TIPOS_TEXTO.has(el.tipo)) {
    const ancho = Math.max(medirTexto(ctx, contenidoTexto(el, hora), el.fuente, el.tamano, el.peso), 4);
    const alto = el.tamano * 1.2;
    return { x0: -ancho / 2, y0: -alto / 2, x1: ancho / 2, y1: alto / 2 };
  }
  if (WIDGET_TIPOS.has(el.tipo)) return limitesWidget(ctx, el, hora);
  switch (el.tipo) {
    case 'bateria': {
      const ancho = el.tamano * 2.6;
      const alto = el.tamano;
      return { x0: -ancho / 2 - 2, y0: -alto / 2 - 2, x1: ancho / 2 + 6, y1: alto / 2 + 2 };
    }
    case 'gps': {
      const g = geometriaGps(ctx, el);
      return { x0: -g.W / 2, y0: -g.H / 2, x1: g.W / 2, y1: g.H / 2 };
    }
    case 'hora_binaria': {
      const { r, cs, rs } = medidasBinaria(el);
      return { x0: -cs - r, y0: -2.5 * rs - r, x1: cs + r, y1: 2.5 * rs + r };
    }
    case 'calendario': {
      const { W, H } = medidasCalendario(el);
      return { x0: -W / 2, y0: -H / 2, x1: W / 2, y1: H / 2 };
    }
    case 'mensajes': {
      const g = geometriaMensaje(ctx, el);
      return {
        x0: -g.ancho / 2 - g.t * 0.2, y0: -g.alto / 2 - g.t * 0.9,
        x1: g.ancho / 2 + g.t * 0.9, y1: g.alto / 2 + g.t * 0.2,
      };
    }
    case 'arena': {
      const alto = el.tamano;
      const ancho = alto * 0.62;
      return { x0: -ancho / 2 - 5, y0: -alto / 2 - 7, x1: ancho / 2 + 5, y1: alto / 2 + 7 };
    }
    case 'track': {
      const r = el.radio + el.grosor / 2 + 2;
      return { x0: -r, y0: -r, x1: r, y1: r };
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

function dibujarTexto(ctx, texto, fuente, tamano, peso) {
  ctx.font = fuenteCss(fuente, tamano, peso);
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

/** Icono de ubicación, nombre, cuatro barras de señal y coordenadas (texto configurable). */
function dibujarGps(ctx, el) {
  const g = geometriaGps(ctx, el);
  const t = g.t;
  const x0 = -g.anchoLinea1 / 2;
  const lineaSuperior = -t * 0.5;

  const cx = x0 + g.pin / 2;
  const cy = lineaSuperior - t * 0.12;
  const r = t * 0.26;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.8, cy + r * 0.5);
  ctx.lineTo(cx, cy + r * 2.2);
  ctx.lineTo(cx + r * 0.8, cy + r * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${t * 0.85}px Arial, sans-serif`;
  ctx.fillText('GPS', x0 + g.pin + g.hueco, lineaSuperior);

  const inicioBarras = x0 + g.anchoLinea1 - g.barras;
  const base = lineaSuperior + t * 0.4;
  for (let i = 0; i < 4; i++) {
    const altura = t * (0.3 + i * 0.2);
    ctx.save();
    if (i >= el.senal) ctx.globalAlpha *= 0.25;
    ctx.fillRect(inicioBarras + i * t * 0.34, base - altura, t * 0.22, altura);
    ctx.restore();
  }

  if (el.texto) {
    ctx.textAlign = 'center';
    ctx.font = fuenteCss('Arial', t * 0.8);
    ctx.fillText(el.texto, 0, t * 0.85);
  }
}

/** Reloj de arena: la arena cae según los segundos o según el llenado manual. */
function dibujarArena(ctx, el, hora) {
  const H = el.tamano;
  const W = H * 0.62;
  const mh = H / 2;
  const mw = W / 2;
  const f = fraccionArena(el, hora);
  const grosor = Math.max(1.5, H * 0.035);

  ctx.fillStyle = el.color;
  for (const y of [-mh - 6, mh + 1]) {
    ctx.beginPath();
    rectanguloRedondeado(ctx, -mw - 4, y, W + 8, 5, 2);
    ctx.fill();
  }

  const trianguloSuperior = () => {
    ctx.beginPath();
    ctx.moveTo(-mw, -mh);
    ctx.lineTo(mw, -mh);
    ctx.lineTo(0, 0);
    ctx.closePath();
  };
  const trianguloInferior = () => {
    ctx.beginPath();
    ctx.moveTo(-mw, mh);
    ctx.lineTo(mw, mh);
    ctx.lineTo(0, 0);
    ctx.closePath();
  };

  ctx.fillStyle = el.colorArena;
  ctx.save();
  trianguloSuperior();
  ctx.clip();
  ctx.fillRect(-mw, -(1 - f) * mh, W, (1 - f) * mh);
  ctx.restore();

  ctx.save();
  trianguloInferior();
  ctx.clip();
  ctx.fillRect(-mw, mh - f * mh, W, f * mh);
  ctx.restore();

  if (el.automatico !== 'manual' && f > 0 && f < 1) {
    ctx.fillRect(-grosor / 2, 0, grosor, mh - f * mh);
  }

  ctx.strokeStyle = el.color;
  ctx.lineWidth = grosor;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-mw, -mh);
  ctx.lineTo(mw, -mh);
  ctx.lineTo(0, 0);
  ctx.lineTo(mw, mh);
  ctx.lineTo(-mw, mh);
  ctx.closePath();
  ctx.stroke();
}

/** Anillo de progreso (track): pista de fondo, avance y etiqueta centrada. */
function dibujarTrack(ctx, el) {
  ctx.lineCap = 'round';
  ctx.lineWidth = el.grosor;
  ctx.strokeStyle = el.colorFondo;
  ctx.beginPath();
  ctx.arc(0, 0, el.radio, 0, Math.PI * 2);
  ctx.stroke();

  if (el.valor > 0) {
    ctx.strokeStyle = el.color;
    ctx.beginPath();
    ctx.arc(0, 0, el.radio, -Math.PI / 2, -Math.PI / 2 + (el.valor / 100) * Math.PI * 2);
    ctx.stroke();
  }

  if (el.texto) {
    ctx.fillStyle = el.color;
    ctx.font = fuenteCss(el.fuente, el.tamano);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.texto, 0, 0);
  }
}

/** Hora binaria: seis filas (32 a 1) por columna para horas, minutos y segundos. */
function dibujarBinaria(ctx, el, hora) {
  const { r, cs, rs } = medidasBinaria(el);
  [hora.h, hora.m, hora.s].forEach((valor, columna) => {
    const x = (columna - 1) * cs;
    for (let fila = 0; fila < 6; fila++) {
      const peso = 2 ** (5 - fila);
      const y = (fila - 2.5) * rs;
      ctx.beginPath();
      ctx.fillStyle = valor & peso ? el.color : el.colorApagado;
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** Calendario del mes actual: título, letras de los días y el día de hoy resaltado. */
function dibujarCalendario(ctx, el) {
  const { celda: c, W, H } = medidasCalendario(el);
  const datos = datosCalendario();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fuenteCss(el.fuente, el.tamano * 0.9, 'negrita');
  ctx.fillText(datos.titulo, 0, -H / 2 + c * 0.5);

  ctx.save();
  ctx.globalAlpha *= 0.6;
  ctx.font = fuenteCss(el.fuente, el.tamano * 0.75);
  DIAS_CORTOS.forEach((letra, i) => ctx.fillText(letra, -W / 2 + c * i + c / 2, -H / 2 + c * 1.5));
  ctx.restore();

  ctx.font = fuenteCss(el.fuente, el.tamano);
  for (let dia = 1; dia <= datos.dias; dia++) {
    const indice = datos.primero + dia - 1;
    const cx = -W / 2 + (indice % 7) * c + c / 2;
    const cy = -H / 2 + c * 2.5 + Math.floor(indice / 7) * c;
    if (dia === datos.hoy) {
      ctx.save();
      ctx.fillStyle = el.colorHoy;
      ctx.beginPath();
      ctx.arc(cx, cy, c * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b0d12';
      ctx.fillText(String(dia), cx, cy);
      ctx.restore();
    } else {
      ctx.fillText(String(dia), cx, cy);
    }
  }
}

/** Mensaje de texto en burbuja, con remitente y contador de mensajes nuevos. */
function dibujarMensaje(ctx, el) {
  const g = geometriaMensaje(ctx, el);
  const x0 = -g.ancho / 2;
  const y0 = -g.alto / 2;

  ctx.fillStyle = el.colorFondo;
  ctx.beginPath();
  rectanguloRedondeado(ctx, x0, y0, g.ancho, g.alto, g.t * 0.8);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = el.color;
  ctx.save();
  ctx.globalAlpha *= 0.7;
  ctx.font = fuenteCss(el.fuente, g.t * 0.8, 'negrita');
  ctx.fillText(el.remitente || '', x0 + g.pad, y0 + g.pad + g.t * 0.65);
  ctx.restore();

  ctx.font = fuenteCss(el.fuente, g.t);
  g.lineas.forEach((linea, i) => {
    ctx.fillText(linea, x0 + g.pad, y0 + g.pad + g.t * 1.3 * (i + 1) + g.t * 0.65);
  });

  if (el.badge > 0) {
    const bx = x0 + g.ancho;
    const by = y0;
    ctx.beginPath();
    ctx.fillStyle = '#f87171';
    ctx.arc(bx, by, g.t * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = fuenteCss(el.fuente, Math.round(g.t * 0.8), 'negrita');
    ctx.fillText(String(Math.min(99, el.badge)), bx, by);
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
      // Números: solo en las horas completas.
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

/** Imagen con ajuste (contener, cubrir, estirar), zoom, desplazamiento, recorte, color y desenfoque. */
function dibujarImagen(ctx, el) {
  const W = el.ancho;
  const H = el.alto;
  const img = obtenerImagen(el.src);

  if (!img || !img.complete || !img.naturalWidth) {
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 2;
    ctx.strokeRect(-W / 2, -H / 2, W, H);
    ctx.restore();
    return;
  }

  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  let dw;
  let dh;
  if (el.ajuste === 'estirar') {
    dw = W;
    dh = H;
  } else {
    const escala = el.ajuste === 'cubrir' ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih);
    dw = iw * escala;
    dh = ih * escala;
  }
  dw *= el.zoom;
  dh *= el.zoom;

  ctx.save();
  ctx.beginPath();
  if (el.recorte === 'circulo') {
    ctx.arc(0, 0, Math.min(W, H) / 2, 0, Math.PI * 2);
  } else if (el.recorte === 'redondeado') {
    rectanguloRedondeado(ctx, -W / 2, -H / 2, W, H, Math.min(W, H) * 0.22);
  } else {
    ctx.rect(-W / 2, -H / 2, W, H);
  }
  ctx.clip();

  if ('filter' in ctx) {
    ctx.filter = `brightness(${el.brillo}%) contrast(${el.contraste}%) saturate(${el.saturacion}%) blur(${el.desenfoque}px)`;
  }
  ctx.drawImage(img, el.despX - dw / 2, el.despY - dh / 2, dw, dh);
  ctx.restore();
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

  if (TIPOS_TEXTO.has(el.tipo) && el.sombra === 'si') {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = Math.max(2, el.tamano * 0.18);
    ctx.shadowOffsetY = Math.max(1, el.tamano * 0.06);
  }

  if (TIPOS_TEXTO.has(el.tipo)) {
    dibujarTexto(ctx, contenidoTexto(el, hora), el.fuente, el.tamano, el.peso);
  } else if (WIDGET_TIPOS.has(el.tipo)) {
    dibujarWidget(ctx, el, hora);
  } else {
    switch (el.tipo) {
      case 'bateria': dibujarBateria(ctx, el); break;
      case 'gps': dibujarGps(ctx, el); break;
      case 'hora_binaria': dibujarBinaria(ctx, el, hora); break;
      case 'calendario': dibujarCalendario(ctx, el); break;
      case 'mensajes': dibujarMensaje(ctx, el); break;
      case 'arena': dibujarArena(ctx, el, hora); break;
      case 'track': dibujarTrack(ctx, el); break;
      case 'marcadores': dibujarMarcadores(ctx, el); break;
      case 'manecilla': dibujarManecilla(ctx, el); break;
      case 'imagen': dibujarImagen(ctx, el); break;
      default: break;
    }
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

/** Números en palabras (uso interno de la hora en letras). */
export function numeroEnPalabras(n) {
  return NUMEROS_ES[n] ?? String(n);
}

/**
 * Crea una copia del diseño adaptada a otra forma y resolución (otro modelo).
 * Las posiciones se escalan por separado en X e Y; los tamaños, con el factor menor,
 * para que los elementos no se deformen. El diseño original no se modifica.
 */
export function adaptarDiseno(diseno, destino) {
  const sx = destino.ancho / diseno.ancho;
  const sy = destino.alto / diseno.alto;
  const s = Math.min(sx, sy);
  const contexto = { ancho: destino.ancho, alto: destino.alto };
  const elementos = diseno.elementos.map((original) => {
    const copia = { ...original, id: idUnico(), x: Math.round(original.x * sx), y: Math.round(original.y * sy) };
    for (const clave of CLAVES_ESCALABLES) {
      if (typeof copia[clave] === 'number') copia[clave] = Math.round(copia[clave] * s);
    }
    return normalizarElemento(copia, contexto);
  });
  const ahora = new Date().toISOString();
  return {
    ...diseno,
    id: idUnico(),
    nombre: destino.nombre || diseno.nombre,
    tipo: destino.tipo || diseno.tipo,
    forma: destino.forma,
    ancho: destino.ancho,
    alto: destino.alto,
    marca: destino.marca ?? '',
    modelo: destino.modelo ?? '',
    marcaNombre: destino.marcaNombre ?? '',
    modeloNombre: destino.modeloNombre ?? '',
    fondo: normalizarFondo(diseno.fondo),
    elementos,
    creadoEn: ahora,
    actualizadoEn: ahora,
  };
}

// ---------------------------------------------------------------------------
// Paletas de color: cambia los colores de todo el diseño a la vez
// ---------------------------------------------------------------------------

const ELEMENTOS_TEXTO = new Set(['texto', 'hora_digital', 'hora_palabras', 'hora_zona', 'fecha', 'hora_binaria', 'marcadores', 'calendario']);
const ELEMENTOS_ACENTO = new Set(['gps', 'arena', 'track', 'bateria', 'grafico', 'brujula', 'anillos', 'luna', 'bisel', 'contador', 'altimetro', 'barometro', 'clima', 'ventana_fecha', 'mensajes']);

/** Aplica una paleta ({fondo, fondo2, acento, texto, secundario}) al diseño. Modifica y devuelve el diseño. */
export function aplicarPaleta(diseno, paleta) {
  diseno.fondo = { tipo: 'degradado', color: paleta.fondo, color2: paleta.fondo2, angulo: 135 };
  for (const el of diseno.elementos) {
    if (el.tipo === 'manecilla') {
      el.color = el.tipoManecilla === 'segundo' ? paleta.acento : paleta.texto;
    } else if (ELEMENTOS_TEXTO.has(el.tipo)) {
      el.color = paleta.texto;
    } else if (ELEMENTOS_ACENTO.has(el.tipo)) {
      el.color = paleta.acento;
    }
    if ('colorFondo' in el) el.colorFondo = paleta.fondo2;
    if ('colorSombra' in el) el.colorSombra = paleta.fondo2;
    if ('colorSegundo' in el) el.colorSegundo = paleta.secundario;
    if ('colorTercero' in el) el.colorTercero = paleta.texto;
  }
  return diseno;
}
