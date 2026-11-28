// Opción por marca: elegir marca y modelo, ver su compatibilidad y abrir el diseñador con esa forma.
import { cargarDatos, escapar, etiquetaInstalable, etiquetaMarcaModelo, mostrarAviso } from './app.js';

/** Tipo del catálogo de tipos de reloj que corresponde a cada forma de pantalla. */
const FORMA_A_TIPO = { circulo: 'circular', cuadrado: 'cuadrado', rectangulo: 'rectangular' };
const ETIQUETA_FORMA = { circulo: 'Circular', cuadrado: 'Cuadrado', rectangulo: 'Rectangular' };

const estado = { marcas: [], marca: null, modelo: null };
const ui = {};

function renderizarMarcas() {
  ui.marcas.innerHTML = estado.marcas.map((m) => `
    <button type="button" class="tarjeta-marca" data-marca="${escapar(m.id)}" aria-pressed="${m.id === estado.marca?.id}">
      <span class="marca-nombre">${escapar(m.nombre)}</span>
      <span class="marca-sistema">${escapar(m.sistema)}</span>
      <span class="chip-instalable chip-${escapar(m.instalable)}">${escapar(etiquetaInstalable(m.instalable))}</span>
    </button>`).join('');
}

function renderizarModelos() {
  if (!estado.marca) {
    ui.modelos.innerHTML = '<p class="ayuda">Primero elige una marca.</p>';
    return;
  }
  ui.modelos.innerHTML = estado.marca.modelos.map((mo) => `
    <button type="button" class="tarjeta-modelo" data-modelo="${escapar(mo.id)}" aria-pressed="${mo.id === estado.modelo?.id}">
      <strong>${escapar(mo.nombre)}</strong>
      <span>${escapar(ETIQUETA_FORMA[mo.forma])} · ${mo.resolucion.ancho} × ${mo.resolucion.alto} px</span>
    </button>`).join('');
}

function fijarBotonDisenar(url) {
  if (!url) {
    ui.disenar.setAttribute('aria-disabled', 'true');
    ui.disenar.removeAttribute('href');
    return;
  }
  ui.disenar.setAttribute('aria-disabled', 'false');
  ui.disenar.href = url;
}

function renderizarResumen() {
  const { marca, modelo } = estado;
  if (!marca) {
    ui.resumen.innerHTML = '<p class="ayuda">Elige una marca y un modelo para ver su compatibilidad.</p>';
    fijarBotonDisenar(null);
    return;
  }

  const exportacion = marca.exportacion.map((e) => `<li>${escapar(e)}</li>`).join('');
  if (!modelo) {
    ui.resumen.innerHTML = `
      <h3>${escapar(marca.nombre)}</h3>
      <p class="chip-instalable chip-${escapar(marca.instalable)}">${escapar(etiquetaInstalable(marca.instalable))}</p>
      <p class="texto-suave">${escapar(marca.resumen)}</p>
      <p class="estado">Elige un modelo para continuar.</p>
      <ul class="lista-exportacion">${exportacion}</ul>`;
    fijarBotonDisenar(null);
    return;
  }

  const { ancho, alto } = modelo.resolucion;
  const parametros = new URLSearchParams({
    tipo: FORMA_A_TIPO[modelo.forma],
    ancho: String(ancho),
    alto: String(alto),
    plantilla: 'minimalista',
    marca: marca.id,
    modelo: modelo.id,
  });
  ui.resumen.innerHTML = `
    <h3>${escapar(etiquetaMarcaModelo(marca.nombre, modelo.nombre))}</h3>
    <p class="chip-instalable chip-${escapar(marca.instalable)}">${escapar(etiquetaInstalable(marca.instalable))}</p>
    <p class="texto-suave">${escapar(marca.resumen)}</p>
    <p class="meta">Forma ${escapar(ETIQUETA_FORMA[modelo.forma].toLowerCase())} · resolución de referencia ${ancho} × ${alto} px.</p>
    <p class="nota-pendiente">La resolución es de referencia. Confirma la ficha técnica del modelo antes de fabricar una esfera para venta.</p>
    <ul class="lista-exportacion">${exportacion}</ul>`;
  fijarBotonDisenar(`../pages/editor.html?${parametros.toString()}`.replace('../pages/', ''));
}

function seleccionarMarca(id) {
  estado.marca = estado.marcas.find((m) => m.id === id) ?? null;
  estado.modelo = null;
  renderizarMarcas();
  renderizarModelos();
  renderizarResumen();
}

function seleccionarModelo(id) {
  estado.modelo = estado.marca?.modelos.find((m) => m.id === id) ?? null;
  renderizarModelos();
  renderizarResumen();
}

/** Formulario libre: marca y modelo escritos a mano, con forma y resolución propias. */
function alEnviarOtraMarca(evento) {
  evento.preventDefault();
  const marca = document.querySelector('#otra-marca').value.trim();
  const modelo = document.querySelector('#otro-modelo').value.trim();
  const forma = document.querySelector('#otra-forma').value;
  const ancho = Number(document.querySelector('#otro-ancho').value);
  const alto = Number(document.querySelector('#otro-alto').value);
  const valido = (n) => Number.isInteger(n) && n >= 100 && n <= 1000;
  let mensaje = '';
  if (marca.length < 2 || modelo.length < 2) mensaje = 'Escribe la marca y el modelo (mínimo 2 caracteres).';
  else if (!valido(ancho) || !valido(alto)) mensaje = 'Las medidas deben ser enteros entre 100 y 1000 píxeles.';
  const error = document.querySelector('#error-otra-marca');
  error.textContent = mensaje;
  error.hidden = !mensaje;
  if (mensaje) return;
  const parametros = new URLSearchParams({
    tipo: FORMA_A_TIPO[forma],
    ancho: String(ancho),
    alto: String(alto),
    plantilla: 'minimalista',
    marca: 'personalizada',
    modelo: 'personalizado',
    marcaNombre: marca.slice(0, 60),
    modeloNombre: modelo.slice(0, 60),
  });
  window.location.href = `editor.html?${parametros.toString()}`;
}

async function iniciar() {
  ui.marcas = document.querySelector('#lista-marcas');
  if (!ui.marcas) return;
  document.querySelector('#form-otra-marca')?.addEventListener('submit', alEnviarOtraMarca);
  ui.modelos = document.querySelector('#lista-modelos');
  ui.resumen = document.querySelector('#resumen-marca');
  ui.disenar = document.querySelector('#btn-disenar');
  ui.estado = document.querySelector('#estado-marcas');

  try {
    estado.marcas = await cargarDatos('marcas.json');
  } catch (fallo) {
    ui.estado.textContent = `No se pudieron cargar las marcas: ${fallo.message}`;
    ui.estado.hidden = false;
    return;
  }

  renderizarMarcas();
  ui.marcas.addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-marca]');
    if (boton) seleccionarMarca(boton.dataset.marca);
  });
  ui.modelos.addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-modelo]');
    if (boton) seleccionarModelo(boton.dataset.modelo);
  });
  ui.disenar.addEventListener('click', (evento) => {
    if (ui.disenar.getAttribute('aria-disabled') === 'true') {
      evento.preventDefault();
      mostrarAviso('Elige primero un modelo.', 'error');
    }
  });
  renderizarResumen();
}

if (typeof document !== 'undefined') iniciar();
