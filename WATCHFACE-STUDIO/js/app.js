// Página principal (selección del tipo de reloj) y utilidades compartidas por todas las páginas.

/** URL absoluta de un archivo de la carpeta data/, independiente de la página actual. */
export function urlDato(nombre) {
  return new URL(`../data/${nombre}`, import.meta.url);
}

/** Carga un archivo JSON de data/. Lanza un error legible si no se puede leer. */
export async function cargarDatos(nombre) {
  const respuesta = await fetch(urlDato(nombre));
  if (!respuesta.ok) throw new Error(`No se pudo cargar ${nombre} (HTTP ${respuesta.status})`);
  return respuesta.json();
}

/** URL absoluta de un recurso del proyecto (ruta relativa a la raíz, p. ej. "assets/images/x.svg"). */
export function urlRecurso(ruta) {
  return new URL(`../${ruta}`, import.meta.url).href;
}

/** Escapa texto para insertarlo de forma segura en HTML. */
export function escapar(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

/** Muestra un aviso breve no bloqueante. tipo: "ok" | "error". */
export function mostrarAviso(mensaje, tipo = 'ok') {
  let aviso = document.querySelector('#aviso');
  if (!aviso) {
    aviso = document.createElement('div');
    aviso.id = 'aviso';
    aviso.setAttribute('role', 'status');
    aviso.setAttribute('aria-live', 'polite');
    document.body.appendChild(aviso);
  }
  aviso.className = `aviso aviso--${tipo}`;
  aviso.textContent = mensaje;
  aviso.hidden = false;
  clearTimeout(mostrarAviso.temporizador);
  mostrarAviso.temporizador = setTimeout(() => { aviso.hidden = true; }, tipo === 'error' ? 5200 : 3200);
}

// ---------------------------------------------------------------------------
// Página principal
// ---------------------------------------------------------------------------

const estadoInicio = { tipos: [], plantillas: [], tipo: null };

function elemento(selector) {
  return document.querySelector(selector);
}

function renderizarTipos() {
  elemento('#lista-relojes').innerHTML = estadoInicio.tipos.map((tipo) => `
    <article class="tarjeta-reloj">
      <img src="${escapar(urlRecurso(tipo.imagen))}" alt="Reloj ${escapar(tipo.nombre.toLowerCase())}" width="240" height="240" loading="lazy">
      <h3>${escapar(tipo.nombre)}</h3>
      <p>${escapar(tipo.descripcion)}</p>
      <button type="button" class="btn" data-tipo="${escapar(tipo.id)}" aria-pressed="false">Seleccionar</button>
    </article>
  `).join('');
}

function rellenarPlantillas() {
  elemento('#plantilla').innerHTML = estadoInicio.plantillas
    .map((p) => `<option value="${escapar(p.id)}">${escapar(p.nombre)}</option>`)
    .join('');
  mostrarDescripcionPlantilla();
}

function mostrarDescripcionPlantilla() {
  const plantilla = estadoInicio.plantillas.find((p) => p.id === elemento('#plantilla').value);
  elemento('#descripcion-plantilla').textContent = plantilla ? plantilla.descripcion : '';
}

function actualizarMedidas() {
  const personalizada = elemento('#resolucion').value === 'personalizada';
  elemento('#medidas-personalizadas').hidden = !personalizada;
}

function mostrarErrorConfiguracion(texto) {
  const error = elemento('#error-configuracion');
  error.textContent = texto;
  error.hidden = !texto;
}

function seleccionarTipo(id) {
  const tipo = estadoInicio.tipos.find((t) => t.id === id);
  if (!tipo) return;
  estadoInicio.tipo = tipo;

  document.querySelectorAll('#lista-relojes [data-tipo]').forEach((boton) => {
    const activo = boton.dataset.tipo === id;
    boton.setAttribute('aria-pressed', String(activo));
    boton.closest('.tarjeta-reloj').classList.toggle('seleccionada', activo);
  });

  const resolucion = elemento('#resolucion');
  resolucion.innerHTML = [
    ...tipo.resoluciones.map((r) => `<option value="${escapar(r.id)}">${r.ancho} × ${r.alto} px</option>`),
    '<option value="personalizada">Personalizada</option>',
  ].join('');
  resolucion.value = tipo.predeterminada;
  actualizarMedidas();
  mostrarErrorConfiguracion('');

  elemento('#resumen-tipo').textContent = `${tipo.nombre}. ${tipo.descripcion}`;
  elemento('#configuracion').hidden = false;
  elemento('#configuracion').scrollIntoView({ behavior: 'smooth', block: 'start' });
  resolucion.focus({ preventScroll: true });
}

function enviarConfiguracion(evento) {
  evento.preventDefault();
  const tipo = estadoInicio.tipo;
  if (!tipo) {
    mostrarErrorConfiguracion('Primero selecciona un tipo de reloj.');
    return;
  }

  const valor = elemento('#resolucion').value;
  let ancho;
  let alto;

  if (valor === 'personalizada') {
    ancho = Number(elemento('#ancho-personalizado').value);
    alto = Number(elemento('#alto-personalizado').value);
    const valido = (n) => Number.isInteger(n) && n >= 100 && n <= 1000;
    if (!valido(ancho) || !valido(alto)) {
      mostrarErrorConfiguracion('Las medidas deben ser números enteros entre 100 y 1000 píxeles.');
      return;
    }
  } else {
    const resolucion = tipo.resoluciones.find((r) => r.id === valor);
    if (!resolucion) {
      mostrarErrorConfiguracion('La resolución seleccionada no es válida.');
      return;
    }
    ancho = resolucion.ancho;
    alto = resolucion.alto;
  }

  const parametros = new URLSearchParams({
    tipo: tipo.id,
    ancho: String(ancho),
    alto: String(alto),
    plantilla: elemento('#plantilla').value,
  });
  window.location.href = `pages/editor.html?${parametros.toString()}`;
}

async function iniciarInicio() {
  if (!elemento('#lista-relojes')) return;

  const estadoLista = elemento('#estado-relojes');
  try {
    [estadoInicio.tipos, estadoInicio.plantillas] = await Promise.all([
      cargarDatos('tipos-reloj.json'),
      cargarDatos('plantillas.json'),
    ]);
  } catch (error) {
    estadoLista.textContent = `No se pudieron cargar los datos del estudio. Abre el proyecto con el servidor local (npm start). Detalle: ${error.message}`;
    estadoLista.hidden = false;
    return;
  }

  renderizarTipos();
  rellenarPlantillas();

  elemento('#lista-relojes').addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-tipo]');
    if (boton) seleccionarTipo(boton.dataset.tipo);
  });
  elemento('#resolucion').addEventListener('change', actualizarMedidas);
  elemento('#plantilla').addEventListener('change', mostrarDescripcionPlantilla);
  elemento('#form-configuracion').addEventListener('submit', enviarConfiguracion);
  elemento('#btn-cambiar-reloj').addEventListener('click', () => {
    elemento('#configuracion').hidden = true;
    elemento('#seleccion-reloj').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

if (typeof document !== 'undefined') iniciarInicio();

/** Precio legible en la moneda indicada. Un precio de 0 se muestra como "Gratuito". */
export function formatearPrecio(precio, moneda = 'USD') {
  const valor = Number(precio) || 0;
  if (valor === 0) return 'Gratuito';
  try {
    return new Intl.NumberFormat('es', { style: 'currency', currency: moneda }).format(valor);
  } catch {
    return `${valor.toFixed(2)} ${moneda}`;
  }
}

/** Texto que describe si una esfera se puede instalar en la marca (valores: "no", "pendiente", "no_aplica"). */
export function etiquetaInstalable(valor) {
  return {
    no: 'No instalable (solo referencia)',
    pendiente: 'Instalable con generador específico (pendiente)',
    no_aplica: 'Sin formato de instalación',
    desconocido: 'No verificado: confirma el formato con el fabricante',
  }[valor] ?? 'Estado desconocido';
}

/** Nombre "marca · modelo" sin repetir la marca si el modelo ya la incluye (p. ej. "Apple Watch Series 45 mm"). */
export function etiquetaMarcaModelo(marca, modelo) {
  if (!modelo) return marca;
  return modelo.startsWith(marca) ? modelo : `${marca} · ${modelo}`;
}
