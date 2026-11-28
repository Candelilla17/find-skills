// Opción por marca y modelo, horas y fechas nuevas, mensaje de texto de ejemplo y
// compatibilidad de la esfera según la marca (flujo completo en el navegador).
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

  // 1. Acceso desde el inicio
  await pagina.goto(base + '/');
  await pagina.waitForSelector('.tarjeta-reloj');
  ok(await pagina.locator('a[href="pages/marcas.html"]').count() >= 2, 'el inicio ofrece la opción por marca y modelo');
  await pagina.click('a[href="pages/marcas.html"] >> nth=0');
  await pagina.waitForURL(/marcas\.html/);

  // 2. Marcas y modelos
  await pagina.waitForFunction(() => document.querySelectorAll('.tarjeta-marca').length >= 9);
  ok(true, 'se muestran las cinco marcas');
  ok(await pagina.isDisabled('#btn-disenar') === false && (await pagina.getAttribute('#btn-disenar', 'aria-disabled')) === 'true', 'el botón de diseñar está bloqueado hasta elegir modelo');
  await pagina.click('[data-marca="apple"]');
  ok((await pagina.locator('.tarjeta-modelo').count()) === 4, 'Apple muestra sus cuatro modelos');
  await pagina.click('[data-modelo="apple-45"]');
  ok((await pagina.textContent('#resumen-marca')).includes('Apple Watch Series 45 mm'), 'el resumen muestra el modelo elegido');
  ok((await pagina.textContent('#resumen-marca')).includes('No admite esferas de terceros') || (await pagina.textContent('#resumen-marca')).includes('no permite instalar esferas de terceros'), 'Apple indica que no permite instalar esferas de terceros');
  ok((await pagina.getAttribute('#btn-disenar', 'aria-disabled')) === 'false', 'con modelo elegido el botón de diseñar se activa');
  const enlace = await pagina.getAttribute('#btn-disenar', 'href');
  ok(enlace.includes('tipo=rectangular') && enlace.includes('ancho=396') && enlace.includes('alto=484') && enlace.includes('marca=apple'), 'el enlace lleva forma, resolución, marca y modelo');
  await pagina.click('#btn-disenar');
  await pagina.waitForURL(/editor\.html/);

  // 3. Diseñador con la compatibilidad de Apple
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  ok((await pagina.evaluate(() => [document.querySelector('#lienzo').width, document.querySelector('#lienzo').height])).join('x') === '396x484', 'el diseñador usa la resolución del modelo');
  ok(await pagina.isVisible('#compatibilidad'), 'el diseñador muestra el bloque de compatibilidad');
  ok((await pagina.textContent('#compatibilidad')).includes('Apple Watch Series 45 mm'), 'el bloque nombra la marca y el modelo');
  ok((await pagina.textContent('#compatibilidad')).includes('No instalable (solo referencia)'), 'el bloque indica que Apple no es instalable');

  // 4. Horas y fechas nuevas
  const inicial = await pagina.locator('#lista-capas .capa').count();
  await pagina.click('[data-agregar="hora_palabras"]');
  await pagina.click('[data-agregar="hora_binaria"]');
  await pagina.click('[data-agregar="hora_zona"]');
  await pagina.click('[data-agregar="calendario"]');
  await pagina.click('[data-agregar="mensajes"]');
  ok((await pagina.locator('#lista-capas .capa').count()) === inicial + 5, 'se agregan hora en palabras, binaria, segunda zona, calendario y mensaje');
  const barraMensaje = await pagina.locator('#barra-contextual').isVisible();
  ok(barraMensaje, 'el mensaje muestra la barra de edición rápida');

  // 5. Mensaje de texto de ejemplo
  await pagina.fill('#barra-contextual [data-campo="remitente"]', 'Marta');
  await pagina.fill('#barra-contextual [data-campo="texto"]', 'Llego en 5 minutos');
  await pagina.evaluate(() => {
    const c = document.querySelector('#barra-contextual [data-campo="badge"]');
    c.value = '3';
    c.dispatchEvent(new Event('input', { bubbles: true }));
  });
  ok((await pagina.inputValue('#propiedades [data-campo="texto"]')) === 'Llego en 5 minutos', 'el texto del mensaje se edita desde la barra');
  ok((await pagina.inputValue('#propiedades [data-campo="badge"]')) === '3', 'el contador de mensajes nuevos se ajusta a 3');

  // 6. Exportar JSON con marca, modelo y los elementos nuevos
  const [descargaJson] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#btn-exportar-json')]);
  const rutaJson = S + '/' + descargaJson.suggestedFilename();
  await descargaJson.saveAs(rutaJson);
  const json = JSON.parse(fs.readFileSync(rutaJson, 'utf8'));
  ok(json.marca === 'apple' && json.modelo === 'apple-45', 'el JSON guarda la marca y el modelo');
  const tipos = json.elementos.map((e) => e.tipo);
  ok(['hora_palabras', 'hora_binaria', 'hora_zona', 'calendario', 'mensajes'].every((t) => tipos.includes(t)), 'el JSON incluye los elementos nuevos');
  const mensaje = json.elementos.find((e) => e.tipo === 'mensajes');
  ok(mensaje.texto === 'Llego en 5 minutos' && mensaje.remitente === 'Marta' && mensaje.badge === 3, 'el mensaje se exporta con remitente, texto y contador');

  // 7. Guardar y recargar: marca y elementos persisten
  await pagina.click('#btn-guardar');
  await pagina.waitForFunction(() => location.search.includes('id='));
  await pagina.reload();
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  ok(await pagina.isVisible('#compatibilidad'), 'al recargar el diseño conserva el bloque de compatibilidad');
  ok((await pagina.locator('#lista-capas .capa').count()) === inicial + 5, 'al recargar se recuperan los elementos nuevos');

  // 8. Samsung / Wear OS: instalación pendiente de generador
  await pagina.goto(base + '/pages/marcas.html');
  await pagina.waitForFunction(() => document.querySelectorAll('.tarjeta-marca').length >= 9);
  await pagina.click('[data-marca="samsung"]');
  await pagina.click('[data-modelo="galaxy-44"]');
  await pagina.click('#btn-disenar');
  await pagina.waitForURL(/editor\.html/);
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  ok((await pagina.textContent('#compatibilidad')).includes('Instalable con generador específico (pendiente)'), 'Samsung indica que la instalación está pendiente');
  ok((await pagina.evaluate(() => [document.querySelector('#lienzo').width, document.querySelector('#lienzo').height])).join('x') === '450x450', 'Galaxy Watch 44 mm usa 450 × 450');

  // 9. Diseño genérico sin marca: sin bloque de compatibilidad
  await pagina.goto(base + '/pages/editor.html?tipo=circular&ancho=466&alto=466&plantilla=minimalista');
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  ok(!(await pagina.isVisible('#compatibilidad')), 'un diseño sin marca no muestra bloque de compatibilidad');

  // 10. Móvil en la página de marcas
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
