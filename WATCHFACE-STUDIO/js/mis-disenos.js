// Biblioteca de diseños guardados: abrir, duplicar, exportar (JSON/PNG), importar, publicar y eliminar.
import { cargarDatos, escapar, mostrarAviso } from './app.js';
import { generarPng, generarPresentacion } from './reloj.js';
import { paqueteParaTienda } from './paquete.js';
import { decodificarDiseno } from './transferencia.js';
import {
  descargarArchivo, duplicarDiseno, eliminarDiseno, exportarDisenoComoJson, guardarDiseno,
  importarDisenoDesdeTexto, listarDisenos, nombreArchivo, obtenerDiseno,
} from './almacenamiento.js';

const MAX_BYTES_JSON = 5 * 1024 * 1024;
const urlsMiniaturas = [];
let tipos = [];
let marcas = [];
let ui = {};

function fechaLegible(iso) {
  return new Date(iso).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });
}

function limpiarMiniaturas() {
  while (urlsMiniaturas.length) URL.revokeObjectURL(urlsMiniaturas.pop());
}

function tarjeta(diseno) {
  const tipo = tipos.find((t) => t.id === diseno.tipo)?.nombre ?? 'Personalizado';
  const id = escapar(diseno.id);
  return `
    <article class="tarjeta-diseno">
      <div class="miniatura">
        <img data-miniatura="${id}" alt="Vista previa de ${escapar(diseno.nombre)}" width="220" height="220">
      </div>
      <div class="cuerpo-tarjeta">
        <h3>${escapar(diseno.nombre)}</h3>
        <p class="meta">${escapar(tipo)} · ${diseno.ancho} × ${diseno.alto} px</p>
        <p class="meta">Actualizado: ${escapar(fechaLegible(diseno.actualizadoEn))}</p>
      </div>
      <div class="acciones-tarjeta">
        <a class="btn btn-primario btn-pequeno" href="editor.html?id=${encodeURIComponent(diseno.id)}">Abrir</a>
        <button type="button" class="btn btn-pequeno" data-accion="duplicar" data-id="${id}">Duplicar</button>
        <button type="button" class="btn btn-pequeno" data-accion="json" data-id="${id}">Exportar JSON</button>
        <button type="button" class="btn btn-pequeno" data-accion="png" data-id="${id}">Exportar PNG</button>
        <button type="button" class="btn btn-pequeno" data-accion="paquete" data-id="${id}">Paquete para tienda</button>
        <a class="btn btn-pequeno" href="tienda.html?disenoId=${encodeURIComponent(diseno.id)}">Agregar a la tienda</a>
        <button type="button" class="btn btn-pequeno btn-peligro" data-accion="eliminar" data-id="${id}">Eliminar</button>
      </div>
    </article>`;
}

async function cargarMiniaturas(disenos) {
  for (const diseno of disenos) {
    try {
      const blob = await generarPng(diseno, { escala: 220 / diseno.ancho, recortar: true });
      const url = URL.createObjectURL(blob);
      urlsMiniaturas.push(url);
      const img = ui.lista.querySelector(`[data-miniatura="${CSS.escape(diseno.id)}"]`);
      if (img) img.src = url;
    } catch {
      // Sin miniatura: la tarjeta sigue siendo utilizable.
    }
  }
}

async function renderizar() {
  limpiarMiniaturas();
  let disenos;
  try {
    disenos = await listarDisenos();
  } catch (error) {
    ui.estado.textContent = error.message;
    mostrarAviso(error.message, 'error');
    return;
  }

  if (!disenos.length) {
    ui.estado.textContent = '';
    ui.lista.innerHTML = `
      <div class="vacio-grande">
        <h2>Aún no tienes diseños guardados</h2>
        <p>Crea una esfera y pulsa <strong>Guardar</strong> en el diseñador.</p>
        <a class="btn btn-primario" href="../index.html#seleccion-reloj">Crear una esfera</a>
      </div>`;
    return;
  }

  ui.estado.textContent = `${disenos.length} ${disenos.length === 1 ? 'diseño guardado' : 'diseños guardados'} en este navegador.`;
  ui.lista.innerHTML = disenos.map(tarjeta).join('');
  cargarMiniaturas(disenos);
}

async function alPulsar(evento) {
  const boton = evento.target.closest('[data-accion]');
  if (!boton) return;
  const { id, accion } = boton.dataset;

  try {
    if (accion === 'duplicar') {
      await duplicarDiseno(id);
      mostrarAviso('Diseño duplicado.');
      await renderizar();
      return;
    }

    const diseno = await obtenerDiseno(id);
    if (!diseno) throw new Error('El diseño ya no existe. Se actualizará la lista.');

    if (accion === 'json') {
      const blob = new Blob([exportarDisenoComoJson(diseno)], { type: 'application/json' });
      if (!(await descargarArchivo(blob, `${nombreArchivo(diseno.nombre)}.json`))) return;
    } else if (accion === 'png') {
      const blob = await generarPng(diseno, { escala: 2, recortar: true });
      if (await descargarArchivo(blob, `${nombreArchivo(diseno.nombre)}.png`)) mostrarAviso('Imagen PNG exportada (2× el tamaño del reloj).');
    } else if (accion === 'paquete') {
      const tipoNombre = tipos.find((t) => t.id === diseno.tipo)?.nombre ?? 'Personalizado';
      const presentacion = await generarPresentacion(diseno, { tamano: 1200, subtitulo: `${tipoNombre} · ${diseno.ancho} × ${diseno.alto} px` });
      const paquete = await paqueteParaTienda({ diseno, presentacion, categoria: tipoNombre, marcas });
      if (await descargarArchivo(paquete, `${nombreArchivo(diseno.nombre)}-tienda.zip`)) mostrarAviso('Paquete para otra tienda descargado.');
    } else if (accion === 'eliminar') {
      if (!window.confirm(`¿Eliminar "${diseno.nombre}"? Esta acción no se puede deshacer.`)) return;
      await eliminarDiseno(id);
      mostrarAviso('Diseño eliminado.');
      await renderizar();
    }
  } catch (error) {
    mostrarAviso(error.message, 'error');
    if (error.message.includes('ya no existe')) await renderizar();
  }
}

async function alImportar(evento) {
  const archivo = evento.target.files?.[0];
  evento.target.value = '';
  if (!archivo) return;
  try {
    if (archivo.size > MAX_BYTES_JSON) throw new Error('El archivo JSON supera el límite de 5 MB.');
    const diseno = importarDisenoDesdeTexto(await archivo.text());
    await guardarDiseno(diseno);
    mostrarAviso(`Diseño "${diseno.nombre}" importado.`);
    await renderizar();
  } catch (error) {
    mostrarAviso(`No se pudo importar: ${error.message}`, 'error');
  }
}

/** Importa un diseño desde el código de transferencia que te compartieron. */
async function alRecibir() {
  const campo = document.querySelector('#codigo-recibir');
  try {
    const diseno = await decodificarDiseno(campo.value);
    await guardarDiseno(diseno);
    campo.value = '';
    mostrarAviso(`Diseño "${diseno.nombre}" recibido.`);
    await renderizar();
  } catch (error) {
    mostrarAviso(error.message, 'error');
  }
}

async function iniciar() {
  const lista = document.querySelector('#lista-disenos');
  if (!lista) return;
  ui = {
    lista,
    estado: document.querySelector('#estado-biblioteca'),
  };
  tipos = await cargarDatos('tipos-reloj.json').catch(() => []);
  marcas = await cargarDatos('marcas.json').catch(() => []);
  document.querySelector('#btn-recibir')?.addEventListener('click', alRecibir);
  lista.addEventListener('click', alPulsar);
  document.querySelector('#entrada-json').addEventListener('change', alImportar);
  await renderizar();
}

if (typeof document !== 'undefined') iniciar();
