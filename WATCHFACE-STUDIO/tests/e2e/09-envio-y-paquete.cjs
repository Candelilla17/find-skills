// Enviar a un dispositivo cercano (código de transferencia y hoja para compartir) y paquete para otra
// tienda, desde el editor, la biblioteca y la tienda. Los ZIP se validan con el lector estándar de Python.
const { chromium } = require('playwright');
const fs = require('fs');
const { execFileSync } = require('child_process');

const S = require('os').tmpdir() + '/watchface-e2e';
fs.mkdirSync(S, { recursive: true });
const base = process.env.BASE_URL;
let fallos = 0;
const ok = (condicion, mensaje) => {
  if (!condicion) fallos++;
  console.log((condicion ? 'OK   ' : 'FALLO') + ' ' + mensaje);
};

function validarZip(ruta) {
  const script = [
    'import zipfile, json, sys',
    'z = zipfile.ZipFile(sys.argv[1])',
    'assert z.testzip() is None',
    'nombres = sorted(z.namelist())',
    'ficha = json.loads(z.read("ficha.json").decode("utf-8"))',
    'print(json.dumps({"nombres": nombres, "ficha": ficha}))',
  ].join('\n');
  return JSON.parse(execFileSync('python3', ['-c', script, ruta]).toString());
}

(async () => {
  const navegador = await chromium.launch();
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
  pagina.on('dialog', (d) => d.accept());

  // 1. Editor: código de transferencia y hoja para compartir
  await pagina.goto(base + '/pages/editor.html?tipo=cuadrado&ancho=396&alto=396&plantilla=digital');
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  await pagina.fill('#nombre-diseno', 'Esfera para enviar');
  await pagina.click('#btn-enviar');
  await pagina.waitForFunction(() => document.querySelector('#codigo-envio')?.value.startsWith('WFS1:'));
  const codigo = await pagina.inputValue('#codigo-envio');
  ok(codigo.startsWith('WFS1:') && codigo.length > 100, `el editor genera un código de transferencia (${codigo.length} caracteres)`);
  const soportaCompartir = await pagina.evaluate(() => Boolean(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.json', { type: 'application/json' })] })));
  const botonVisible = await pagina.isVisible('#btn-compartir-archivo');
  ok(botonVisible === soportaCompartir, `el botón "Compartir archivo" coincide con el soporte del navegador (${soportaCompartir ? 'disponible' : 'no disponible'})`);
  await pagina.click('#dialogo-envio button[type="submit"]');

  // 2. Editor: paquete para otra tienda
  const [descargaPaquete] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#btn-paquete')]);
  const rutaPaquete = S + '/' + descargaPaquete.suggestedFilename();
  await descargaPaquete.saveAs(rutaPaquete);
  const paqueteEditor = validarZip(rutaPaquete);
  ok(['LEEME.txt', 'diseno.json', 'ficha.json', 'lista-de-verificacion.txt', 'vista-previa.png'].every((n) => paqueteEditor.nombres.includes(n)), 'el paquete del editor contiene diseño, vista previa, ficha, lista y LEEME');
  ok(paqueteEditor.ficha.titulo === 'Esfera para enviar', 'la ficha del paquete usa el nombre del diseño');

  // 3. Biblioteca: recibir el código y descargar el paquete de la tarjeta
  await pagina.goto(base + '/pages/mis-disenos.html');
  await pagina.waitForFunction(() => document.querySelector('#btn-recibir'));
  await pagina.fill('#codigo-recibir', 'esto no es un código');
  await pagina.click('#btn-recibir');
  await pagina.waitForFunction(() => document.querySelector('#aviso')?.textContent.includes('no es de WatchFace Studio'));
  ok(true, 'un texto que no es código de la app se rechaza con aviso');
  await pagina.fill('#codigo-recibir', codigo);
  await pagina.click('#btn-recibir');
  await pagina.waitForFunction(() => document.querySelectorAll('.tarjeta-diseno').length === 1);
  ok((await pagina.locator('h3:has-text("Esfera para enviar")').count()) === 1, 'el código recibido se importa en la biblioteca');
  ok((await pagina.inputValue('#codigo-recibir')) === '', 'el campo se vacía tras importar');
  const [descargaTarjeta] = await Promise.all([pagina.waitForEvent('download'), pagina.click('.tarjeta-diseno [data-accion="paquete"]')]);
  const rutaTarjeta = S + '/' + descargaTarjeta.suggestedFilename();
  await descargaTarjeta.saveAs(rutaTarjeta);
  ok(validarZip(rutaTarjeta).nombres.includes('vista-previa.png'), 'el paquete de la biblioteca es un ZIP válido');

  // 4. Tienda: publicar y descargar el paquete de la publicación (con precio)
  await pagina.goto(base + '/pages/tienda.html');
  await pagina.waitForFunction(() => document.querySelectorAll('#pub-diseno option').length >= 1);
  await pagina.fill('#pub-titulo', 'Esfera para enviar');
  await pagina.fill('#pub-precio', '4.5');
  await pagina.selectOption('#pub-situacion', 'publicado');
  await pagina.click('#pub-guardar');
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-publicaciones .publicacion').length === 1);
  await pagina.waitForSelector('#lista-publicaciones [data-accion="paquete"]');
  const [descargaTienda] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#lista-publicaciones [data-accion="paquete"]')]);
  const rutaTienda = S + '/' + descargaTienda.suggestedFilename();
  await descargaTienda.saveAs(rutaTienda);
  const paqueteTienda = validarZip(rutaTienda);
  ok(paqueteTienda.ficha.precio === 4.5 && paqueteTienda.ficha.moneda === 'USD', 'el paquete de la tienda lleva precio y moneda del listado');

  // 5. Móvil: el diseñador con los botones nuevos no desborda la pantalla
  const movil = await contexto.newPage();
  await movil.setViewportSize({ width: 390, height: 844 });
  await movil.goto(base + '/pages/editor.html?tipo=cuadrado&ancho=396&alto=396&plantilla=digital');
  await movil.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  const desborde = await movil.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(desborde <= 0, `diseñador en móvil sin desbordamiento horizontal (${desborde}px)`);

  ok(errores.length === 0, `sin errores de JavaScript ${errores.length ? JSON.stringify(errores) : ''}`);
  await navegador.close();
  process.exitCode = fallos ? 1 : 0;
})().catch((e) => {
  console.error('EXCEPCION', e);
  process.exitCode = 1;
});
