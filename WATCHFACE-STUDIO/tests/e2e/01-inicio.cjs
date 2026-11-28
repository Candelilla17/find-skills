// Etapa 2: página principal y selección del tipo de reloj (navegador real con Playwright).
const { chromium } = require('playwright');

const base = process.env.BASE_URL;
let fallos = 0;
const ok = (condicion, mensaje) => {
  if (!condicion) fallos++;
  console.log((condicion ? 'OK   ' : 'FALLO') + ' ' + mensaje);
};

(async () => {
  const navegador = await chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 1280, height: 900 } });
  const errores = [];
  pagina.on('pageerror', (e) => errores.push(e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });

  await pagina.goto(base + '/');
  await pagina.waitForSelector('.tarjeta-reloj');
  ok((await pagina.locator('.tarjeta-reloj').count()) === 4, 'se muestran los cuatro tipos de reloj');
  ok(JSON.stringify(await pagina.locator('.tarjeta-reloj h3').allTextContents())
    === JSON.stringify(['Circular', 'Cuadrado', 'Rectangular', 'Clásico']), 'nombres de los tipos');
  ok(!(await pagina.isVisible('#configuracion')), 'la configuración está oculta hasta elegir un reloj');

  await pagina.click('[data-tipo="cuadrado"]');
  ok(await pagina.isVisible('#configuracion'), 'la configuración aparece al elegir un reloj');
  ok((await pagina.inputValue('#resolucion')) === '396x396', 'se preselecciona la resolución del tipo');
  ok((await pagina.getAttribute('[data-tipo="cuadrado"]', 'aria-pressed')) === 'true', 'el botón queda marcado');

  await pagina.selectOption('#resolucion', 'personalizada');
  ok(await pagina.isVisible('#medidas-personalizadas'), 'aparecen las medidas personalizadas');
  await pagina.fill('#ancho-personalizado', '2000');
  await pagina.click('button[type="submit"]');
  ok(/entre 100 y 1000/.test(await pagina.textContent('#error-configuracion')), 'medidas fuera de rango se rechazan');

  await pagina.fill('#ancho-personalizado', '420');
  await pagina.fill('#alto-personalizado', '420');
  await pagina.selectOption('#plantilla', 'digital');
  await pagina.click('button[type="submit"]');
  await pagina.waitForURL(/editor\.html/);
  const parametros = new URL(pagina.url()).searchParams;
  ok(parametros.get('tipo') === 'cuadrado' && parametros.get('ancho') === '420'
    && parametros.get('alto') === '420' && parametros.get('plantilla') === 'digital',
  'el diseñador recibe tipo, medidas y plantilla');

  const movil = await navegador.newPage({ viewport: { width: 390, height: 844 } });
  await movil.goto(base + '/');
  await movil.waitForSelector('.tarjeta-reloj');
  const desborde = await movil.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(desborde <= 0, `inicio en móvil sin desbordamiento horizontal (${desborde}px)`);

  ok(errores.length === 0, `sin errores de JavaScript ${errores.length ? JSON.stringify(errores) : ''}`);
  await navegador.close();
  process.exitCode = fallos ? 1 : 0;
})().catch((e) => {
  console.error('EXCEPCION', e);
  process.exitCode = 1;
});
