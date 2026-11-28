// Pruebas de navegador (Playwright) generadas a partir de la verificación de la etapa correspondiente.
const { chromium } = require('playwright');
const fs = require('fs');
const S = require('os').tmpdir() + '/watchface-e2e';
require('fs').mkdirSync(S, { recursive: true });
const base = process.env.BASE_URL;
let fallos = 0;
const ok = (c, m) => { if (!c) fallos++; console.log((c ? 'OK   ' : 'FALLO') + ' ' + m); };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
  page.on('dialog', (d) => d.accept());

  // 1. Guardar desde el editor
  await page.goto(base + '/pages/editor.html?tipo=clasico&ancho=450&alto=450&plantilla=clasico');
  await page.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  await page.fill('#nombre-diseno', 'Clásico de prueba');
  await page.click('#btn-guardar');
  await page.waitForFunction(() => location.search.includes('id='));
  ok(/Proyecto guardado/.test(await page.textContent('#aviso')), 'guardar muestra confirmación');
  ok((await page.textContent('#estado-editor')).includes('guardado'), 'estado de la barra: guardado');
  const idClasico = new URL(page.url()).searchParams.get('id');
  ok(!!idClasico, `URL con id tras guardar (${idClasico.slice(0, 8)}…)`);

  // Recargar: persiste nombre y elementos
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  ok((await page.inputValue('#nombre-diseno')) === 'Clásico de prueba', 'al recargar se recupera el nombre');
  ok((await page.locator('#lista-capas .capa').count()) === 4, 'al recargar se recuperan los 4 elementos del clásico');

  // Segundo diseño (digital)
  await page.goto(base + '/pages/editor.html?tipo=cuadrado&ancho=360&alto=360&plantilla=digital');
  await page.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  await page.fill('#nombre-diseno', 'Digital cuadrado');
  await page.click('#btn-guardar');
  await page.waitForFunction(() => location.search.includes('id='));

  // 2. Biblioteca
  await page.goto(base + '/pages/mis-disenos.html');
  await page.waitForFunction(() => document.querySelectorAll('.tarjeta-diseno').length === 2);
  ok((await page.textContent('#estado-biblioteca')).includes('2 diseños guardados'), 'biblioteca lista 2 diseños');
  await page.waitForFunction(() => [...document.querySelectorAll('[data-miniatura]')].every((i) => i.src.startsWith('blob:')), null, { timeout: 8000 }).catch(() => {});
  ok(await page.evaluate(() => [...document.querySelectorAll('[data-miniatura]')].every((i) => i.src.startsWith('blob:'))), 'miniaturas generadas');
  await page.screenshot({ path: S + '/biblioteca.png' });

  // Exportar JSON
  const [descJson] = await Promise.all([
    page.waitForEvent('download'),
    page.click('.tarjeta-diseno:has(h3:text("Clásico de prueba")) [data-accion="json"]'),
  ]);
  const rutaJson = S + '/' + descJson.suggestedFilename();
  await descJson.saveAs(rutaJson);
  const json = JSON.parse(fs.readFileSync(rutaJson, 'utf8'));
  ok(json.formato === 'watchface-studio' && json.elementos.length === 4 && json.version === 1, `exportar JSON válido (${descJson.suggestedFilename()})`);

  // Exportar PNG
  const [descPng] = await Promise.all([
    page.waitForEvent('download'),
    page.click('.tarjeta-diseno:has(h3:text("Clásico de prueba")) [data-accion="png"]'),
  ]);
  const rutaPng = S + '/' + descPng.suggestedFilename();
  await descPng.saveAs(rutaPng);
  const cabecera = fs.readFileSync(rutaPng).subarray(1, 4).toString('ascii');
  ok(cabecera === 'PNG' && fs.statSync(rutaPng).size > 2000, `exportar PNG (${fs.statSync(rutaPng).size} bytes)`);

  // Duplicar
  await page.click('.tarjeta-diseno:has(h3:text("Clásico de prueba")) [data-accion="duplicar"]');
  await page.waitForFunction(() => document.querySelectorAll('.tarjeta-diseno').length === 3);
  ok(await page.locator('h3:text("Clásico de prueba (copia)")').count() === 1, 'duplicar crea copia con nombre "(copia)"');

  // Importar JSON válido (con nombre cambiado) y JSON inválido
  const copiaJson = S + '/importado.json';
  fs.writeFileSync(copiaJson, JSON.stringify({ ...json, nombre: 'Importado desde JSON', id: 'otro-id' }));
  await page.setInputFiles('#entrada-json', copiaJson);
  await page.waitForFunction(() => document.querySelectorAll('.tarjeta-diseno').length === 4);
  ok(await page.locator('h3:text("Importado desde JSON")').count() === 1, 'importar JSON válido añade el diseño');

  const malo = S + '/malo.json';
  fs.writeFileSync(malo, '{ esto no es json');
  await page.setInputFiles('#entrada-json', malo);
  await page.waitForFunction(() => /no es un JSON válido/.test(document.querySelector('#aviso')?.textContent ?? ''));
  ok(true, 'JSON mal formado muestra error');

  const estructuraMala = S + '/estructura.json';
  fs.writeFileSync(estructuraMala, JSON.stringify({ version: 1, ancho: 50, alto: 450, forma: 'circulo', elementos: [] }));
  await page.setInputFiles('#entrada-json', estructuraMala);
  await page.waitForFunction(() => /entre 100 y 1000/.test(document.querySelector('#aviso')?.textContent ?? ''));
  ok(true, 'medidas fuera de rango se rechazan');

  const tipoMalo = S + '/tipo.json';
  fs.writeFileSync(tipoMalo, JSON.stringify({ version: 1, ancho: 450, alto: 450, forma: 'circulo', fondo: {}, elementos: [{ tipo: 'script', nombre: 'x' }] }));
  await page.setInputFiles('#entrada-json', tipoMalo);
  await page.waitForFunction(() => /no admitido/.test(document.querySelector('#aviso')?.textContent ?? ''));
  ok(true, 'tipo de elemento desconocido se rechaza');

  // Abrir un diseño guardado
  await page.click('.tarjeta-diseno:has(h3:text("Digital cuadrado")) >> text=Abrir');
  await page.waitForFunction(() => document.querySelector('#nombre-diseno')?.value === 'Digital cuadrado');
  const dimDigital = await page.evaluate(() => document.querySelector('#lienzo').width);
  ok(dimDigital === 360, `abrir diseño respeta sus medidas (${dimDigital})`);

  // Eliminar la copia
  await page.goto(base + '/pages/mis-disenos.html');
  await page.waitForFunction(() => document.querySelectorAll('.tarjeta-diseno').length === 4);
  await page.click('.tarjeta-diseno:has(h3:text("Clásico de prueba (copia)")) [data-accion="eliminar"]');
  await page.waitForFunction(() => document.querySelectorAll('.tarjeta-diseno').length === 3);
  ok(true, 'eliminar quita el diseño de la biblioteca');

  // Enlace a publicar
  ok(await page.locator('a[href^="tienda.html?disenoId="]').count() === 3, 'cada tarjeta enlaza a la tienda para publicar');

  // Vacía: eliminar todo y mostrar estado vacío
  for (let i = 0; i < 3; i++) {
    await page.click('.tarjeta-diseno >> nth=0 >> [data-accion="eliminar"]');
    await page.waitForTimeout(250);
  }
  await page.waitForFunction(() => document.querySelector('.vacio-grande'));
  ok(true, 'biblioteca vacía muestra mensaje de estado vacío');

  // Restaurar la biblioteca importando el JSON de prueba
  await page.setInputFiles('#entrada-json', copiaJson);
  await page.waitForTimeout(1500);
  console.log('DIAG tarjetas:', await page.locator('.tarjeta-diseno').count(), 'aviso:', await page.textContent('#aviso').catch(()=>'-'), 'estado:', await page.textContent('#estado-biblioteca'));
  await page.waitForFunction(() => document.querySelectorAll('.tarjeta-diseno').length === 1, null, {timeout: 5000});

  // Móvil
  const movil = await ctx.newPage();
  await movil.setViewportSize({ width: 390, height: 844 });
  await movil.goto(base + '/pages/mis-disenos.html');
  await movil.waitForFunction(() => document.querySelectorAll('.tarjeta-diseno').length === 1);
  const desborde = await movil.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(desborde <= 0, `biblioteca en móvil sin desbordamiento (${desborde}px)`);

  console.log('errores JS:', errores.length ? errores : 'ninguno');
  await browser.close();
  process.exitCode = (fallos || errores.length) ? 1 : 0;
})().catch((e) => { console.error('EXCEPCION', e); process.exit(1); });
