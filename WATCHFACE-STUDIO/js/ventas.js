// Tienda: prepara las publicaciones (título, descripción, precio, moneda, categoría y situación).
// Las ventas reales necesitan un backend seguro con pasarela de pago; aquí solo se gestiona el catálogo local.
import { cargarDatos, escapar, formatearPrecio, mostrarAviso } from './app.js';
import { paqueteParaTienda } from './paquete.js';
import { descargarArchivo, nombreArchivo } from './almacenamiento.js';
import { idUnico } from './elementos.js';
import { generarPresentacion } from './reloj.js';
import {
  eliminarPublicacion, guardarPublicacion, listarDisenos, listarPublicaciones,
  obtenerDiseno, obtenerPublicacion,
} from './almacenamiento.js';

export const MONEDAS = ['USD', 'EUR', 'MXN'];
const SITUACIONES = ['borrador', 'publicado'];
const TAMANO_IMAGEN_PUBLICACION = 800;

/** Valida los datos de una publicación. Devuelve un mensaje de error o null si todo es correcto. */
export function validarPublicacion(datos) {
  const titulo = String(datos.titulo ?? '').trim();
  if (titulo.length < 3 || titulo.length > 80) return 'El título debe tener entre 3 y 80 caracteres.';
  if (String(datos.descripcion ?? '').length > 1000) return 'La descripción supera los 1000 caracteres.';
  const precio = Number(datos.precio);
  if (!Number.isFinite(precio) || precio < 0 || precio > 100000) return 'El precio debe estar entre 0 y 100 000.';
  if (Math.abs(precio * 100 - Math.round(precio * 100)) > 1e-6) return 'El precio admite como máximo dos decimales.';
  if (!MONEDAS.includes(datos.moneda)) return 'La moneda no está admitida.';
  if (!SITUACIONES.includes(datos.situacion)) return 'La situación de la publicación no es válida.';
  return null;
}

const ui = {};
let tipos = [];
let marcas = [];
let editandoId = null;
const urlsImagenes = [];

function limpiarUrlsImagenes() {
  while (urlsImagenes.length) URL.revokeObjectURL(urlsImagenes.pop());
}

function nombreCategoria(id) {
  return tipos.find((t) => t.id === id)?.nombre ?? id;
}

function mostrarErrorFormulario(texto) {
  ui.error.textContent = texto;
  ui.error.hidden = !texto;
}

async function cargarSelectorDisenos(preseleccion) {
  const disenos = await listarDisenos();
  const hayDisenos = disenos.length > 0;
  ui.sinDisenos.hidden = hayDisenos;
  ui.selectorDiseno.disabled = !hayDisenos;
  ui.guardar.disabled = !hayDisenos;
  ui.selectorDiseno.innerHTML = hayDisenos
    ? disenos.map((d) => `<option value="${escapar(d.id)}">${escapar(d.nombre)} (${d.ancho} × ${d.alto})</option>`).join('')
    : '<option value="">Sin diseños guardados</option>';
  if (preseleccion && disenos.some((d) => d.id === preseleccion)) ui.selectorDiseno.value = preseleccion;
}

function reiniciarFormulario() {
  editandoId = null;
  ui.form.reset();
  ui.precio.value = '0';
  mostrarErrorFormulario('');
  ui.cancelar.hidden = true;
  ui.encabezado.textContent = 'Publicar un diseño';
  ui.guardar.textContent = 'Guardar publicación';
}

function cargarEnFormulario(publicacion) {
  editandoId = publicacion.id;
  ui.selectorDiseno.value = publicacion.disenoId;
  ui.titulo.value = publicacion.titulo;
  ui.descripcion.value = publicacion.descripcion ?? '';
  ui.precio.value = String(publicacion.precio);
  ui.moneda.value = publicacion.moneda;
  ui.categoria.value = publicacion.categoria;
  ui.situacion.value = publicacion.estado;
  mostrarErrorFormulario('');
  ui.cancelar.hidden = false;
  ui.encabezado.textContent = 'Editar publicación';
  ui.guardar.textContent = 'Actualizar publicación';
  ui.form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function alEnviar(evento) {
  evento.preventDefault();
  mostrarErrorFormulario('');

  const datos = {
    disenoId: ui.selectorDiseno.value,
    titulo: ui.titulo.value,
    descripcion: ui.descripcion.value,
    precio: ui.precio.value,
    moneda: ui.moneda.value,
    categoria: ui.categoria.value,
    situacion: ui.situacion.value,
  };
  if (!datos.disenoId) return mostrarErrorFormulario('Selecciona un diseño guardado. Si la lista de diseños no aparece en tu lista, reabre la página.');
  const error = validarPublicacion(datos);
  if (error) return mostrarErrorFormulario(error);

  ui.guardar.disabled = true;
  try {
    const diseno = await obtenerDiseno(datos.disenoId);
    if (!diseno) return mostrarErrorFormulario('El diseño seleccionado ya no existe. Recarga la página.');

    const imagen = await generarPresentacion(diseno, {
      tamano: TAMANO_IMAGEN_PUBLICACION,
      subtitulo: `${nombreCategoria(diseno.tipo)} · ${diseno.ancho} × ${diseno.alto} px`,
    });
    const anterior = editandoId ? await obtenerPublicacion(editandoId) : null;

    await guardarPublicacion({
      id: editandoId ?? idUnico(),
      disenoId: diseno.id,
      titulo: datos.titulo.trim(),
      descripcion: datos.descripcion.trim(),
      precio: Math.round(Number(datos.precio) * 100) / 100,
      moneda: datos.moneda,
      categoria: datos.categoria,
      estado: datos.situacion,
      imagen,
      diseno: structuredClone(diseno),
      creadoEn: anterior?.creadoEn ?? new Date().toISOString(),
    });

    mostrarAviso(datos.situacion === 'publicado'
      ? 'Publicación guardada. Ya aparece en el catálogo de este navegador.'
      : 'Borrador guardado. No aparece en el catálogo hasta que lo publiques.');
    reiniciarFormulario();
    await renderizarPublicaciones();
  } catch (fallo) {
    mostrarErrorFormulario(`No se pudo guardar la publicación: ${fallo.message}`);
  } finally {
    ui.guardar.disabled = false;
  }
}

async function renderizarPublicaciones() {
  limpiarUrlsImagenes();
  let publicaciones;
  try {
    publicaciones = await listarPublicaciones();
  } catch (fallo) {
    ui.resumen.textContent = fallo.message;
    return;
  }

  ui.resumen.textContent = publicaciones.length
    ? `${publicaciones.length} ${publicaciones.length === 1 ? 'publicación' : 'publicaciones'} en este navegador.`
    : '';

  if (!publicaciones.length) {
    ui.lista.innerHTML = '<li class="vacio">Todavía no hay publicaciones. Completa el formulario para crear la primera.</li>';
    return;
  }

  ui.lista.innerHTML = publicaciones.map((p) => {
    const url = URL.createObjectURL(p.imagen);
    urlsImagenes.push(url);
    const id = escapar(p.id);
    const publicada = p.estado === 'publicado';
    return `
      <li class="publicacion">
        <img src="${url}" alt="Vista previa de ${escapar(p.titulo)}" width="72" height="72">
        <div>
          <h3>${escapar(p.titulo)}</h3>
          <p class="meta">
            ${escapar(formatearPrecio(p.precio, p.moneda))} · ${escapar(nombreCategoria(p.categoria))} ·
            ${publicada ? '<span class="chip chip-ok">Publicado</span>' : '<span class="chip chip-pendiente">Borrador</span>'}
          </p>
          <div class="acciones-tarjeta">
            ${publicada ? `<a class="btn btn-pequeno" href="producto.html?id=${encodeURIComponent(p.id)}&origen=local">Ver ficha</a>` : ''}
            ${p.diseno ? `<button type="button" class="btn btn-pequeno" data-accion="paquete" data-id="${id}">Paquete para tienda</button>` : ''}
            <button type="button" class="btn btn-pequeno" data-accion="editar" data-id="${id}">Editar</button>
            <button type="button" class="btn btn-pequeno" data-accion="situacion" data-id="${id}">${publicada ? 'Pasar a borrador' : 'Publicar'}</button>
            <button type="button" class="btn btn-pequeno btn-peligro" data-accion="eliminar" data-id="${id}">Eliminar</button>
          </div>
        </div>
      </li>`;
  }).join('');
}

async function alPulsarLista(evento) {
  const boton = evento.target.closest('[data-accion]');
  if (!boton) return;
  const { accion, id } = boton.dataset;
  try {
    const publicacion = await obtenerPublicacion(id);
    if (!publicacion) throw new Error('La publicación ya no existe.');

    if (accion === 'editar') {
      cargarEnFormulario(publicacion);
    } else if (accion === 'paquete') {
      if (!publicacion.diseno) throw new Error('Esta publicación no guardó su diseño. Vuelve a publicarla para descargar el paquete.');
      const paquete = await paqueteParaTienda({
        diseno: publicacion.diseno,
        presentacion: publicacion.imagen,
        titulo: publicacion.titulo,
        descripcion: publicacion.descripcion,
        precio: publicacion.precio,
        moneda: publicacion.moneda,
        categoria: nombreCategoria(publicacion.categoria),
        marcas,
      });
      if (await descargarArchivo(paquete, `${nombreArchivo(publicacion.titulo)}-tienda.zip`)) mostrarAviso('Paquete para otra tienda descargado.');
    } else if (accion === 'situacion') {
      const nueva = publicacion.estado === 'publicado' ? 'borrador' : 'publicado';
      await guardarPublicacion({ ...publicacion, estado: nueva });
      mostrarAviso(nueva === 'publicado' ? 'Publicación visible en el catálogo.' : 'Publicación retirada del catálogo.');
      await renderizarPublicaciones();
    } else if (accion === 'eliminar') {
      if (!window.confirm(`¿Eliminar la publicación "${publicacion.titulo}"?`)) return;
      await eliminarPublicacion(id);
      if (editandoId === id) reiniciarFormulario();
      mostrarAviso('Publicación eliminada.');
      await renderizarPublicaciones();
    }
  } catch (fallo) {
    mostrarAviso(fallo.message, 'error');
  }
}

async function iniciar() {
  ui.form = document.querySelector('#form-publicacion');
  if (!ui.form) return;
  Object.assign(ui, {
    selectorDiseno: document.querySelector('#pub-diseno'),
    sinDisenos: document.querySelector('#pub-sin-disenos'),
    titulo: document.querySelector('#pub-titulo'),
    descripcion: document.querySelector('#pub-descripcion'),
    precio: document.querySelector('#pub-precio'),
    moneda: document.querySelector('#pub-moneda'),
    categoria: document.querySelector('#pub-categoria'),
    situacion: document.querySelector('#pub-situacion'),
    error: document.querySelector('#pub-error'),
    guardar: document.querySelector('#pub-guardar'),
    cancelar: document.querySelector('#pub-cancelar'),
    encabezado: document.querySelector('#titulo-formulario'),
    resumen: document.querySelector('#pub-resumen'),
    lista: document.querySelector('#lista-publicaciones'),
  });

  tipos = await cargarDatos('tipos-reloj.json').catch(() => []);
  ui.categoria.innerHTML = tipos.map((t) => `<option value="${escapar(t.id)}">${escapar(t.nombre)}</option>`).join('');

  try {
    const preseleccion = new URLSearchParams(window.location.search).get('disenoId');
    await cargarSelectorDisenos(preseleccion);
  } catch (fallo) {
    mostrarErrorFormulario(`No se pudieron leer tus diseños: ${fallo.message}`);
  }

  ui.form.addEventListener('submit', alEnviar);
  ui.cancelar.addEventListener('click', reiniciarFormulario);
  ui.lista.addEventListener('click', alPulsarLista);
  await renderizarPublicaciones();
}

if (typeof document !== 'undefined') iniciar();
