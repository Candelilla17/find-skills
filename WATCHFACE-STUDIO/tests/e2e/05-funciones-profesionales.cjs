// Funciones profesionales: GPS, reloj de arena, track, edición rápida de texto y color,
// doble clic para editar, ajustes de imagen, imagen de presentación, ayuda y persistencia.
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

  await pagina.goto(base + '/pages/editor.html?tipo=circular&ancho=466&alto=466&plantilla=minimalista');
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  const capas = () => pagina.locator('#lista-capas .capa').count();
  const inicial = await capas();
  const valorPanel = (clave) => pagina.inputValue(`#propiedades [data-campo="${clave}"]`);
  const fijarEnBarra = (clave, valor) => pagina.evaluate(([c, v]) => {
    const control = document.querySelector(`#barra-contextual [data-campo="${c}"]`);
    control.value = v;
    control.dispatchEvent(new Event('input', { bubbles: true }));
  }, [clave, valor]);

  // 1. Indicadores nuevos
  await pagina.click('[data-agregar="gps"]');
  ok(await pagina.locator('#barra-contextual').isVisible(), 'al seleccionar un elemento aparece la barra de edición rápida');
  await pagina.click('[data-agregar="arena"]');
  await pagina.click('[data-agregar="track"]');
  ok((await capas()) === inicial + 3, 'se agregan GPS, reloj de arena y track');

  // 2. GPS: coordenadas y señal
  await pagina.click('#lista-capas .capa-nombre:has-text("GPS")');
  await pagina.fill('#barra-contextual [data-campo="texto"]', '40.42° N · 3.70° O');
  ok((await valorPanel('texto')) === '40.42° N · 3.70° O', 'cambiar las coordenadas en la barra actualiza el panel');
  await fijarEnBarra('senal', '2');
  ok((await valorPanel('senal')) === '2', 'la señal del GPS se ajusta a 2 barras');

  // 3. Reloj de arena en modo manual
  await pagina.click('#lista-capas .capa-nombre:has-text("Reloj de arena")');
  await pagina.selectOption('#barra-contextual [data-campo="automatico"]', 'manual');
  await pagina.fill('#barra-contextual [data-campo="llenado"]', '30');
  ok((await valorPanel('llenado')) === '30' && (await valorPanel('automatico')) === 'manual', 'reloj de arena en modo manual con llenado 30 %');

  // 4. Track
  await pagina.click('#lista-capas .capa-nombre:has-text("Track")');
  await pagina.fill('#barra-contextual [data-campo="valor"]', '80');
  ok((await valorPanel('valor')) === '80', 'el track muestra 80 % de progreso');

  // 5. Texto: contenido, color, negrita y sombra desde la barra
  await pagina.click('[data-agregar="texto"]');
  await pagina.fill('#barra-contextual [data-campo="texto"]', 'Pulso 72');
  await fijarEnBarra('color', '#ff5a4e');
  await pagina.selectOption('#barra-contextual [data-campo="peso"]', 'negrita');
  await pagina.selectOption('#barra-contextual [data-campo="sombra"]', 'si');
  ok((await valorPanel('texto')) === 'Pulso 72', 'cambiar el texto desde la barra');
  ok((await valorPanel('color')) === '#ff5a4e', 'cambiar el color del texto desde la barra');
  ok((await valorPanel('peso')) === 'negrita' && (await valorPanel('sombra')) === 'si', 'texto en negrita con sombra');

  // 6. Doble clic sobre el texto enfoca su edición
  await pagina.fill('#propiedades [data-campo="x"]', '233');
  await pagina.fill('#propiedades [data-campo="y"]', '233');
  const lienzo = await pagina.locator('#lienzo').boundingBox();
  await pagina.mouse.dblclick(lienzo.x + lienzo.width / 2, lienzo.y + lienzo.height / 2);
  ok(await pagina.evaluate(() => document.activeElement?.dataset.campo === 'texto'), 'doble clic sobre el texto enfoca la edición del contenido');

  // 7. Imagen: ajuste, recorte, brillo y zoom
  const rutaImagen = S + '/prueba-pro.png';
  await pagina.screenshot({ path: rutaImagen, clip: { x: 0, y: 0, width: 160, height: 90 } });
  await pagina.setInputFiles('#entrada-imagen', rutaImagen);
  await pagina.waitForTimeout(400);
  await pagina.click('#lista-capas .capa-nombre:has-text("Imagen")');
  await pagina.selectOption('#barra-contextual [data-campo="ajuste"]', 'cubrir');
  await pagina.selectOption('#barra-contextual [data-campo="recorte"]', 'circulo');
  await pagina.fill('#barra-contextual [data-campo="brillo"]', '150');
  await pagina.fill('#barra-contextual [data-campo="zoom"]', '1.5');
  ok((await valorPanel('ajuste')) === 'cubrir' && (await valorPanel('recorte')) === 'circulo', 'imagen con ajuste cubrir y recorte circular');
  ok((await valorPanel('brillo')) === '150' && (await valorPanel('zoom')) === '1.5', 'imagen con brillo 150 % y zoom 1,5');

  // 8. Imagen de presentación
  const [descargaPresentacion] = await Promise.all([
    pagina.waitForEvent('download'),
    pagina.click('#btn-exportar-presentacion'),
  ]);
  const rutaPresentacion = S + '/' + descargaPresentacion.suggestedFilename();
  await descargaPresentacion.saveAs(rutaPresentacion);
  const cabecera = fs.readFileSync(rutaPresentacion).subarray(1, 4).toString('ascii');
  ok(cabecera === 'PNG' && fs.statSync(rutaPresentacion).size > 20000, `imagen de presentación exportada (${fs.statSync(rutaPresentacion).size} bytes)`);

  // 9. Ayuda con la tecla ?
  await pagina.evaluate(() => document.activeElement?.blur());
  await pagina.keyboard.press('?');
  ok(await pagina.evaluate(() => document.querySelector('#dialogo-ayuda').open), 'la tecla ? abre la ayuda de atajos');
  await pagina.click('#dialogo-ayuda button[type="submit"]');

  // 10. Guardar y recargar: los elementos nuevos persisten
  const antesDeGuardar = await capas();
  await pagina.click('#btn-guardar');
  await pagina.waitForFunction(() => location.search.includes('id='));
  await pagina.reload();
  await pagina.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  ok((await capas()) === antesDeGuardar, `al recargar se recuperan los ${antesDeGuardar} elementos`);
  const etiquetas = await pagina.locator('#lista-capas .capa-nombre small').allTextContents();
  ok(['GPS', 'Reloj de arena', 'Track', 'Imagen'].every((e) => etiquetas.includes(e)), 'los tipos nuevos se recuperan tras recargar');

  // 11. JSON exportado con los tipos nuevos
  const [descargaJson] = await Promise.all([
    pagina.waitForEvent('download'),
    pagina.click('#btn-exportar-json'),
  ]);
  const rutaJson = S + '/' + descargaJson.suggestedFilename();
  await descargaJson.saveAs(rutaJson);
  const json = JSON.parse(fs.readFileSync(rutaJson, 'utf8'));
  const tipos = json.elementos.map((e) => e.tipo);
  ok(['gps', 'arena', 'track', 'imagen'].every((t) => tipos.includes(t)), 'el JSON exportado incluye los elementos nuevos');

  // 12. Móvil
  const movil = await contexto.newPage();
  await movil.setViewportSize({ width: 390, height: 844 });
  await movil.goto(base + '/pages/editor.html?tipo=cuadrado&ancho=396&alto=396');
  await movil.waitForFunction(() => document.querySelectorAll('#lista-capas li').length > 0);
  const desborde = await movil.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(desborde <= 0, `editor en móvil sin desbordamiento horizontal (${desborde}px)`);

  ok(errores.length === 0, `sin errores de JavaScript ${errores.length ? JSON.stringify(errores) : ''}`);
  await navegador.close();
  process.exitCode = fallos ? 1 : 0;
})().catch((e) => {
  console.error('EXCEPCION', e);
  process.exitCode = 1;
});
