// Widgets de datos, clima y presión (servicio simulado), paletas, variantes por marca y tienda:
// publicar gratis, descargar el diseño, agregarlo a la biblioteca y bloquear los de pago.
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
  const contexto = await navegador.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
    permissions: ['geolocation'],
    geolocation: { latitude: 40.4168, longitude: -3.7038 },
  });
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
  pagina.on('dialog', (d) => d.accept());
  // Servicio de clima simulado: no depende de la red.
  await pagina.route('**/api.open-meteo.com/**', (ruta) => ruta.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ current: { temperature_2m: 18.4, weather_code: 63, surface_pressure: 1009.2 } }),
  }));
  const aviso = () => pagina.textContent('#aviso').catch(() => '');
  const valorPanel = (clave) => pagina.inputValue(`#propiedades [data-campo="${clave}"]`);
  const fijarEnBarra = (clave, valor) => pagina.evaluate(([c, v]) => {
    const control = document.querySelector(`#barra-contextual [data-campo="${c}"]`);
    control.value = v;
    control.dispatchEvent(new Event('input', { bubbles: true }));
  }, [clave, valor]);

  // 1. Plantillas nuevas
  const esperadas = { deportivo: 5, clima: 4, buceo: 6, 'analogico-luna': 6, actividad: 4 };
  for (const [plantilla, capas] of Object.entries(esperadas)) {
    await pagina.goto(`${base}/pages/editor.html?tipo=circular&ancho=450&alto=450&plantilla=${plantilla}`);
    await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
    ok((await pagina.locator('#lista-capas .capa').count()) === capas, `plantilla ${plantilla} carga ${capas} elementos`);
  }

  // 2. Clima con mi ubicación y servicio simulado
  await pagina.goto(`${base}/pages/editor.html?tipo=cuadrado&ancho=396&alto=396&plantilla=minimalista`);
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  await pagina.click('[data-agregar="clima"]');
  await pagina.click('[data-agregar="altimetro"]');
  await pagina.click('[data-agregar="barometro"]');
  await pagina.click('[data-agregar="grafico"]');
  await pagina.click('[data-agregar="brujula"]');
  await pagina.click('[data-agregar="contador"]');
  await pagina.click('[data-agregar="luna"]');
  await pagina.click('[data-agregar="anillos"]');
  await pagina.click('[data-agregar="bisel"]');
  await pagina.click('[data-agregar="ventana_fecha"]');
  ok((await pagina.locator('#lista-capas .capa').count()) === 15, 'se agregan los diez widgets nuevos');

  await pagina.click('#lista-capas .capa-nombre:has-text("Clima")');
  await pagina.click('#campos-contextuales [data-accion-widget="clima"]');
  await pagina.waitForFunction(() => document.querySelector('#aviso')?.textContent.includes('Clima actualizado'));
  ok((await valorPanel('temperatura')) === '18.4' && (await valorPanel('condicion')) === 'lluvia', 'el clima se actualiza con la ubicación y el servicio');

  // 3. Altitud: sin altitud del dispositivo, avisa y no inventa un valor
  await pagina.click('#lista-capas .capa-nombre:has-text("Altímetro")');
  await pagina.click('#campos-contextuales [data-accion-widget="altitud"]');
  await pagina.waitForFunction(() => document.querySelector('#aviso')?.textContent.includes('no entregó altitud'));
  ok(true, 'sin altitud del GPS se avisa y no se inventa el valor');

  // 4. Presión desde el servicio
  await pagina.click('#lista-capas .capa-nombre:has-text("Barómetro")');
  await pagina.click('#campos-contextuales [data-accion-widget="presion"]');
  await pagina.waitForFunction(() => document.querySelector('#aviso')?.textContent.includes('Presión actualizada'));
  ok((await valorPanel('presion')) === '1009', 'la presión se toma del servicio (1009 hPa)');

  // 5. Gráfico y brújula con valores propios
  await pagina.click('#lista-capas .capa-nombre:has-text("Gráfico")');
  await fijarEnBarra('valores', '1200,3400,2100,5000');
  ok((await valorPanel('valores')) === '1200,3400,2100,5000', 'el gráfico acepta valores propios');
  await pagina.click('#lista-capas .capa-nombre:has-text("Brújula")');
  await fijarEnBarra('rumbo', '90');
  ok((await valorPanel('rumbo')) === '90', 'la brújula muestra el rumbo indicado');

  // 6. Paleta de color a todo el diseño
  await pagina.selectOption('#paleta', 'azul');
  await pagina.click('#btn-paleta');
  await pagina.waitForFunction(() => document.querySelector('#aviso')?.textContent.includes('Paleta'));
  const [descargaPaleta] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#btn-exportar-json')]);
  const rutaPaleta = S + '/' + descargaPaleta.suggestedFilename();
  await descargaPaleta.saveAs(rutaPaleta);
  const jsonPaleta = JSON.parse(fs.readFileSync(rutaPaleta, 'utf8'));
  ok(jsonPaleta.fondo.color === '#06142e', 'la paleta azul cambia el fondo del diseño');

  // 7. Guardar y crear variantes para toda la marca (Garmin: cinco modelos)
  await pagina.click('#btn-guardar');
  await pagina.waitForFunction(() => location.search.includes('id='));
  await pagina.selectOption('#adaptar-modelo', 'garmin|garmin-venu3');
  await pagina.click('#btn-variantes');
  await pagina.waitForURL(/mis-disenos\.html/);
  await pagina.waitForFunction(() => document.querySelectorAll('.tarjeta-diseno').length === 6);
  ok((await pagina.locator('.tarjeta-diseno').count()) === 6, 'el diseño original más cinco variantes de Garmin');
  ok((await pagina.locator('a:has-text("Agregar a la tienda")').count()) === 6, 'la biblioteca usa el botón "Agregar a la tienda"');

  // 8. Publicar gratis y descargar desde la tienda
  await pagina.goto(base + '/pages/tienda.html');
  await pagina.waitForFunction(() => document.querySelectorAll('#pub-diseno option').length >= 1);
  await pagina.fill('#pub-titulo', 'Esfera deportiva gratis');
  await pagina.fill('#pub-precio', '0');
  await pagina.selectOption('#pub-situacion', 'publicado');
  await pagina.click('#pub-guardar');
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-publicaciones .publicacion').length === 1);
  await pagina.goto(base + '/pages/catalogo.html');
  await pagina.waitForFunction(() => document.querySelectorAll('.tarjeta-producto').length === 1);
  await pagina.click('.tarjeta-producto');
  await pagina.waitForURL(/producto\.html/);
  await pagina.waitForSelector('[data-accion="descargar-json"]');
  ok(true, 'un producto gratuito ofrece descargar el diseño');
  const [descargaProducto] = await Promise.all([pagina.waitForEvent('download'), pagina.click('[data-accion="descargar-json"]')]);
  const rutaProducto = S + '/' + descargaProducto.suggestedFilename();
  await descargaProducto.saveAs(rutaProducto);
  const jsonProducto = JSON.parse(fs.readFileSync(rutaProducto, 'utf8'));
  ok(jsonProducto.elementos.some((e) => e.tipo === 'clima') && jsonProducto.elementos.some((e) => e.tipo === 'anillos'), 'el JSON descargado incluye los widgets');

  // 9. Agregar a mis diseños
  await pagina.click('[data-accion="agregar"]');
  await pagina.waitForURL(/mis-disenos\.html/);
  await pagina.waitForFunction(() => document.querySelectorAll('.tarjeta-diseno').length === 7);
  ok((await pagina.locator('.tarjeta-diseno').count()) === 7, 'el diseño descargado se agrega a la biblioteca');

  // 10. Un producto de pago no se descarga: solo se muestra el botón deshabilitado
  await pagina.goto(base + '/pages/tienda.html');
  await pagina.waitForFunction(() => document.querySelectorAll('#pub-diseno option').length >= 1);
  await pagina.fill('#pub-titulo', 'Esfera premium');
  await pagina.fill('#pub-precio', '3');
  await pagina.selectOption('#pub-situacion', 'publicado');
  await pagina.click('#pub-guardar');
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-publicaciones .publicacion').length === 2);
  await pagina.goto(base + '/pages/catalogo.html');
  await pagina.waitForFunction(() => document.querySelectorAll('.tarjeta-producto').length === 2);
  await pagina.click('.tarjeta-producto:has-text("Esfera premium")');
  await pagina.waitForURL(/producto\.html/);
  await pagina.waitForSelector('.ficha-texto button');
  ok((await pagina.locator('[data-accion="descargar-json"]').count()) === 0, 'un producto de pago no ofrece descargar');
  ok(await pagina.isDisabled('.ficha-texto button'), 'un producto de pago muestra Comprar deshabilitado');

  // 11. Móvil: el diseñador con widgets no desborda la pantalla
  const movil = await contexto.newPage();
  await movil.setViewportSize({ width: 390, height: 844 });
  await movil.goto(`${base}/pages/editor.html?tipo=cuadrado&ancho=396&alto=396&plantilla=actividad`);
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
