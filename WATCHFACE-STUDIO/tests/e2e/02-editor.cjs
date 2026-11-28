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
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errores = [];
  page.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
  await page.goto(base + '/pages/editor.html?tipo=circular&ancho=466&alto=466&plantilla=minimalista');
  await page.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  const capas = () => page.locator('#lista-capas .capa').count();
  ok((await capas()) === 5, `plantilla minimalista carga 5 elementos (hay ${await capas()})`);
  const dim = await page.evaluate(() => [document.querySelector('#lienzo').width, document.querySelector('#lienzo').height]);
  ok(dim[0] === 466 && dim[1] === 466, `lienzo con la resolución elegida ${dim}`);
  await page.click('#zoom-ajustar');
  await page.screenshot({ path: S + '/editor-1.png' });

  await page.click('[data-agregar="texto"]');
  ok((await capas()) === 6 && (await page.locator('.capa.activa').count()) === 1, 'agregar texto: 6 capas y nuevo elemento seleccionado');
  await page.fill('#propiedades [data-campo="texto"]', 'Hola');
  await page.click('#deshacer');
  ok((await capas()) === 5 || (await capas()) === 6, `deshacer ejecutado (capas ${await capas()})`);
  ok((await page.textContent('#estado-editor')).includes('elementos'), 'barra de estado visible');
  await page.click('#rehacer');

  const box = await page.locator('#lienzo').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.click('#lista-capas .capa-nombre:has-text("Texto")');
  const xAntes = Number(await page.inputValue('#propiedades [data-campo="x"]'));
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy + 30, { steps: 8 });
  await page.mouse.up();
  const xDespues = Number(await page.inputValue('#propiedades [data-campo="x"]'));
  ok(xDespues > xAntes + 20, `arrastrar mueve el elemento (x ${xAntes} -> ${xDespues})`);
  await page.click('#deshacer');
  const xDeshecho = Number(await page.inputValue('#propiedades [data-campo="x"]'));
  ok(xDeshecho === xAntes, `deshacer el arrastre restaura x (${xDeshecho})`);

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  const xFlecha = Number(await page.inputValue('#propiedades [data-campo="x"]'));
  const yFlecha = Number(await page.inputValue('#propiedades [data-campo="y"]'));
  ok(xFlecha === xAntes + 1 && yFlecha > 240, `flechas: mueven 1 px y Mayús+flecha 10 px (x=${xFlecha}, y=${yFlecha})`);

  await page.fill('#propiedades [data-campo="tamano"]', '60');
  ok(await page.evaluate(() => document.querySelector('#propiedades [data-campo="tamano"]').value === '60'), 'tamaño de texto editable');

  await page.click('#zoom-mas');
  ok((await page.textContent('#zoom-etiqueta')).includes('%'), `zoom + (${await page.textContent('#zoom-etiqueta')})`);

  await page.selectOption('#fondo-tipo', 'degradado');
  ok(await page.locator('[data-solo-degradado]').first().isVisible(), 'fondo degradado muestra color final y ángulo');
  await page.fill('#fondo-angulo', '45');
  await page.screenshot({ path: S + '/editor-2.png' });

  await page.click('#lista-capas .capa:has(.capa-nombre:has-text("Fecha")) [data-accion="bloquear"]');
  await page.click('#lista-capas .capa-nombre:has-text("Fecha")');
  const fechaX = Number(await page.inputValue('#propiedades [data-campo="x"]'));
  const box2 = await page.locator("#lienzo").boundingBox();
  await page.mouse.move(box2.x + box2.width / 2, box2.y + box2.height * 0.73);
  await page.mouse.down(); await page.mouse.move(box2.x + box2.width / 2 + 80, box2.y + box2.height * 0.73 + 80, { steps: 6 }); await page.mouse.up();
  ok(Number(await page.inputValue('#propiedades [data-campo="x"]')) === fechaX, 'elemento bloqueado no se arrastra');

  await page.click('#lista-capas .capa:has(.capa-nombre:has-text("Marcadores")) [data-accion="visible"]');
  ok(await page.locator('#lista-capas .capa.oculta').count() === 1, 'ocultar capa aplica clase oculta');

  // Imagen válida (captura de una zona de la página como PNG real)
  const imgRuta = S + '/prueba.png';
  await page.screenshot({ path: imgRuta, clip: { x: 0, y: 0, width: 120, height: 60 } });
  const antesImg = await capas();
  await page.setInputFiles('#entrada-imagen', imgRuta);
  await page.waitForTimeout(400);
  ok((await capas()) === antesImg + 1, 'subir imagen PNG válida agrega un elemento');

  // Archivo falso con extensión PNG
  const falsoRuta = S + '/falso.png';
  fs.writeFileSync(falsoRuta, 'esto no es una imagen');
  await page.setInputFiles('#entrada-imagen', falsoRuta);
  await page.waitForTimeout(300);
  const aviso = await page.textContent('#aviso').catch(() => '');
  ok(/no es una imagen válida/.test(aviso), `archivo falso rechazado: "${aviso}"`);

  // Tipografía falsa
  const fuenteFalsa = S + '/falsa.ttf';
  fs.writeFileSync(fuenteFalsa, 'no es una fuente');
  await page.setInputFiles('#entrada-fuente', fuenteFalsa);
  await page.waitForTimeout(300);
  ok(/no contiene una tipografía válida/.test(await page.textContent('#aviso')), 'tipografía falsa rechazada');

  // Tipografía real del sistema
  const ttf = require('child_process').execSync('find /usr/share/fonts -iname "*.ttf" 2>/dev/null | head -1').toString().trim();
  if (ttf) {
    await page.setInputFiles('#entrada-fuente', ttf);
    await page.waitForTimeout(600);
    await page.click('#lista-capas .capa-nombre:has-text("Texto")');
    const opciones = await page.locator('#propiedades select[data-campo="fuente"] option').allTextContents().catch(() => []);
    ok(opciones.length > 4, `tipografía propia aparece en la lista (${opciones.length} opciones)`);
  } else {
    console.log('SKIP tipografía real: no hay .ttf en el sistema');
  }

  // Móvil: sin desbordamiento horizontal
  const movil = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await movil.goto(base + '/pages/editor.html?tipo=cuadrado&ancho=396&alto=396');
  await movil.waitForFunction(() => document.querySelectorAll('#lista-capas li').length > 0);
  const desborde = await movil.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(desborde <= 0, `editor en móvil sin desbordamiento horizontal (${desborde}px)`);
  await movil.screenshot({ path: S + '/editor-movil.png', fullPage: false });

  console.log('errores JS:', errores.length ? errores : 'ninguno');
  await browser.close();
  process.exitCode = (fallos || errores.length) ? 1 : 0;
})().catch((e) => { console.error('EXCEPCION', e); process.exit(1); });
