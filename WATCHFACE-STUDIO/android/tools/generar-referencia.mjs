// Genera los datos de referencia que usan las pruebas Kotlin, ejecutando el motor web real (js/*.js).
// Uso (desde WATCHFACE-STUDIO): node android/tools/generar-referencia.mjs
// Hay que volver a ejecutarlo si cambia la lógica de js/elementos.js, js/widgets.js o js/transferencia.js.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

// Raíz del proyecto web (WATCHFACE-STUDIO), dos niveles por encima de android/tools.
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cargar = (ruta) => import(pathToFileURL(path.join(RAIZ, ruta)).href);
const elementos = await cargar('js/elementos.js');
const widgets = await cargar('js/widgets.js');
const transferencia = await cargar('js/transferencia.js');
const almacenamiento = await cargar('js/almacenamiento.js');
const leer = (ruta) => JSON.parse(readFileSync(path.join(RAIZ, ruta), 'utf8'));
const plantillas = leer('data/plantillas.json');
const tiposReloj = leer('data/tipos-reloj.json');

const horasEspanol = [];
const horas24 = [];
const horas12 = [];
for (let h = 0; h < 24; h++) {
  for (let m = 0; m < 60; m++) {
    horasEspanol.push({ h, m, texto: elementos.horaEnPalabras({ h, m }) });
    horas24.push({ h, m, texto: elementos.formatearHora({ h, m }, '24') });
    horas12.push({ h, m, texto: elementos.formatearHora({ h, m }, '12') });
  }
}

const angulos = [];
for (const tipo of ['hora', 'minuto', 'segundo']) {
  for (const t of [{ h: 0, m: 0, s: 0 }, { h: 10, m: 10, s: 30 }, { h: 15, m: 45, s: 59 }, { h: 23, m: 7, s: 12 }]) {
    angulos.push({ tipo, ...t, grados: elementos.anguloManecilla(tipo, t) });
  }
}

const fases = [];
for (const iso of ['2000-01-06T18:14:00Z', '2026-11-28T12:00:00Z', '2026-01-01T00:00:00Z', '2025-06-15T06:30:00Z', '1999-12-31T23:59:00Z']) {
  fases.push({ iso, fase: widgets.faseLunar(new Date(iso)) });
}

const valores = ['12, 40 7', '', '1;2;3', 'a,1,b,2', '  ', '4e1,-3.5']
  .map((texto) => ({ texto, valores: widgets.parseValores(texto) }));

const fecha = new Date('2026-11-28T12:00:00');
const formatosFecha = ['dia-numero', 'dia-semana', 'fecha-completa', 'dia-mes', 'numerico', 'semana-larga', 'mes-anio']
  .map((formato) => ({ formato, texto: elementos.formatearFecha(formato, fecha) }));
const calendario = { iso: '2026-11-28T12:00:00', ...elementos.datosCalendario(fecha) };
const zona = {
  zona: 'Asia/Tokyo', iso: '2026-11-28T12:00:00Z', hora: elementos.horaDeZona('Asia/Tokyo', new Date('2026-11-28T12:00:00Z')),
};

const tipoCircular = tiposReloj.find((t) => t.id === 'circular');
const digital = plantillas.find((p) => p.id === 'digital');
const disenoPrueba = elementos.crearDisenoNuevo({
  tipo: tipoCircular, ancho: 466, alto: 466, plantilla: digital, nombre: 'Prueba digital',
});
const codigo = await transferencia.codificarDiseno(disenoPrueba);

// Todos los tipos de elemento, con valores por defecto, para la prueba visual del renderizador.
const tipos = Object.keys(elementos.ETIQUETAS_TIPO);
const contexto = { ancho: 466, alto: 466 };
const todos = {
  version: 1,
  id: 'todos-los-tipos',
  nombre: 'Todos los tipos',
  tipo: 'circular',
  forma: 'circulo',
  ancho: 466,
  alto: 466,
  marca: '', modelo: '', marcaNombre: '', modeloNombre: '',
  fondo: { tipo: 'degradado', color: '#101114', color2: '#2a2f3a', angulo: 90 },
  fuentes: [],
  elementos: tipos.map((tipo, i) => {
    const el = elementos.crearElemento(tipo, contexto, tipo === 'manecilla' ? { tipoManecilla: ['hora', 'minuto', 'segundo'][i % 3] } : {});
    return { ...el, visible: true, bloqueado: false };
  }),
  creadoEn: '2026-11-28T12:00:00.000Z',
  actualizadoEn: '2026-11-28T12:00:00.000Z',
};

const salida = {
  horasEspanol, horas24, horas12, angulos, fases, valores, formatosFecha, calendario, zona,
  wfs1: { codigo, json: almacenamiento.exportarDisenoComoJson(disenoPrueba), nombre: disenoPrueba.nombre },
  tiposEtiqueta: tipos,
};

const destino = path.join(RAIZ, 'android/shared/src/test/resources');
mkdirSync(destino, { recursive: true });
writeFileSync(path.join(destino, 'referencia-web.json'), JSON.stringify(salida));
writeFileSync(path.join(destino, 'todos-los-tipos.json'), JSON.stringify(todos, null, 2));
writeFileSync(path.join(destino, 'diseno-digital.json'), almacenamiento.exportarDisenoComoJson(disenoPrueba));
console.log('horas', horasEspanol.length, 'tipos', tipos.length, 'codigo', codigo.length);
