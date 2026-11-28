// Diseñador visual: escenario y arrastre, capas, barra contextual, propiedades,
// historial (deshacer/rehacer), guardado y exportación.
import { cargarDatos, escapar, etiquetaInstalable, etiquetaMarcaModelo, mostrarAviso } from './app.js';
import { consultarClima, obtenerUbicacion } from './datos.js';
import { paqueteParaTienda } from './paquete.js';
import { archivoDeDiseno, codificarDiseno, compartirArchivo, puedeCompartirArchivo } from './transferencia.js';
import { obtenerHora, renderizarDiseno, generarPng, generarPresentacion } from './reloj.js';
import {
  FUENTES_BASE, ETIQUETAS_TIPO, alCargarRecurso, camposDe, clonarElemento,
  adaptarDiseno, aplicarPaleta, crearDisenoNuevo, crearElemento, puntoEnElemento,
} from './elementos.js';
import {
  descargarArchivo, exportarDisenoComoJson, guardarDiseno, nombreArchivo,
  obtenerDiseno, validarDiseno,
} from './almacenamiento.js';
import {
  leerComoDataUrl, nombreFuenteDesdeArchivo, optimizarImagen, registrarFuente,
  validarFuente, validarImagen,
} from './imagenes.js';

const LIMITE_HISTORIAL = 50;
const UMBRAL_IMAN = 4;
const ZOOM = { min: 0.5, max: 2, paso: 0.25 };
const LIMITE_FUENTES = 10;
const FORMA_A_TIPO = { circulo: 'circular', cuadrado: 'cuadrado', rectangulo: 'rectangular' };

/** Campos que aparecen en la barra contextual, en el orden en que se muestran. */
const CAMPOS_RAPIDOS = {
  texto: ['texto', 'fuente', 'tamano', 'peso', 'sombra', 'color'],
  hora_digital: ['fuente', 'tamano', 'peso', 'sombra', 'color'],
  fecha: ['fuente', 'tamano', 'peso', 'sombra', 'color'],
  gps: ['texto', 'senal', 'tamano', 'color'],
  track: ['valor', 'texto', 'color', 'colorFondo'],
  arena: ['automatico', 'llenado', 'color', 'colorArena'],
  imagen: ['ajuste', 'recorte', 'zoom', 'brillo', 'contraste', 'saturacion'],
  hora_palabras: ['fuente', 'tamano', 'peso', 'sombra', 'color'],
  hora_binaria: ['tamano', 'color', 'colorApagado'],
  hora_zona: ['zona', 'formato', 'tamano', 'color', 'fuente'],
  calendario: ['fuente', 'tamano', 'color', 'colorHoy'],
  mensajes: ['remitente', 'texto', 'badge', 'tamano', 'color', 'colorFondo'],
  clima: ['condicion', 'temperatura', 'unidad', 'ciudad', 'tamano', 'color'],
  altimetro: ['altitud', 'unidad', 'etiqueta', 'tamano', 'color'],
  barometro: ['presion', 'tendencia', 'etiqueta', 'tamano', 'color'],
  grafico: ['valores', 'estilo', 'etiqueta', 'color', 'colorFondo', 'ancho', 'alto'],
  brujula: ['rumbo', 'radio', 'color', 'colorFondo'],
  contador: ['etiqueta', 'valor', 'unidad', 'tamano', 'color'],
  luna: ['tamano', 'color', 'colorSombra'],
  anillos: ['valores', 'radio', 'grosor', 'color', 'colorSegundo', 'colorTercero', 'colorFondo'],
  bisel: ['radio', 'tamano', 'color'],
  ventana_fecha: ['tamano', 'color', 'colorFondo'],
};

/** Widgets que tienen una acción propia (ubicación, altitud, clima o presión). */
const ACCIONES_WIDGET = {
  clima: { id: 'clima', texto: 'Actualizar clima con mi ubicación' },
  altimetro: { id: 'altitud', texto: 'Usar mi altitud (GPS)' },
  barometro: { id: 'presion', texto: 'Usar la presión actual' },
};

const ui = {};
const estado = {
  diseno: null,
  tipos: [],
  plantillas: [],
  seleccion: null,
  historial: [],
  futuro: [],
  ultimaClave: null,
  ultimoCambio: 0,
  zoom: 1,
  vista: 'fija',
  intervalo: null,
  arrastre: null,
  guias: { x: false, y: false },
  pendiente: false,
  sinGuardar: false,
  fuentesRegistradas: new Set(),
  marcas: [],
  paletas: [],
};

const clamp = (valor, min, max) => Math.min(max, Math.max(min, valor));
const dpi = () => clamp(window.devicePixelRatio || 1, 1, 3);
const seleccionado = () => estado.diseno.elementos.find((e) => e.id === estado.seleccion) ?? null;
const horaVista = () => obtenerHora(estado.vista);
const fuentesDisponibles = () => [...FUENTES_BASE, ...estado.diseno.fuentes.map((f) => f.nombre)];

// ---------------------------------------------------------------------------
// Carga inicial
// ---------------------------------------------------------------------------

const medidaValida = (valor) => {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 100 && n <= 1000 ? n : null;
};

async function crearDesdeParametros(params) {
  const tipo = estado.tipos.find((t) => t.id === params.get('tipo')) ?? estado.tipos[0];
  const predeterminada = tipo.resoluciones.find((r) => r.id === tipo.predeterminada) ?? tipo.resoluciones[0];
  const ancho = medidaValida(params.get('ancho')) ?? predeterminada.ancho;
  const alto = medidaValida(params.get('alto')) ?? predeterminada.alto;
  const plantilla = estado.plantillas.find((p) => p.id === params.get('plantilla')) ?? estado.plantillas[0];
  const diseno = crearDisenoNuevo({ tipo, ancho, alto, plantilla });
  diseno.marca = params.get('marca') ?? '';
  diseno.modelo = params.get('modelo') ?? '';
  diseno.marcaNombre = params.get('marcaNombre') ?? '';
  diseno.modeloNombre = params.get('modeloNombre') ?? '';
  return diseno;
}

async function cargarDisenoInicial(params) {
  const id = params.get('id');
  if (!id) return crearDesdeParametros(params);
  const guardado = await obtenerDiseno(id);
  if (!guardado) throw new Error('No se encontró el diseño solicitado. Se abrió un diseño nuevo.');
  return validarDiseno(guardado);
}

async function registrarFuentesPersonalizadas() {
  await Promise.all(estado.diseno.fuentes.map(async (f) => {
    if (estado.fuentesRegistradas.has(f.nombre)) return;
    try {
      await registrarFuente(f.nombre, f.dataURL);
      estado.fuentesRegistradas.add(f.nombre);
    } catch {
      mostrarAviso(`No se pudo cargar la tipografía "${f.nombre}".`, 'error');
    }
  }));
  render();
}

async function iniciar() {
  ui.lienzo = document.querySelector('#lienzo');
  if (!ui.lienzo) return;
  ui.ctx = ui.lienzo.getContext('2d');
  enlazarReferencias();

  try {
    [estado.tipos, estado.plantillas] = await Promise.all([
      cargarDatos('tipos-reloj.json'),
      cargarDatos('plantillas.json'),
    ]);
  } catch (error) {
    mostrarAviso(`No se pudieron cargar los datos del estudio: ${error.message}`, 'error');
    return;
  }

  try {
    estado.diseno = await cargarDisenoInicial(new URLSearchParams(window.location.search));
  } catch (error) {
    mostrarAviso(error.message, 'error');
    estado.diseno = await crearDesdeParametros(new URLSearchParams());
  }

  estado.marcas = await cargarDatos('marcas.json').catch(() => []);
  poblarAdaptar();
  estado.paletas = await cargarDatos('paletas.json').catch(() => []);
  poblarPaletas();
  alCargarRecurso(render);
  enlazarEventos();
  await registrarFuentesPersonalizadas();
  actualizarTodo();
  requestAnimationFrame(ajustarPantalla);
}

function enlazarReferencias() {
  const id = (selector) => document.querySelector(selector);
  Object.assign(ui, {
    escenario: id('#escenario'),
    deshacer: id('#deshacer'),
    rehacer: id('#rehacer'),
    zoomMenos: id('#zoom-menos'),
    zoomMas: id('#zoom-mas'),
    zoomAjustar: id('#zoom-ajustar'),
    zoomEtiqueta: id('#zoom-etiqueta'),
    vista: id('#vista'),
    btnAyuda: id('#btn-ayuda'),
    ayuda: id('#dialogo-ayuda'),
    entradaImagen: id('#entrada-imagen'),
    entradaFuente: id('#entrada-fuente'),
    nombre: id('#nombre-diseno'),
    resumen: id('#resumen-diseno'),
    guardar: id('#btn-guardar'),
    exportarJson: id('#btn-exportar-json'),
    exportarPng: id('#btn-exportar-png'),
    exportarPresentacion: id('#btn-exportar-presentacion'),
    recortar: id('#recortar'),
    fondoTipo: id('#fondo-tipo'),
    fondoColor: id('#fondo-color'),
    fondoColor2: id('#fondo-color2'),
    fondoAngulo: id('#fondo-angulo'),
    listaCapas: id('#lista-capas'),
    barraContextual: id('#barra-contextual'),
    tituloContextual: id('#titulo-contextual'),
    camposContextuales: id('#campos-contextuales'),
    tituloPropiedades: id('#titulo-propiedades'),
    sinSeleccion: id('#sin-seleccion'),
    propiedades: id('#propiedades'),
    accionesElemento: id('#acciones-elemento'),
    duplicar: id('#btn-duplicar'),
    eliminar: id('#btn-eliminar'),
    indicador: id('#indicador-guardado'),
    estadoTexto: id('#texto-estado'),
    compatibilidad: id('#compatibilidad'),
    adaptarModelo: id('#adaptar-modelo'),
    paleta: id('#paleta'),
    btnPaleta: id('#btn-paleta'),
    btnVariantes: id('#btn-variantes'),
    btnEnviar: id('#btn-enviar'),
    btnPaquete: id('#btn-paquete'),
    dialogoEnvio: id('#dialogo-envio'),
    codigoEnvio: id('#codigo-envio'),
    btnCopiarCodigo: id('#btn-copiar-codigo'),
    btnCompartirArchivo: id('#btn-compartir-archivo'),
    mensajeEnvio: id('#mensaje-envio'),
    btnAdaptar: id('#btn-adaptar'),
  });
}

function enlazarEventos() {
  document.querySelectorAll('[data-agregar]').forEach((boton) => {
    boton.addEventListener('click', () => {
      const datos = boton.dataset.manecilla ? { tipoManecilla: boton.dataset.manecilla } : {};
      agregarElemento(boton.dataset.agregar, datos);
    });
  });

  ui.entradaImagen.addEventListener('change', alSubirImagen);
  ui.entradaFuente.addEventListener('change', alSubirFuente);

  ui.deshacer.addEventListener('click', deshacer);
  ui.rehacer.addEventListener('click', rehacer);
  ui.zoomMenos.addEventListener('click', () => cambiarZoom(-ZOOM.paso));
  ui.zoomMas.addEventListener('click', () => cambiarZoom(ZOOM.paso));
  ui.zoomAjustar.addEventListener('click', ajustarPantalla);
  ui.vista.addEventListener('change', cambiarVista);
  ui.btnAyuda.addEventListener('click', abrirAyuda);
  ui.btnAdaptar.addEventListener('click', adaptarAOtroModelo);
  ui.btnVariantes.addEventListener('click', crearVariantesMarca);
  ui.btnEnviar.addEventListener('click', abrirEnvio);
  ui.btnPaquete.addEventListener('click', descargarPaqueteTienda);
  ui.btnCopiarCodigo.addEventListener('click', copiarCodigo);
  ui.btnCompartirArchivo.addEventListener('click', compartirDiseno);
  ui.btnPaleta.addEventListener('click', aplicarPaletaSeleccionada);
  ui.camposContextuales.addEventListener('click', alPulsarAccionWidget);

  ui.lienzo.addEventListener('pointerdown', alPresionar);
  ui.lienzo.addEventListener('pointermove', alMover);
  ui.lienzo.addEventListener('pointerup', alSoltar);
  ui.lienzo.addEventListener('pointercancel', alSoltar);
  ui.lienzo.addEventListener('dblclick', alDobleClic);
  document.addEventListener('keydown', alTeclear);

  ui.nombre.addEventListener('input', () => {
    const nombre = ui.nombre.value.trim();
    if (!nombre || nombre === estado.diseno.nombre) return;
    registrarCambio('nombre-diseno');
    estado.diseno.nombre = nombre.slice(0, 80);
    actualizarEstado();
  });

  [ui.fondoTipo, ui.fondoColor, ui.fondoColor2, ui.fondoAngulo].forEach((control) => {
    control.addEventListener('input', alEditarFondo);
  });

  ui.listaCapas.addEventListener('click', alPulsarCapa);
  ui.duplicar.addEventListener('click', duplicarSeleccion);
  ui.eliminar.addEventListener('click', eliminarSeleccion);
  ui.guardar.addEventListener('click', guardar);
  ui.exportarJson.addEventListener('click', exportarJson);
  ui.exportarPng.addEventListener('click', exportarPng);
  ui.exportarPresentacion.addEventListener('click', exportarPresentacion);

  window.addEventListener('beforeunload', (evento) => {
    if (!estado.sinGuardar) return;
    evento.preventDefault();
    evento.returnValue = '';
  });
}

// ---------------------------------------------------------------------------
// Render y lienzo
// ---------------------------------------------------------------------------

function render() {
  if (!estado.diseno || estado.pendiente) return;
  estado.pendiente = true;
  requestAnimationFrame(() => {
    estado.pendiente = false;
    const dpr = dpi();
    ui.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderizarDiseno(ui.ctx, estado.diseno, {
      hora: horaVista(),
      seleccion: estado.seleccion,
      guias: estado.guias,
      contorno: true,
    });
  });
}

function ajustarLienzo() {
  const { ancho, alto } = estado.diseno;
  const dpr = dpi();
  ui.lienzo.width = Math.round(ancho * dpr);
  ui.lienzo.height = Math.round(alto * dpr);
  ui.lienzo.style.width = `${Math.round(ancho * estado.zoom)}px`;
  ui.lienzo.style.height = `${Math.round(alto * estado.zoom)}px`;
  ui.zoomEtiqueta.textContent = `${Math.round(estado.zoom * 100)} %`;
  ui.zoomMenos.disabled = estado.zoom <= ZOOM.min;
  ui.zoomMas.disabled = estado.zoom >= ZOOM.max;
}

function cambiarZoom(delta) {
  estado.zoom = clamp(Math.round((estado.zoom + delta) * 100) / 100, ZOOM.min, ZOOM.max);
  ajustarLienzo();
  render();
}

function ajustarPantalla() {
  if (!estado.diseno) return;
  const { ancho, alto } = estado.diseno;
  const disponibleX = ui.escenario.clientWidth - 48;
  const disponibleY = ui.escenario.clientHeight - 48;
  const zoom = Math.min(disponibleX / ancho, disponibleY / alto, 1.5);
  estado.zoom = clamp(Math.floor(zoom * 100) / 100, ZOOM.min, ZOOM.max);
  ajustarLienzo();
  render();
}

function cambiarVista() {
  estado.vista = ui.vista.value;
  clearInterval(estado.intervalo);
  estado.intervalo = estado.vista === 'en-vivo' ? setInterval(render, 1000) : null;
  render();
}

// ---------------------------------------------------------------------------
// Historial (deshacer / rehacer)
// ---------------------------------------------------------------------------

function guardarPuntoHistorial(instantanea) {
  estado.historial.push(instantanea);
  if (estado.historial.length > LIMITE_HISTORIAL) estado.historial.shift();
  estado.futuro = [];
  estado.ultimaClave = null;
}

/**
 * Debe llamarse ANTES de modificar el diseño. Agrupa cambios seguidos sobre el mismo campo
 * (p. ej. arrastrar un deslizador) en un solo paso de deshacer.
 */
function registrarCambio(clave) {
  const ahora = Date.now();
  const agrupar = clave !== null && clave === estado.ultimaClave && ahora - estado.ultimoCambio < 800;
  if (!agrupar) guardarPuntoHistorial(JSON.stringify(estado.diseno));
  estado.ultimaClave = clave;
  estado.ultimoCambio = ahora;
  estado.sinGuardar = true;
}

function restaurar(diseno) {
  estado.diseno = diseno;
  estado.ultimaClave = null;
  if (!seleccionado()) estado.seleccion = null;
  estado.sinGuardar = true;
  registrarFuentesPersonalizadas();
  actualizarTodo();
}

function deshacer() {
  if (!estado.historial.length) return;
  estado.futuro.push(JSON.stringify(estado.diseno));
  restaurar(JSON.parse(estado.historial.pop()));
}

function rehacer() {
  if (!estado.futuro.length) return;
  estado.historial.push(JSON.stringify(estado.diseno));
  restaurar(JSON.parse(estado.futuro.pop()));
}

// ---------------------------------------------------------------------------
// Selección, arrastre y edición directa en el lienzo
// ---------------------------------------------------------------------------

function puntoEnDiseno(evento) {
  const rect = ui.lienzo.getBoundingClientRect();
  const { ancho, alto } = estado.diseno;
  return {
    x: ((evento.clientX - rect.left) / rect.width) * ancho,
    y: ((evento.clientY - rect.top) / rect.height) * alto,
  };
}

function elementoEn(punto) {
  const hora = horaVista();
  const elementos = estado.diseno.elementos;
  for (let i = elementos.length - 1; i >= 0; i--) {
    if (puntoEnElemento(ui.ctx, elementos[i], punto.x, punto.y, hora)) return elementos[i];
  }
  return null;
}

function seleccionar(id) {
  estado.seleccion = id;
  actualizarCapas();
  actualizarPropiedades();
  actualizarBarraContextual();
  actualizarEstado();
  render();
}

function alPresionar(evento) {
  if (evento.button !== 0) return;
  const punto = puntoEnDiseno(evento);
  const el = elementoEn(punto);
  seleccionar(el ? el.id : null);
  if (el && !el.bloqueado) {
    estado.arrastre = {
      id: el.id,
      dx: punto.x - el.x,
      dy: punto.y - el.y,
      antes: JSON.stringify(estado.diseno),
      movido: false,
    };
    ui.lienzo.setPointerCapture(evento.pointerId);
  }
}

function alMover(evento) {
  const arrastre = estado.arrastre;
  if (!arrastre) return;
  const el = estado.diseno.elementos.find((e) => e.id === arrastre.id);
  if (!el) return;

  const punto = puntoEnDiseno(evento);
  const { ancho, alto } = estado.diseno;
  let x = Math.round(punto.x - arrastre.dx);
  let y = Math.round(punto.y - arrastre.dy);

  estado.guias.x = Math.abs(x - ancho / 2) <= UMBRAL_IMAN;
  if (estado.guias.x) x = ancho / 2;
  estado.guias.y = Math.abs(y - alto / 2) <= UMBRAL_IMAN;
  if (estado.guias.y) y = alto / 2;

  if (x !== el.x || y !== el.y) {
    el.x = x;
    el.y = y;
    arrastre.movido = true;
    estado.sinGuardar = true;
  }
  render();
}

function alSoltar() {
  const arrastre = estado.arrastre;
  if (!arrastre) return;
  estado.arrastre = null;
  estado.guias = { x: false, y: false };
  if (arrastre.movido) {
    guardarPuntoHistorial(arrastre.antes);
    sincronizarControles(seleccionado());
    actualizarEstado();
  }
  render();
}

/** Doble clic sobre un elemento: selecciona y lleva el foco a su contenido para editarlo. */
function alDobleClic(evento) {
  const el = elementoEn(puntoEnDiseno(evento));
  if (!el) return;
  seleccionar(el.id);
  enfocarEdicionRapida();
}

function enfocarEdicionRapida() {
  const control = ui.camposContextuales.querySelector('[data-campo="texto"]')
    ?? ui.camposContextuales.querySelector('input, select');
  if (!control) return;
  control.focus();
  if (typeof control.select === 'function') control.select();
}

// ---------------------------------------------------------------------------
// Edición de elementos
// ---------------------------------------------------------------------------

function agregarElemento(tipo, datos = {}) {
  const { ancho, alto } = estado.diseno;
  registrarCambio(null);
  const elemento = crearElemento(tipo, { ancho, alto }, datos);
  estado.diseno.elementos.push(elemento);
  seleccionar(elemento.id);
}

function eliminarSeleccion() {
  const el = seleccionado();
  if (!el) return;
  registrarCambio(null);
  estado.diseno.elementos = estado.diseno.elementos.filter((e) => e.id !== el.id);
  seleccionar(null);
}

function duplicarSeleccion() {
  const el = seleccionado();
  if (!el) return;
  const { ancho, alto } = estado.diseno;
  registrarCambio(null);
  const copia = clonarElemento(el, { ancho, alto });
  const indice = estado.diseno.elementos.findIndex((e) => e.id === el.id);
  estado.diseno.elementos.splice(indice + 1, 0, copia);
  seleccionar(copia.id);
}

function moverCapa(id, direccion) {
  const elementos = estado.diseno.elementos;
  const i = elementos.findIndex((e) => e.id === id);
  const j = i + direccion;
  if (i < 0 || j < 0 || j >= elementos.length) return;
  registrarCambio(null);
  [elementos[i], elementos[j]] = [elementos[j], elementos[i]];
  actualizarCapas();
  render();
}

function alternarCampo(id, clave) {
  const el = estado.diseno.elementos.find((e) => e.id === id);
  if (!el) return;
  registrarCambio(null);
  el[clave] = !el[clave];
  actualizarCapas();
  actualizarPropiedades();
  render();
}

function moverSeleccion(tecla, paso) {
  const el = seleccionado();
  if (!el || el.bloqueado) return;
  const dx = tecla === 'ArrowLeft' ? -paso : tecla === 'ArrowRight' ? paso : 0;
  const dy = tecla === 'ArrowUp' ? -paso : tecla === 'ArrowDown' ? paso : 0;
  const x = clamp(el.x + dx, -2000, 2000);
  const y = clamp(el.y + dy, -2000, 2000);
  if (x === el.x && y === el.y) return;
  registrarCambio(`mover:${el.id}`);
  el.x = x;
  el.y = y;
  sincronizarControles(el);
  render();
}

async function alSubirImagen(evento) {
  const archivo = evento.target.files?.[0];
  evento.target.value = '';
  if (!archivo) return;
  try {
    await validarImagen(archivo);
    const { dataUrl, ancho, alto } = await optimizarImagen(archivo, 1024);
    const maximo = Math.min(estado.diseno.ancho, estado.diseno.alto) * 0.7;
    const escala = Math.min(1, maximo / Math.max(ancho, alto));
    agregarElemento('imagen', {
      src: dataUrl,
      ancho: Math.round(ancho * escala),
      alto: Math.round(alto * escala),
      nombre: archivo.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Imagen',
    });
    mostrarAviso('Imagen agregada. Ajústala desde la barra superior o arrástrala.');
  } catch (error) {
    mostrarAviso(error.message, 'error');
  }
}

async function alSubirFuente(evento) {
  const archivo = evento.target.files?.[0];
  evento.target.value = '';
  if (!archivo) return;
  try {
    await validarFuente(archivo);
    const nombre = nombreFuenteDesdeArchivo(archivo.name);
    const yaExiste = estado.diseno.fuentes.some((f) => f.nombre === nombre);
    if (!yaExiste && estado.diseno.fuentes.length >= LIMITE_FUENTES) {
      throw new Error(`Un diseño admite hasta ${LIMITE_FUENTES} tipografías propias.`);
    }
    const dataURL = await leerComoDataUrl(archivo);
    await registrarFuente(nombre, dataURL);
    estado.fuentesRegistradas.add(nombre);

    registrarCambio(null);
    estado.diseno.fuentes = [
      ...estado.diseno.fuentes.filter((f) => f.nombre !== nombre),
      { nombre, dataURL },
    ];
    actualizarPropiedades();
    actualizarBarraContextual();
    render();
    mostrarAviso(`Tipografía "${nombre}" disponible en los elementos de texto.`);
  } catch (error) {
    mostrarAviso(error.message, 'error');
  }
}

// ---------------------------------------------------------------------------
// Paneles: diseño, fondo, capas, barra contextual y propiedades
// ---------------------------------------------------------------------------

function actualizarTodo() {
  actualizarPanelDiseno();
  actualizarCompatibilidad();
  actualizarFondo();
  actualizarCapas();
  actualizarPropiedades();
  actualizarBarraContextual();
  actualizarEstado();
  ajustarLienzo();
  render();
}

function actualizarPanelDiseno() {
  const { diseno } = estado;
  ui.nombre.value = diseno.nombre;
  const tipo = estado.tipos.find((t) => t.id === diseno.tipo);
  ui.resumen.textContent = `${tipo?.nombre ?? 'Personalizado'} · ${diseno.ancho} × ${diseno.alto} px`;
}

function actualizarFondo() {
  const f = estado.diseno.fondo;
  ui.fondoTipo.value = f.tipo;
  ui.fondoColor.value = f.color;
  ui.fondoColor2.value = f.color2;
  ui.fondoAngulo.value = String(f.angulo);
  document.querySelectorAll('[data-solo-degradado]').forEach((bloque) => {
    bloque.hidden = f.tipo !== 'degradado';
  });
}

function alEditarFondo(evento) {
  const clave = evento.target.dataset.clave;
  const f = estado.diseno.fondo;
  const valor = clave === 'angulo' ? clamp(Number(evento.target.value), 0, 360) : evento.target.value;
  if (f[clave] === valor) return;
  registrarCambio(`fondo:${clave}`);
  f[clave] = valor;
  actualizarFondo();
  render();
}

function actualizarCapas() {
  const elementos = estado.diseno.elementos;
  if (!elementos.length) {
    ui.listaCapas.innerHTML = '<li class="vacio">Aún no hay elementos. Agrégalos desde el panel izquierdo.</li>';
    return;
  }
  ui.listaCapas.innerHTML = [...elementos].reverse().map((el) => {
    const activa = el.id === estado.seleccion;
    return `
      <li class="capa${activa ? ' activa' : ''}${el.visible ? '' : ' oculta'}" data-id="${escapar(el.id)}">
        <button type="button" class="capa-nombre" data-accion="seleccionar" aria-pressed="${activa}">
          <span>${escapar(el.nombre)}</span>
          <small>${escapar(ETIQUETAS_TIPO[el.tipo])}</small>
        </button>
        <div class="capa-acciones">
          <button type="button" class="btn btn-pequeno" data-accion="visible">${el.visible ? 'Ocultar' : 'Mostrar'}</button>
          <button type="button" class="btn btn-pequeno" data-accion="bloquear">${el.bloqueado ? 'Desbloquear' : 'Bloquear'}</button>
          <button type="button" class="btn btn-pequeno" data-accion="subir" aria-label="Subir capa" title="Subir capa">↑</button>
          <button type="button" class="btn btn-pequeno" data-accion="bajar" aria-label="Bajar capa" title="Bajar capa">↓</button>
        </div>
      </li>`;
  }).join('');
}

function alPulsarCapa(evento) {
  const boton = evento.target.closest('[data-accion]');
  if (!boton) return;
  const id = boton.closest('[data-id]').dataset.id;
  switch (boton.dataset.accion) {
    case 'seleccionar': seleccionar(id); break;
    case 'visible': alternarCampo(id, 'visible'); break;
    case 'bloquear': alternarCampo(id, 'bloqueado'); break;
    case 'subir': moverCapa(id, 1); break;
    case 'bajar': moverCapa(id, -1); break;
    default: break;
  }
}

/** Barra superior con los campos más usados del elemento seleccionado (texto, color, imagen...). */
function actualizarBarraContextual() {
  const el = seleccionado();
  const claves = el ? (CAMPOS_RAPIDOS[el.tipo] ?? []) : [];
  if (!el || !claves.length) {
    ui.barraContextual.hidden = true;
    ui.camposContextuales.innerHTML = '';
    return;
  }
  const definiciones = camposDe(el, fuentesDisponibles());
  ui.tituloContextual.textContent = ETIQUETAS_TIPO[el.tipo];
  ui.camposContextuales.innerHTML = '';
  for (const clave of claves) {
    const campo = definiciones.find((c) => c.clave === clave);
    if (campo) ui.camposContextuales.appendChild(crearCampo(campo, el[clave], true));
  }
  const accion = ACCIONES_WIDGET[el.tipo];
  if (accion) {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'btn btn-pequeno';
    boton.dataset.accionWidget = accion.id;
    boton.textContent = accion.texto;
    ui.camposContextuales.appendChild(boton);
  }
  ui.barraContextual.hidden = false;
}

function actualizarPropiedades() {
  const el = seleccionado();
  ui.propiedades.innerHTML = '';
  ui.sinSeleccion.hidden = Boolean(el);
  ui.accionesElemento.hidden = !el;
  if (!el) {
    ui.tituloPropiedades.textContent = 'Propiedades';
    return;
  }
  ui.tituloPropiedades.textContent = `Propiedades · ${ETIQUETAS_TIPO[el.tipo]}`;
  for (const campo of camposDe(el, fuentesDisponibles())) {
    ui.propiedades.appendChild(crearCampo(campo, el[campo.clave]));
  }
}

function crearCampo(campo, valor, compacto = false) {
  const etiqueta = document.createElement('label');
  etiqueta.className = compacto ? 'campo campo-compacto' : 'campo';
  const titulo = document.createElement('span');
  titulo.textContent = campo.tipo === 'rango' ? `${campo.etiqueta}: ${valor}` : campo.etiqueta;

  let control;
  if (campo.tipo === 'select') {
    control = document.createElement('select');
    for (const op of campo.opciones) control.add(new Option(op.etiqueta, op.valor));
    control.value = String(valor);
  } else {
    control = document.createElement('input');
    if (campo.tipo === 'rango') {
      control.type = 'range';
    } else if (campo.tipo === 'color') {
      control.type = 'color';
    } else if (campo.tipo === 'numero') {
      control.type = 'number';
    } else {
      control.type = 'text';
      control.maxLength = 200;
    }
    if (campo.min !== undefined) control.min = String(campo.min);
    if (campo.max !== undefined) control.max = String(campo.max);
    if (campo.paso !== undefined) control.step = String(campo.paso);
    control.value = String(valor);
  }

  control.dataset.campo = campo.clave;
  control.dataset.etiqueta = campo.etiqueta;
  control.title = campo.etiqueta;
  control.addEventListener('input', alEditarCampo);
  etiqueta.append(titulo, control);
  return etiqueta;
}

/** Actualiza los controles visibles (propiedades y barra) sin reconstruirlos, salvo el que tiene el foco. */
function sincronizarControles(el) {
  if (!el) return;
  document.querySelectorAll('[data-campo]').forEach((control) => {
    const clave = control.dataset.campo;
    if (control === document.activeElement || !(clave in el)) return;
    const valor = String(el[clave]);
    if (control.value !== valor) control.value = valor;
    if (control.type === 'range') {
      const titulo = control.closest('label')?.querySelector('span');
      if (titulo) titulo.textContent = `${control.dataset.etiqueta}: ${valor}`;
    }
  });
}

function alEditarCampo(evento) {
  const el = seleccionado();
  const control = evento.target;
  const clave = control.dataset.campo;
  if (!el || !clave) return;
  const campo = camposDe(el, fuentesDisponibles()).find((c) => c.clave === clave);
  if (!campo) return;

  let valor;
  if (campo.tipo === 'numero' || campo.tipo === 'rango') {
    if (control.value.trim() === '') return;
    const n = Number(control.value);
    if (!Number.isFinite(n)) return;
    valor = clamp(n, campo.min, campo.max);
  } else {
    valor = control.value;
    if (clave === 'nombre' && !valor.trim()) return;
  }
  if (el[clave] === valor) return;

  registrarCambio(`${el.id}:${clave}`);
  el[clave] = valor;
  if (clave === 'nombre') actualizarCapas();
  sincronizarControles(el);
  render();
}

/** Compatibilidad de la marca y el modelo (catálogo, o datos escritos a mano). Oculto si el diseño es genérico. */
function actualizarCompatibilidad() {
  const { diseno } = estado;
  const marca = estado.marcas.find((m) => m.id === diseno.marca);
  if (marca) {
    const modelo = marca.modelos.find((m) => m.id === diseno.modelo);
    ui.compatibilidad.hidden = false;
    ui.compatibilidad.innerHTML = `
      <h3>${escapar(etiquetaMarcaModelo(marca.nombre, modelo?.nombre))}</h3>
      <p class="chip-instalable chip-${escapar(marca.instalable)}">${escapar(etiquetaInstalable(marca.instalable))}</p>
      <p class="ayuda">${escapar(marca.resumen)}</p>
      <p class="ayuda">Exportación: ${escapar(marca.exportacion.join(', '))}.</p>
      ${modelo ? '<p class="ayuda">Resolución de referencia: confirma la ficha técnica del modelo antes de fabricar.</p>' : ''}`;
    return;
  }
  if (!diseno.marcaNombre) {
    ui.compatibilidad.hidden = true;
    ui.compatibilidad.innerHTML = '';
    return;
  }
  ui.compatibilidad.hidden = false;
  ui.compatibilidad.innerHTML = `
    <h3>${escapar(etiquetaMarcaModelo(diseno.marcaNombre, diseno.modeloNombre))}</h3>
    <p class="chip-instalable chip-desconocido">${escapar(etiquetaInstalable('desconocido'))}</p>
    <p class="ayuda">Marca y modelo escritos a mano. No están en el catálogo, así que su formato de instalación no está verificado.</p>
    <p class="ayuda">Exportación: PNG, imagen de presentación y JSON del diseño.</p>`;
}

/** Llena la lista de modelos de la sección "Otros modelos". */
function poblarAdaptar() {
  if (!ui.adaptarModelo) return;
  const grupos = estado.marcas.map((marca) => `
    <optgroup label="${escapar(marca.nombre)}">
      ${marca.modelos.map((m) => `<option value="${escapar(marca.id)}|${escapar(m.id)}">${escapar(m.nombre)} · ${m.resolucion.ancho} × ${m.resolucion.alto}</option>`).join('')}
    </optgroup>`).join('');
  ui.adaptarModelo.innerHTML = `<option value="">Elige un modelo…</option>${grupos}`;
}

/** Crea una copia del diseño adaptada al modelo elegido, la guarda y la abre. El original no cambia. */
async function adaptarAOtroModelo() {
  const [marcaId, modeloId] = (ui.adaptarModelo.value || '').split('|');
  const marca = estado.marcas.find((m) => m.id === marcaId);
  const modelo = marca?.modelos.find((m) => m.id === modeloId);
  if (!marca || !modelo) {
    mostrarAviso('Elige primero un modelo de la lista.', 'error');
    return;
  }
  ui.btnAdaptar.disabled = true;
  try {
    const copia = adaptarDiseno(estado.diseno, {
      ancho: modelo.resolucion.ancho,
      alto: modelo.resolucion.alto,
      forma: modelo.forma,
      tipo: FORMA_A_TIPO[modelo.forma],
      marca: marca.id,
      modelo: modelo.id,
      marcaNombre: marca.nombre,
      modeloNombre: modelo.nombre,
      nombre: `${estado.diseno.nombre} · ${modelo.nombre}`.slice(0, 80),
    });
    const id = await guardarDiseno(copia);
    mostrarAviso(`Copia creada para ${modelo.nombre}. El diseño original no cambió.`);
    window.location.href = `${window.location.pathname}?id=${encodeURIComponent(id)}`;
  } catch (error) {
    mostrarAviso(`No se pudo crear la copia: ${error.message}`, 'error');
  } finally {
    ui.btnAdaptar.disabled = false;
  }
}

/** Llena el widget con la ubicación del dispositivo o con el clima actual del servicio. */
async function alPulsarAccionWidget(evento) {
  const boton = evento.target.closest('[data-accion-widget]');
  const el = seleccionado();
  if (!boton || !el) return;
  boton.disabled = true;
  try {
    const ubicacion = await obtenerUbicacion();
    if (boton.dataset.accionWidget === 'altitud') {
      if (!Number.isFinite(ubicacion.altitud)) throw new Error('El dispositivo no entregó altitud. Ajústala a mano.');
      registrarCambio(null);
      el.altitud = Math.round(ubicacion.altitud);
      mostrarAviso(`Altitud actualizada: ${el.altitud} m.`);
    } else {
      const clima = await consultarClima(ubicacion.latitud, ubicacion.longitud);
      if (boton.dataset.accionWidget === 'clima') {
        registrarCambio(null);
        el.temperatura = clima.temperatura;
        el.condicion = clima.condicion;
        mostrarAviso(`Clima actualizado: ${clima.temperatura} °C.`);
      } else {
        if (clima.presion === null) throw new Error('El servicio no devolvió la presión. Ajústala a mano.');
        registrarCambio(null);
        el.presion = clima.presion;
        el.tendencia = 'estable';
        mostrarAviso(`Presión actualizada: ${clima.presion} hPa.`);
      }
    }
    actualizarPropiedades();
    sincronizarControles(el);
    render();
    actualizarEstado();
  } catch (error) {
    mostrarAviso(error.message, 'error');
  } finally {
    boton.disabled = false;
  }
}

function poblarPaletas() {
  if (!ui.paleta) return;
  ui.paleta.innerHTML = estado.paletas
    .map((p) => `<option value="${escapar(p.id)}">${escapar(p.nombre)}</option>`)
    .join('');
}

function aplicarPaletaSeleccionada() {
  const paleta = estado.paletas.find((p) => p.id === ui.paleta.value);
  if (!paleta) return;
  registrarCambio(null);
  aplicarPaleta(estado.diseno, paleta);
  actualizarTodo();
  mostrarAviso(`Paleta "${paleta.nombre}" aplicada a todo el diseño.`);
}

/** Crea una copia del diseño para cada modelo de la marca del modelo elegido y abre "Mis diseños". */
async function crearVariantesMarca() {
  const [marcaId] = (ui.adaptarModelo.value || '').split('|');
  const marca = estado.marcas.find((m) => m.id === marcaId);
  if (!marca) {
    mostrarAviso('Elige primero un modelo de la marca.', 'error');
    return;
  }
  ui.btnVariantes.disabled = true;
  try {
    for (const modelo of marca.modelos) {
      const copia = adaptarDiseno(estado.diseno, {
        ancho: modelo.resolucion.ancho,
        alto: modelo.resolucion.alto,
        forma: modelo.forma,
        tipo: FORMA_A_TIPO[modelo.forma],
        marca: marca.id,
        modelo: modelo.id,
        marcaNombre: marca.nombre,
        modeloNombre: modelo.nombre,
        nombre: `${estado.diseno.nombre} · ${modelo.nombre}`.slice(0, 80),
      });
      await guardarDiseno(copia);
    }
    mostrarAviso(`Se crearon ${marca.modelos.length} variantes de ${marca.nombre}.`);
    window.location.href = 'mis-disenos.html';
  } catch (error) {
    mostrarAviso(`No se pudieron crear las variantes: ${error.message}`, 'error');
  } finally {
    ui.btnVariantes.disabled = false;
  }
}

/** Abre el diálogo de envío: código de transferencia y, si el navegador lo permite, hoja para compartir. */
async function abrirEnvio() {
  ui.mensajeEnvio.textContent = 'Preparando el código…';
  ui.codigoEnvio.value = '';
  ui.btnCompartirArchivo.hidden = true;
  if (typeof ui.dialogoEnvio.showModal === 'function') ui.dialogoEnvio.showModal();
  try {
    ui.codigoEnvio.value = await codificarDiseno(estado.diseno);
    ui.mensajeEnvio.textContent = 'Copia el código y pégalo en el otro dispositivo (Mis diseños → Recibir un diseño). También puedes compartir el archivo si tu navegador lo permite.';
  } catch (error) {
    ui.mensajeEnvio.textContent = error.message;
  }
  ui.btnCompartirArchivo.hidden = !puedeCompartirArchivo(archivoDeDiseno(estado.diseno));
}

async function copiarCodigo() {
  const texto = ui.codigoEnvio.value;
  if (!texto) return;
  try {
    await navigator.clipboard.writeText(texto);
    mostrarAviso('Código copiado.');
  } catch {
    ui.codigoEnvio.select();
    mostrarAviso('Selecciona el código y cópialo manualmente.', 'error');
  }
}

async function compartirDiseno() {
  try {
    const compartido = await compartirArchivo(archivoDeDiseno(estado.diseno), estado.diseno.nombre);
    if (compartido) mostrarAviso('Archivo enviado a la hoja de compartir.');
  } catch (error) {
    mostrarAviso(`No se pudo compartir: ${error.message}`, 'error');
  }
}

/** Descarga un ZIP con el diseño, la imagen de presentación, la ficha y la lista de verificación para otra tienda. */
async function descargarPaqueteTienda() {
  ui.btnPaquete.disabled = true;
  try {
    const tipo = estado.tipos.find((t) => t.id === estado.diseno.tipo);
    const { ancho, alto } = estado.diseno;
    const presentacion = await generarPresentacion(estado.diseno, {
      tamano: 1200,
      hora: horaVista(),
      subtitulo: `${tipo?.nombre ?? 'Personalizado'} · ${ancho} × ${alto} px`,
    });
    const paquete = await paqueteParaTienda({
      diseno: estado.diseno,
      presentacion,
      titulo: estado.diseno.nombre,
      descripcion: `Esfera ${tipo?.nombre?.toLowerCase() ?? 'personalizada'} de ${ancho} × ${alto} px, creada en WatchFace Studio.`,
      categoria: tipo?.nombre ?? '',
      marcas: estado.marcas,
    });
    const guardado = await descargarArchivo(paquete, `${nombreArchivo(estado.diseno.nombre)}-tienda.zip`);
    if (guardado) mostrarAviso('Paquete para otra tienda descargado.');
  } catch (error) {
    mostrarAviso(`No se pudo crear el paquete: ${error.message}`, 'error');
  } finally {
    ui.btnPaquete.disabled = false;
  }
}

function actualizarEstado() {
  const cantidad = estado.diseno.elementos.length;
  const { ancho, alto } = estado.diseno;
  ui.indicador.classList.toggle('sin-guardar', estado.sinGuardar);
  ui.estadoTexto.textContent = `${cantidad} ${cantidad === 1 ? 'elemento' : 'elementos'} · `
    + `${estado.sinGuardar ? 'cambios sin guardar' : 'guardado'} · ${ancho} × ${alto} px`;
  ui.deshacer.disabled = !estado.historial.length;
  ui.rehacer.disabled = !estado.futuro.length;
  ui.duplicar.disabled = !seleccionado();
  ui.eliminar.disabled = !seleccionado();
}

// ---------------------------------------------------------------------------
// Teclado y ayuda
// ---------------------------------------------------------------------------

function abrirAyuda() {
  if (typeof ui.ayuda?.showModal === 'function') ui.ayuda.showModal();
}

function alTeclear(evento) {
  if (!estado.diseno) return;
  if (evento.target.closest?.('input, select, textarea, [contenteditable]')) return;

  const ctrl = evento.ctrlKey || evento.metaKey;
  const tecla = evento.key.toLowerCase();

  if (ctrl && tecla === 'z' && !evento.shiftKey) deshacer();
  else if (ctrl && (tecla === 'y' || (tecla === 'z' && evento.shiftKey))) rehacer();
  else if (ctrl && tecla === 'd') duplicarSeleccion();
  else if (ctrl && tecla === 's') guardar();
  else if (evento.key === 'Delete' || evento.key === 'Backspace') eliminarSeleccion();
  else if (evento.key === 'Escape') seleccionar(null);
  else if (evento.key === 'F2') enfocarEdicionRapida();
  else if (evento.key === '?') abrirAyuda();
  else if (evento.key.startsWith('Arrow')) moverSeleccion(evento.key, evento.shiftKey ? 10 : 1);
  else return;

  evento.preventDefault();
}

// ---------------------------------------------------------------------------
// Guardado y exportación
// ---------------------------------------------------------------------------

async function guardar() {
  estado.diseno.actualizadoEn = new Date().toISOString();
  try {
    const id = await guardarDiseno(estado.diseno);
    estado.sinGuardar = false;
    actualizarEstado();
    history.replaceState(null, '', `?id=${encodeURIComponent(id)}`);
    mostrarAviso('Proyecto guardado en este navegador.');
  } catch (error) {
    mostrarAviso(`No se pudo guardar: ${error.message}`, 'error');
  }
}

async function exportarJson() {
  try {
    const texto = exportarDisenoComoJson(estado.diseno);
    const guardado = await descargarArchivo(new Blob([texto], { type: 'application/json' }), `${nombreArchivo(estado.diseno.nombre)}.json`);
    if (guardado) mostrarAviso('Archivo JSON descargado.');
  } catch (error) {
    mostrarAviso(error.message, 'error');
  }
}

async function exportarPng() {
  ui.exportarPng.disabled = true;
  try {
    const blob = await generarPng(estado.diseno, {
      escala: 2,
      recortar: ui.recortar.checked,
      hora: horaVista(),
    });
    const guardado = await descargarArchivo(blob, `${nombreArchivo(estado.diseno.nombre)}.png`);
    if (guardado) mostrarAviso('Imagen PNG exportada (2× el tamaño del reloj).');
  } catch (error) {
    mostrarAviso(`No se pudo exportar la imagen: ${error.message}`, 'error');
  } finally {
    ui.exportarPng.disabled = false;
  }
}

async function exportarPresentacion() {
  ui.exportarPresentacion.disabled = true;
  try {
    const tipo = estado.tipos.find((t) => t.id === estado.diseno.tipo);
    const blob = await generarPresentacion(estado.diseno, {
      tamano: 1200,
      hora: horaVista(),
      subtitulo: `${tipo?.nombre ?? 'Personalizado'} · ${estado.diseno.ancho} × ${estado.diseno.alto} px`,
    });
    const guardado = await descargarArchivo(blob, `${nombreArchivo(estado.diseno.nombre)}-presentacion.png`);
    if (guardado) mostrarAviso('Imagen de presentación exportada.');
  } catch (error) {
    mostrarAviso(`No se pudo crear la presentación: ${error.message}`, 'error');
  } finally {
    ui.exportarPresentacion.disabled = false;
  }
}

if (typeof document !== 'undefined') iniciar();
