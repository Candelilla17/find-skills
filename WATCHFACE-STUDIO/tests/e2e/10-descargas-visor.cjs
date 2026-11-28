// Descargas dentro de un visor de artefactos: se simula la capacidad "downloads" y se comprueba que el
// editor, la biblioteca y la tienda entregan sus archivos a esa capacidad, respetan el rechazo y avisan
// cuando la descarga no está disponible.
const { chromium } = require('playwright');
const fs = require('fs');

const S = require('os').tmpdir() + '/watchface-e2e';
fs.mkdirSync(S, { recursive: true });
const base = process.env.BASE_URL;
let fallos = 0;
const ok = (condicion, mensaje) => {
  if (!condicion) fallos++;
  console.log((condicion ? 'OK   ' : 'FALLO') + ' ' + mensaje);
};

(async () => {
  const navegador = await chromium.launch();
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  // Simulación del visor: window.claude con la capacidad "downloads" y el modo que cada prueba necesita.
  await contexto.addInitScript(() => {
    window.__guardados = [];
    window.__modo = 'ok';
    window.claude = {
      use: async (nombre) => {
        if (nombre !== 'downloads' || window.__modo === 'no-disponible') return null;
        return {
          save: async (req) => {
            if (window.__modo === 'rechazar') {
              throw Object.assign(new Error('declined'), { code: 'declined' });
            }
            window.__guardados.push({ filename: req.filename, tipo: req.data.type, tamano: req.data.size });
            return { status: 'saved' };
          },
        };
      },
    };
  });
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
  pagina.on('dialog', (d) => d.accept());
  const guardados = () => pagina.evaluate(() => window.__guardados.length);
  const aviso = () => pagina.textContent('#aviso').catch(() => '');

  // 1. Editor: JSON, PNG y presentación van a la capacidad
  await pagina.goto(base + '/pages/editor.html?tipo=cuadrado&ancho=396&alto=396&plantilla=digital');
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  await pagina.fill('#nombre-diseno', 'Esfera visor');
  await pagina.click('#btn-exportar-json');
  await pagina.waitForFunction(() => window.__guardados.length === 1);
  const json = await pagina.evaluate(() => window.__guardados[0]);
  ok(json.filename === 'esfera-visor.json' && json.tipo === 'application/json', 'el JSON del editor se entrega al visor con su nombre');
  await pagina.click('#btn-exportar-png');
  await pagina.waitForFunction(() => window.__guardados.length === 2);
  ok((await pagina.evaluate(() => window.__guardados[1].filename)) === 'esfera-visor.png', 'el PNG del editor se entrega al visor');
  await pagina.click('#btn-exportar-presentacion');
  await pagina.waitForFunction(() => window.__guardados.length === 3);
  ok((await pagina.evaluate(() => window.__guardados[2].filename)) === 'esfera-visor-presentacion.png', 'la presentación se entrega al visor');

  // 2. Rechazo: no hay mensaje de éxito y no se reintenta
  await pagina.evaluate(() => { window.__modo = 'rechazar'; });
  await pagina.click('#btn-exportar-json');
  await pagina.waitForTimeout(400);
  ok((await guardados()) === 3 && !/descargado/.test(await aviso()), 'si la persona rechaza, no se muestra éxito ni se reintenta');

  // 3. Sin capacidad de descargas: aviso claro
  await pagina.evaluate(() => { window.__modo = 'no-disponible'; });
  await pagina.click('#btn-exportar-png');
  await pagina.waitForFunction(() => document.querySelector('#aviso')?.textContent.includes('no está disponible en este visor'));
  ok(true, 'sin capacidad de descargas se avisa que el archivo no está disponible');

  // 4. Paquete para otra tienda (ZIP) desde el editor
  await pagina.evaluate(() => { window.__modo = 'ok'; });
  await pagina.click('#btn-paquete');
  await pagina.waitForFunction(() => window.__guardados.some((g) => g.filename.endsWith('-tienda.zip')));
  const zip = await pagina.evaluate(() => window.__guardados.find((g) => g.filename.endsWith('-tienda.zip')));
  ok(zip.tipo === 'application/zip' && zip.tamano > 1000, `el paquete del editor se entrega como ZIP (${zip.tamano} bytes)`);

  // 5. Biblioteca: el paquete de una tarjeta
  await pagina.click('#btn-guardar');
  await pagina.waitForFunction(() => location.search.includes('id='));
  await pagina.goto(base + '/pages/mis-disenos.html');
  await pagina.waitForFunction(() => document.querySelectorAll('.tarjeta-diseno').length === 1);
  const antes = await guardados();
  await pagina.click('.tarjeta-diseno [data-accion="paquete"]');
  await pagina.waitForFunction((n) => window.__guardados.length > n, antes);
  ok((await pagina.evaluate(() => window.__guardados.at(-1).filename)).endsWith('-tienda.zip'), 'el paquete de la biblioteca se entrega al visor');

  ok(errores.length === 0, `sin errores de JavaScript ${errores.length ? JSON.stringify(errores) : ''}`);
  await navegador.close();
  process.exitCode = fallos ? 1 : 0;
})().catch((e) => {
  console.error('EXCEPCION', e);
  process.exitCode = 1;
});
