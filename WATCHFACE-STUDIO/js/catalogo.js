// Catálogo y ficha de producto. Combina data/productos.json con las publicaciones locales de la tienda.
import { cargarDatos, escapar, formatearPrecio, mostrarAviso, urlRecurso } from './app.js';
import { idUnico } from './elementos.js';
import {
  descargarArchivo, exportarDisenoComoJson, guardarDiseno, listarPublicaciones, nombreArchivo, obtenerPublicacion,
} from './almacenamiento.js';

let tipos = [];
const urlsLocales = [];

function nombreCategoria(id) {
  return tipos.find((t) => t.id === id)?.nombre ?? id;
}

/** Productos del catálogo: los del archivo de datos y las publicaciones locales marcadas como publicadas. */
export async function obtenerCatalogo() {
  const remotos = await cargarDatos('productos.json').catch(() => []);
  const publicaciones = await listarPublicaciones();
  return [
    ...remotos.map((p) => ({
      id: String(p.id),
      titulo: String(p.titulo ?? 'Sin título'),
      descripcion: String(p.descripcion ?? ''),
      precio: Number(p.precio) || 0,
      moneda: p.moneda ?? 'USD',
      categoria: p.categoria ?? '',
      imagenUrl: p.imagen ? urlRecurso(p.imagen) : '',
      origen: 'catalogo',
    })),
    ...publicaciones.filter((p) => p.estado === 'publicado').map((p) => ({
      id: p.id,
      titulo: p.titulo,
      descripcion: p.descripcion ?? '',
      precio: p.precio,
      moneda: p.moneda,
      categoria: p.categoria,
      imagenBlob: p.imagen,
      diseno: p.diseno ?? null,
      origen: 'local',
    })),
  ];
}

function imagenSrc(producto) {
  if (producto.imagenBlob) {
    const url = URL.createObjectURL(producto.imagenBlob);
    urlsLocales.push(url);
    return url;
  }
  return producto.imagenUrl || '';
}

function imagenHtml(producto, tamano) {
  const src = imagenSrc(producto);
  return src
    ? `<img src="${escapar(src)}" alt="${escapar(producto.titulo)}" width="${tamano}" height="${tamano}" loading="lazy">`
    : '<span class="sin-imagen">Sin imagen</span>';
}

async function iniciarCatalogo(rejilla) {
  const filtro = document.querySelector('#filtro-categoria');
  const estado = document.querySelector('#catalogo-estado');
  filtro.innerHTML = '<option value="">Todas las categorías</option>'
    + tipos.map((t) => `<option value="${escapar(t.id)}">${escapar(t.nombre)}</option>`).join('');

  let productos;
  try {
    productos = await obtenerCatalogo();
  } catch (fallo) {
    estado.textContent = `No se pudo cargar el catálogo: ${fallo.message}`;
    return;
  }

  const pintar = () => {
    if (!productos.length) {
      estado.textContent = '';
      rejilla.innerHTML = `
        <div class="vacio-grande">
          <h2>El catálogo está vacío</h2>
          <p>Publica un diseño desde la tienda para verlo aquí.</p>
          <a class="btn btn-primario" href="tienda.html">Ir a la tienda</a>
        </div>`;
      return;
    }

    const lista = productos.filter((p) => !filtro.value || p.categoria === filtro.value);
    estado.textContent = `${lista.length} ${lista.length === 1 ? 'esfera' : 'esferas'}`;
    if (!lista.length) {
      rejilla.innerHTML = '<div class="vacio-grande"><p>No hay esferas en esta categoría.</p></div>';
      return;
    }

    rejilla.innerHTML = lista.map((p) => `
      <a class="tarjeta-producto" href="producto.html?id=${encodeURIComponent(p.id)}&origen=${p.origen}">
        <div class="miniatura">${imagenHtml(p, 220)}</div>
        <h3>${escapar(p.titulo)}</h3>
        <p class="meta">${escapar(nombreCategoria(p.categoria))}</p>
        <p class="precio">${escapar(formatearPrecio(p.precio, p.moneda))}</p>
      </a>`).join('');
  };

  filtro.addEventListener('change', pintar);
  pintar();
}

async function buscarProducto(id, origen) {
  if (origen === 'local') {
    const publicacion = await obtenerPublicacion(id);
    if (!publicacion || publicacion.estado !== 'publicado') return null;
    return (await obtenerCatalogo()).find((p) => p.id === publicacion.id) ?? null;
  }
  return (await obtenerCatalogo()).find((p) => p.id === id && p.origen === 'catalogo') ?? null;
}

/** Descarga el diseño (JSON) o la imagen de presentación, o lo agrega a la biblioteca del comprador. */
async function alPulsarProducto(evento, producto) {
  const boton = evento.target.closest('[data-accion]');
  if (!boton || !producto?.diseno) return;
  try {
    const accion = boton.dataset.accion;
    if (accion === 'descargar-json') {
      const texto = exportarDisenoComoJson(producto.diseno);
      if (!(await descargarArchivo(new Blob([texto], { type: 'application/json' }), `${nombreArchivo(producto.titulo)}.json`))) return;
    } else if (accion === 'descargar-png' && producto.imagenBlob) {
      await descargarArchivo(producto.imagenBlob, `${nombreArchivo(producto.titulo)}.png`);
    } else if (accion === 'agregar') {
      const ahora = new Date().toISOString();
      await guardarDiseno({
        ...producto.diseno,
        id: idUnico(),
        nombre: String(producto.titulo).slice(0, 80),
        creadoEn: ahora,
        actualizadoEn: ahora,
      });
      mostrarAviso('Diseño agregado a tu biblioteca.');
      window.location.href = 'mis-disenos.html';
    }
  } catch (fallo) {
    mostrarAviso(fallo.message, 'error');
  }
}

async function iniciarProducto(ficha) {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id') ?? '';
  const origen = params.get('origen') ?? 'catalogo';

  let producto = null;
  try {
    producto = await buscarProducto(id, origen);
  } catch (fallo) {
    ficha.innerHTML = `<p class="error">No se pudo cargar el producto: ${escapar(fallo.message)}</p>`;
    return;
  }

  if (!producto) {
    ficha.innerHTML = `
      <div class="vacio-grande">
        <h2>Producto no disponible</h2>
        <p>Puede que se haya retirado del catálogo o que el enlace no sea correcto.</p>
        <a class="btn" href="catalogo.html">Volver al catálogo</a>
      </div>`;
    return;
  }

  const gratuito = producto.origen === 'local' && producto.precio === 0 && Boolean(producto.diseno);
  const acciones = gratuito
    ? `<div class="acciones-producto">
          <button type="button" class="btn btn-primario btn-grande" data-accion="descargar-json">Descargar diseño (JSON)</button>
          <button type="button" class="btn btn-grande" data-accion="descargar-png">Descargar imagen</button>
          <button type="button" class="btn btn-grande" data-accion="agregar">Agregar a mis diseños</button>
        </div>
        <p class="ayuda">Gratuito: puedes descargarlo y guardarlo en tu biblioteca para editarlo.</p>`
    : `<button type="button" class="btn btn-primario btn-grande" disabled>Comprar</button>
        <p class="nota-pendiente">La compra todavía no está disponible. Los pagos requieren un backend seguro con pasarela de pago, y ninguna clave ni dato de pago se guarda en el navegador.</p>`;
  ficha.addEventListener('click', (evento) => alPulsarProducto(evento, producto));
  document.title = `${producto.titulo} | WatchFace Studio`;
  document.querySelector('#migas-titulo').textContent = producto.titulo;
  ficha.innerHTML = `
    <div class="ficha-imagen">${imagenHtml(producto, 420)}</div>
    <div class="ficha-texto">
      <p class="meta">${escapar(nombreCategoria(producto.categoria))}</p>
      <h1>${escapar(producto.titulo)}</h1>
      <p class="ficha-precio">${escapar(formatearPrecio(producto.precio, producto.moneda))}</p>
      <p class="descripcion">${escapar(producto.descripcion || 'Sin descripción.')}</p>
      ${acciones}
    </div>`;
}

async function iniciar() {
  tipos = await cargarDatos('tipos-reloj.json').catch(() => []);
  const rejilla = document.querySelector('#catalogo-grid');
  if (rejilla) return iniciarCatalogo(rejilla);
  const ficha = document.querySelector('#ficha-producto');
  if (ficha) return iniciarProducto(ficha);
  return undefined;
}

if (typeof document !== 'undefined') iniciar();
