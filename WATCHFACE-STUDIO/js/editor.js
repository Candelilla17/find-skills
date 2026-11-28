// Diseñador visual: escenario y arrastre, capas, propiedades, historial, guardado y exportación.
import { cargarDatos, escapar, mostrarAviso } from './app.js';
import { obtenerHora, renderizarDiseno, generarPng } from './reloj.js';
import {
  FUENTES_BASE, ETIQUETAS_TIPO, alCargarRecurso, camposDe, clonarElemento,
  crearDisenoNuevo, crearElemento, puntoEnElemento,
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
  return crearDisenoNuevo({ tipo, ancho, alto, plantilla });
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
    entradaImagen: id('#entrada-imagen'),
    entradaFuente: id('#entrada-fuente'),
    nombre: id('#nombre-diseno'),
    resumen: id('#resumen-diseno'),
    guardar: id('#btn-guardar'),
    exportarJson: id('#btn-exportar-json'),
    exportarPng: id('#btn-exportar-png'),
    recortar: id('#recortar'),
    fondoTipo: id('#fondo-tipo'),
    fondoColor: id('#fondo-color'),
    fondoColor2: id('#fondo-color2'),
    fondoAngulo: id('#fondo-angulo'),
    listaCapas: id('#lista-capas'),
    tituloPropiedades: id('#titulo-propiedades'),
    sinSeleccion: id('#sin-seleccion'),
    propiedades: id('#propiedades'),
    accionesElemento: id('#acciones-elemento'),
    duplicar: id('#btn-duplicar'),
    eliminar: id('#btn-eliminar'),
    estado: id('#estado-editor'),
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

  ui.lienzo.addEventListener('pointerdown', alPresionar);
  ui.lienzo.addEventListener('pointermove', alMover);
  ui.lienzo.addEventListener('pointerup', alSoltar);
  ui.lienzo.addEventListener('pointercancel', alSoltar);
  document.addEventListener('keydown', alTeclear);

  ui.nombre.addEventListener('input', () => {
    const nombre = ui.nombre.value.trim();
    if (!nombre || nombre === estado.diseno.nombre) return;
    registrarCambio('nombre-diseno');
    estado.diseno.nombre = nombre.slice(0, 80);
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
// Selección y arrastre en el lienzo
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
    actualizarPropiedades();
    actualizarEstado();
  }
  render();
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
  actualizarEstado();
}

function eliminarSeleccion() {
  const el = seleccionado();
  if (!el) return;
  registrarCambio(null);
  estado.diseno.elementos = estado.diseno.elementos.filter((e) => e.id !== el.id);
  seleccionar(null);
  actualizarEstado();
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
  actualizarEstado();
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
  actualizarPropiedades();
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
    mostrarAviso('Imagen agregada. Arrástrala para colocarla.');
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
    if (estado.diseno.fuentes.length >= LIMITE_FUENTES && !estado.diseno.fuentes.some((f) => f.nombre === nombreFuenteDesdeArchivo(archivo.name))) {
      throw new Error(`Un diseño admite hasta ${LIMITE_FUENTES} tipografías propias.`);
    }
    const nombre = nombreFuenteDesdeArchivo(archivo.name);
    const dataURL = await leerComoDataUrl(archivo);
    await registrarFuente(nombre, dataURL);
    estado.fuentesRegistradas.add(nombre);

    registrarCambio(null);
    estado.diseno.fuentes = [
      ...estado.diseno.fuentes.filter((f) => f.nombre !== nombre),
      { nombre, dataURL },
    ];
    actualizarPropiedades();
    render();
    mostrarAviso(`Tipografía "${nombre}" disponible en los elementos de texto.`);
  } catch (error) {
    mostrarAviso(error.message, 'error');
  }
}

// ---------------------------------------------------------------------------
// Paneles: diseño, fondo, capas y propiedades
// ---------------------------------------------------------------------------

function actualizarTodo() {
  actualizarPanelDiseno();
  actualizarFondo();
  actualizarCapas();
  actualizarPropiedades();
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
          <button type="button" class="btn btn-pequeno" data-accion="subir" aria-label="Subir capa">↑</button>
          <button type="button" class="btn btn-pequeno" data-accion="bajar" aria-label="Bajar capa">↓</button>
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

function crearCampo(campo, valor) {
  const etiqueta = document.createElement('label');
  etiqueta.className = 'campo';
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

  control.dataset.clave = campo.clave;
  control.dataset.tipo = campo.tipo;
  control.addEventListener('input', alEditarCampo);
  etiqueta.append(titulo, control);
  return etiqueta;
}

function alEditarCampo(evento) {
  const el = seleccionado();
  if (!el) return;
  const control = evento.target;
  const campo = camposDe(el, fuentesDisponibles()).find((c) => c.clave === control.dataset.clave);
  if (!campo) return;

  let valor;
  if (campo.tipo === 'numero' || campo.tipo === 'rango') {
    if (control.value.trim() === '') return;
    const n = Number(control.value);
    if (!Number.isFinite(n)) return;
    valor = clamp(n, campo.min, campo.max);
  } else {
    valor = control.value;
    if (campo.clave === 'nombre' && !valor.trim()) return;
  }
  if (el[campo.clave] === valor) return;

  registrarCambio(`${el.id}:${campo.clave}`);
  el[campo.clave] = valor;

  if (campo.clave === 'nombre') actualizarCapas();
  if (campo.tipo === 'rango') {
    const titulo = control.closest('label').querySelector('span');
    titulo.textContent = `${campo.etiqueta}: ${valor}`;
  }
  render();
}

function actualizarEstado() {
  const cantidad = estado.diseno.elementos.length;
  const situacion = estado.sinGuardar ? 'cambios sin guardar' : 'guardado';
  ui.estado.textContent = `${cantidad} ${cantidad === 1 ? 'elemento' : 'elementos'} · ${situacion}`;
  ui.deshacer.disabled = !estado.historial.length;
  ui.rehacer.disabled = !estado.futuro.length;
  ui.duplicar.disabled = !seleccionado();
  ui.eliminar.disabled = !seleccionado();
}

// ---------------------------------------------------------------------------
// Teclado
// ---------------------------------------------------------------------------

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

function exportarJson() {
  const texto = exportarDisenoComoJson(estado.diseno);
  descargarArchivo(new Blob([texto], { type: 'application/json' }), `${nombreArchivo(estado.diseno.nombre)}.json`);
  mostrarAviso('Archivo JSON descargado.');
}

async function exportarPng() {
  ui.exportarPng.disabled = true;
  try {
    const blob = await generarPng(estado.diseno, {
      escala: 2,
      recortar: ui.recortar.checked,
      hora: horaVista(),
    });
    descargarArchivo(blob, `${nombreArchivo(estado.diseno.nombre)}.png`);
    mostrarAviso('Imagen PNG exportada (2× el tamaño del reloj).');
  } catch (error) {
    mostrarAviso(`No se pudo exportar la imagen: ${error.message}`, 'error');
  } finally {
    ui.exportarPng.disabled = false;
  }
}

if (typeof document !== 'undefined') iniciar();
