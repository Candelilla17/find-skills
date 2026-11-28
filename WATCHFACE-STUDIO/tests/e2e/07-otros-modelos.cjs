// Otras marcas y modelos: marca escrita a mano, adaptar un diseño a otro modelo sin cambiar
// el original, y compatibilidad de marcas nuevas del catálogo (flujo completo en el navegador).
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
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
  pagina.on('dialog', (d) => d.accept());
  const tamano = () => pagina.evaluate(() => [document.querySelector('#lienzo').width, document.querySelector('#lienzo').height].join('x'));

  // 1. Catálogo ampliado
  await pagina.goto(base + '/pages/marcas.html');
  await pagina.waitForFunction(() => document.querySelectorAll('.tarjeta-marca').length >= 9);
  ok((await pagina.locator('.tarjeta-marca').count()) >= 9, 'el catálogo muestra al menos nueve marcas');

  // 2. Marca escrita a mano: validación y diseño
  await pagina.fill('#otra-marca', 'C');
  await pagina.fill('#otro-modelo', 'G-Shock');
  await pagina.click('#form-otra-marca button[type="submit"]');
  ok((await pagina.textContent('#error-otra-marca')).includes('mínimo 2'), 'marca de una letra se rechaza');
  await pagina.fill('#otra-marca', 'Casio');
  await pagina.fill('#otro-modelo', 'G-Shock GBD-H2000');
  await pagina.selectOption('#otra-forma', 'cuadrado');
  await pagina.fill('#otro-ancho', '360');
  await pagina.fill('#otro-alto', '360');
  await pagina.click('#form-otra-marca button[type="submit"]');
  await pagina.waitForURL(/editor\.html/);
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  ok((await tamano()) === '360x360', 'la marca escrita a mano usa las medidas indicadas');
  ok((await pagina.textContent('#compatibilidad')).includes('Casio · G-Shock GBD-H2000'), 'el bloque muestra la marca y el modelo escritos');
  ok((await pagina.textContent('#compatibilidad')).includes('No verificado'), 'la marca escrita a mano queda como no verificada');

  // 3. Añadir contenido y guardar el original
  await pagina.click('[data-agregar="texto"]');
  await pagina.fill('#barra-contextual [data-campo="texto"]', 'Casio');
  await pagina.click('[data-agregar="mensajes"]');
  await pagina.fill('#barra-contextual [data-campo="texto"]', 'Batería al 80 %');
  await pagina.click('#btn-guardar');
  await pagina.waitForFunction(() => location.search.includes('id='));
  const idOriginal = new URL(pagina.url()).searchParams.get('id');
  const elementosOriginal = await pagina.locator('#lista-capas .capa').count();

  // 4. Adaptar a Apple Watch 45 mm: crea una copia y la abre
  await pagina.selectOption('#adaptar-modelo', 'apple|apple-45');
  await pagina.click('#btn-adaptar');
  await pagina.waitForFunction((id) => new URL(location.href).searchParams.get('id') !== id, idOriginal);
  const idCopia = new URL(pagina.url()).searchParams.get('id');
  ok(idCopia !== idOriginal, 'adaptar crea una copia con otro identificador');
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  ok((await tamano()) === '396x484', 'la copia usa la resolución de Apple Watch 45 mm');
  ok((await pagina.locator('#lista-capas .capa').count()) === elementosOriginal, 'la copia conserva todos los elementos');
  ok((await pagina.textContent('#compatibilidad')).includes('Apple Watch Series 45 mm'), 'la copia muestra el modelo de Apple');
  ok((await pagina.textContent('#compatibilidad')).includes('No instalable'), 'la copia de Apple indica que no es instalable');

  // 5. El original no cambió
  await pagina.goto(base + '/pages/editor.html?id=' + idOriginal);
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  ok((await tamano()) === '360x360', 'el diseño original conserva su tamaño de 360 × 360');
  ok((await pagina.locator('#lista-capas .capa').count()) === elementosOriginal, 'el diseño original conserva sus elementos');

  // 6. Adaptar a Garmin desde el original (otra marca del catálogo)
  await pagina.selectOption('#adaptar-modelo', 'garmin|garmin-venu3');
  await pagina.click('#btn-adaptar');
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  await pagina.waitForFunction(() => document.querySelector('#compatibilidad')?.textContent.includes('Garmin Venu 3'));
  ok((await tamano()) === '454x454', 'la adaptación a Garmin Venu 3 usa 454 × 454');
  ok((await pagina.textContent('#compatibilidad')).includes('Instalable con generador específico'), 'Garmin indica instalación pendiente');

  // 7. Exportar la copia de Garmin: JSON con la marca nueva
  const [descarga] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#btn-exportar-json')]);
  const ruta = S + '/' + descarga.suggestedFilename();
  await descarga.saveAs(ruta);
  const json = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  ok(json.marca === 'garmin' && json.modelo === 'garmin-venu3' && json.ancho === 454, 'el JSON exportado guarda la marca, el modelo y la resolución nuevos');

  // 8. Marcas nuevas del catálogo
  await pagina.goto(base + '/pages/marcas.html');
  await pagina.waitForFunction(() => document.querySelectorAll('.tarjeta-marca').length >= 9);
  await pagina.click('[data-marca="google"]');
  await pagina.click('[data-modelo="pixel-watch-2"]');
  await pagina.click('#btn-disenar');
  await pagina.waitForURL(/editor\.html/);
  await pagina.waitForFunction(() => document.querySelector('#compatibilidad')?.textContent.includes('Pixel Watch 2'));
  ok((await pagina.textContent('#compatibilidad')).includes('Instalable con generador específico (pendiente)'), 'Google Pixel Watch indica instalación pendiente');
  ok((await tamano()) === '384x384', 'Pixel Watch 2 usa 384 × 384');

  await pagina.goto(base + '/pages/marcas.html');
  await pagina.waitForFunction(() => document.querySelectorAll('.tarjeta-marca').length >= 9);
  await pagina.click('[data-marca="fitbit"]');
  await pagina.click('[data-modelo="fitbit-versa4"]');
  await pagina.click('#btn-disenar');
  await pagina.waitForURL(/editor\.html/);
  await pagina.waitForFunction(() => document.querySelector('#compatibilidad')?.textContent.includes('Fitbit Versa 4'));
  ok((await pagina.textContent('#compatibilidad')).includes('No verificado'), 'Fitbit indica formato no verificado');
  ok((await tamano()) === '336x336', 'Fitbit Versa 4 usa 336 × 336');

  // 9. Móvil en la página de marcas
  const movil = await contexto.newPage();
  await movil.setViewportSize({ width: 390, height: 844 });
  await movil.goto(base + '/pages/marcas.html');
  await movil.waitForFunction(() => document.querySelectorAll('.tarjeta-marca').length >= 9);
  const desborde = await movil.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(desborde <= 0, `opción por marca en móvil sin desbordamiento (${desborde}px)`);

  ok(errores.length === 0, `sin errores de JavaScript ${errores.length ? JSON.stringify(errores) : ''}`);
  await navegador.close();
  process.exitCode = fallos ? 1 : 0;
})().catch((e) => {
  console.error('EXCEPCION', e);
  process.exitCode = 1;
});
