// Pruebas de navegador (Playwright) generadas a partir de la verificación de la etapa correspondiente.
const { chromium } = require('playwright');
const S = require('os').tmpdir() + '/watchface-e2e';
require('fs').mkdirSync(S, { recursive: true });
const base = process.env.BASE_URL;
let fallos = 0;
const ok = (c, m) => { if (!c) fallos++; console.log((c ? 'OK   ' : 'FALLO') + ' ' + m); };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
  page.on('dialog', (d) => d.accept());

  // Tienda sin diseños
  await page.goto(base + '/pages/tienda.html');
  await page.waitForTimeout(500);
  ok(await page.isVisible('#pub-sin-disenos'), 'sin diseños: aviso para crear uno');
  ok(await page.isDisabled('#pub-guardar'), 'sin diseños: botón de guardar deshabilitado');

  // Crear y guardar un diseño
  await page.goto(base + '/pages/editor.html?tipo=cuadrado&ancho=396&alto=396&plantilla=minimalista');
  await page.waitForFunction(() => document.querySelectorAll('#lista-capas .capa').length > 0);
  await page.fill('#nombre-diseno', 'Esfera minimalista');
  await page.click('#btn-guardar');
  await page.waitForFunction(() => location.search.includes('id='));
  const idDiseno = new URL(page.url()).searchParams.get('id');

  // Tienda
  await page.goto(base + '/pages/tienda.html');
  await page.waitForFunction(() => document.querySelectorAll('#pub-diseno option').length === 1);
  ok(!(await page.isDisabled('#pub-guardar')), 'con un diseño: se puede publicar');

  // Validaciones
  await page.fill('#pub-titulo', 'ab');
  await page.click('#pub-guardar');
  ok(/entre 3 y 80/.test(await page.textContent('#pub-error')), 'título demasiado corto se rechaza');
  await page.fill('#pub-titulo', 'Minimalista azul');
  await page.fill('#pub-precio', '-1');
  await page.click('#pub-guardar');
  ok(/entre 0 y 100 000/.test(await page.textContent('#pub-error')), 'precio negativo se rechaza');
  await page.fill('#pub-precio', '1.234');
  await page.click('#pub-guardar');
  ok(/dos decimales/.test(await page.textContent('#pub-error')), 'más de dos decimales se rechaza');

  // Publicación válida
  await page.fill('#pub-precio', '4.5');
  await page.fill('#pub-descripcion', 'Línea uno\nLínea dos');
  await page.selectOption('#pub-categoria', 'cuadrado');
  await page.selectOption('#pub-situacion', 'publicado');
  await page.click('#pub-guardar');
  await page.waitForFunction(() => document.querySelectorAll('#lista-publicaciones .publicacion').length === 1);
  ok(/Publicado/.test(await page.textContent('#lista-publicaciones .publicacion')), 'publicación aparece como Publicado');
  ok(await page.locator('a:has-text("Ver ficha")').count() === 1, 'publicación publicada tiene enlace a la ficha');
  ok(/Publicación guardada/.test(await page.textContent('#aviso')), 'confirmación al publicar');

  // Borrador
  await page.fill('#pub-titulo', 'Borrador oculto');
  await page.fill('#pub-precio', '0');
  await page.selectOption('#pub-situacion', 'borrador');
  await page.click('#pub-guardar');
  await page.waitForFunction(() => document.querySelectorAll('#lista-publicaciones .publicacion').length === 2);
  ok(await page.locator('#lista-publicaciones .publicacion:has-text("Borrador oculto") >> text=Publicar').count() === 1, 'borrador ofrece el botón Publicar');

  // Catálogo
  await page.goto(base + '/pages/catalogo.html');
  await page.waitForFunction(() => document.querySelectorAll('.tarjeta-producto').length === 1);
  ok((await page.textContent('#catalogo-estado')).includes('1 esfera'), 'catálogo muestra solo las publicadas');
  ok((await page.textContent('.tarjeta-producto .precio')).includes('4,50'), `precio formateado (${(await page.textContent('.tarjeta-producto .precio')).trim()})`);
  await page.screenshot({ path: S + '/catalogo.png' });
  await page.selectOption('#filtro-categoria', 'clasico');
  ok(/No hay esferas en esta categoría/.test(await page.textContent('#catalogo-grid')), 'filtro sin resultados muestra mensaje');
  await page.selectOption('#filtro-categoria', 'cuadrado');
  ok(await page.locator('.tarjeta-producto').count() === 1, 'filtro por categoría cuadrado muestra la esfera');
  await page.selectOption('#filtro-categoria', '');

  // Ficha
  await page.click('.tarjeta-producto');
  await page.waitForURL(/producto\.html\?id=/);
  ok((await page.textContent('#ficha-producto h1')) === 'Minimalista azul', 'ficha muestra el título');
  ok((await page.textContent('.ficha-precio')).includes('4,50'), 'ficha muestra el precio');
  ok(await page.isDisabled('.ficha-texto button'), 'botón Comprar deshabilitado');
  ok(/backend seguro/.test(await page.textContent('.nota-pendiente')), 'ficha explica que la compra requiere backend');
  ok((await page.textContent('#migas-titulo')) === 'Minimalista azul', 'migas con el título del producto');
  ok((await page.locator('.descripcion').textContent()).includes('Línea uno'), 'descripción conserva saltos de línea (texto)');
  await page.screenshot({ path: S + '/ficha.png' });

  // Producto inexistente
  await page.goto(base + '/pages/producto.html?id=no-existe&origen=local');
  await page.waitForFunction(() => /Producto no disponible/.test(document.querySelector('#ficha-producto')?.textContent ?? ''));
  ok(true, 'producto inexistente muestra mensaje');

  // Retirar del catálogo
  await page.goto(base + '/pages/tienda.html');
  await page.waitForFunction(() => document.querySelectorAll('#lista-publicaciones .publicacion').length === 2);
  await page.click('#lista-publicaciones .publicacion:has-text("Minimalista azul") >> text=Pasar a borrador');
  await page.waitForFunction(() => document.querySelectorAll('#lista-publicaciones .chip-ok').length === 0);
  ok(true, 'pasar a borrador quita el chip Publicado');
  await page.goto(base + '/pages/catalogo.html');
  await page.waitForFunction(() => /catálogo está vacío/.test(document.querySelector('#catalogo-grid')?.textContent ?? ''));
  ok(true, 'catálogo vacío tras retirar la publicación');

  // Editar el borrador
  await page.goto(base + '/pages/tienda.html');
  await page.waitForFunction(() => document.querySelectorAll('#lista-publicaciones .publicacion').length === 2);
  await page.click('#lista-publicaciones .publicacion:has-text("Borrador oculto") >> text=Editar');
  await page.waitForFunction(() => document.querySelector('#pub-titulo').value === 'Borrador oculto');
  ok(true, 'editar carga la publicación en el formulario');
  await page.fill('#pub-titulo', 'Borrador editado');
  await page.click('#pub-guardar');
  await page.waitForFunction(() => document.querySelector('#lista-publicaciones')?.textContent.includes('Borrador editado'));
  ok(true, 'editar actualiza el título');

  // Eliminar
  await page.click('#lista-publicaciones .publicacion:has-text("Borrador editado") >> text=Eliminar');
  await page.waitForFunction(() => document.querySelectorAll('#lista-publicaciones .publicacion').length === 1);
  ok(true, 'eliminar quita la publicación');

  // Publicar desde la biblioteca lleva a la tienda con el diseño elegido
  await page.goto(base + '/pages/mis-disenos.html');
  await page.waitForFunction(() => document.querySelectorAll('.tarjeta-diseno').length === 1);
  await page.click('.tarjeta-diseno >> text=Agregar a la tienda');
  await page.waitForFunction((id) => document.querySelector('#pub-diseno')?.value === id, idDiseno);
  ok(true, 'enlace Agregar a la tienda preselecciona el diseño en la tienda');

  // Móvil
  const movil = await ctx.newPage();
  await movil.setViewportSize({ width: 390, height: 844 });
  for (const ruta of ['tienda.html', 'catalogo.html', 'producto.html?id=x&origen=local']) {
    await movil.goto(base + '/pages/' + ruta);
    await movil.waitForTimeout(300);
    const d = await movil.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(d <= 0, `${ruta} en móvil sin desbordamiento (${d}px)`);
  }

  console.log('errores JS:', errores.length ? errores : 'ninguno');
  await browser.close();
  process.exitCode = (fallos || errores.length) ? 1 : 0;
})().catch((e) => { console.error('EXCEPCION', e); process.exit(1); });
