// Recorrido end-to-end: estudiante sin clave, administrador en tiempo real, chat y simulaciones.
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:4180/';
const SHOTS = require('node:path').join(__dirname, 'shots');
require('node:fs').mkdirSync(SHOTS, { recursive: true });
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}${extra ? ` (${extra})` : ''}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const newPage = async (ctxOpts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...ctxOpts });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push('pageerror: ' + e));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text());
    });
    return { ctx, page };
  };

  /* ---------- 1. Estudiante entra por enlace, sin clave ---------- */
  const student = await newPage();
  const sp = student.page;
  await sp.goto(BASE + '#/', { waitUntil: 'networkidle' });
  await sp.waitForSelector('#student-name');
  check('la entrada no pide contraseña', (await sp.locator('input[type=password]').count()) === 0);
  const submit = sp.getByRole('button', { name: /Entrar a la clase/ });
  check('el botón de entrar está desactivado con un nombre de una letra', await submit.isDisabled().then((d) => d));
  await sp.fill('#student-name', 'María Gómez');
  await sp.getByRole('button', { name: /Entrar a la clase/ }).click();
  await sp.waitForSelector('h1:has-text("Hola")');
  check('tras entrar se muestra el inicio personalizado', (await sp.locator('h1').first().innerText()).includes('María'));
  await sp.screenshot({ path: `${SHOTS}/student-inicio.png`, fullPage: false });

  // Módulo 2 bloqueado al inicio
  await sp.goto(BASE + '#/clase/modulo/2', { waitUntil: 'networkidle' });
  check('módulo 2 bloqueado al inicio', (await sp.locator('main').innerText()).includes('bloqueado'));

  /* ---------- 2. Módulo 1: unidades, reflexión, evaluación ---------- */
  await sp.goto(BASE + '#/clase/modulo/1', { waitUntil: 'networkidle' });
  await sp.waitForSelector('text=Marcar como culminada');
  const quizLockedBefore = (await sp.locator('main').innerText()).includes('Culmine todas las unidades');
  check('la evaluación está bloqueada hasta culminar las unidades', quizLockedBefore);

  await sp.locator('.reflection textarea').first().fill('Verificaría primero la competencia de la autoridad y la norma aplicable.');
  await sp.getByRole('button', { name: 'Guardar reflexión' }).first().click();
  await wait(400);
  for (let i = 0; i < 4; i++) {
    await sp.getByRole('button', { name: 'Marcar como culminada' }).first().click();
    await wait(250);
  }
  await sp.waitForSelector('text=Enviar evaluación');
  check('culminar 4 unidades habilita la evaluación', true);

  const correct1 = [0, 1, 0, 2, 0];
  // Respuestas del módulo 1 (índices): 0,1,0,1,2 → las probamos con las correctas reales
  // Respuestas correctas del módulo 1 (Fundamentos de la gestión ambiental)
  const realCorrect1 = [1, 0, 1, 1, 1];
  for (let i = 0; i < 5; i++) {
    await sp.locator(`input[name="q-1-${i}"]`).nth(realCorrect1[i]).check();
  }
  await sp.getByRole('button', { name: 'Enviar evaluación' }).click();
  await sp.waitForSelector('text=Aprobada');
  check('evaluación del módulo 1 puntúa 100 y aprueba', (await sp.locator('.result').innerText()).includes('100/100'));
  await sp.screenshot({ path: `${SHOTS}/student-modulo1.png`, fullPage: true });

  // Módulo 2 (Legislación) ya disponible
  await sp.goto(BASE + '#/clase/modulo/2', { waitUntil: 'networkidle' });
  await sp.waitForSelector('text=Marcar como culminada');
  check('módulo 2 se habilita al aprobar el módulo 1', !(await sp.locator('main').innerText()).includes('bloqueado'));
  for (let i = 0; i < 4; i++) {
    await sp.getByRole('button', { name: 'Marcar como culminada' }).first().click();
    await wait(250);
  }
  await sp.waitForSelector('text=Enviar evaluación');
  // Respuestas correctas del módulo 2 (Legislación Ambiental)
  const realCorrect2 = [0, 1, 0, 1, 2];
  for (let i = 0; i < 5; i++) {
    await sp.locator(`input[name="q-2-${i}"]`).nth(realCorrect2[i]).check();
  }
  await sp.getByRole('button', { name: 'Enviar evaluación' }).click();
  await sp.waitForSelector('text=Aprobada');
  check('evaluación del módulo 2 aprueba', true);

  // Módulo 3 (Áreas protegidas) se habilita al aprobar el módulo 2
  await sp.goto(BASE + '#/clase/modulo/3', { waitUntil: 'networkidle' });
  await sp.waitForSelector('text=Marcar como culminada');
  check('módulo 3 se habilita al aprobar el módulo 2', !(await sp.locator('main').innerText()).includes('bloqueado'));

  /* ---------- 3. Sala de simulación ---------- */
  await sp.goto(BASE + '#/clase/simulacion/sim-control', { waitUntil: 'networkidle' });
  await sp.waitForSelector('.option-btn');
  for (let step = 0; step < 4; step++) {
    await sp.locator('.option-btn').nth(0).click();
    await sp.waitForSelector('.feedback');
    const fb = await sp.locator('.feedback').innerText();
    check(`simulación paso ${step + 1}: retroalimentación correcta`, fb.includes('Correcto'));
    if (step < 3) {
      await sp.getByRole('button', { name: /Siguiente paso/ }).click();
    }
  }
  await sp.getByRole('button', { name: /Ver acta/ }).click();
  await sp.waitForSelector('.acta');
  check('acta final con 100/100', (await sp.locator('.acta-score').innerText()).includes('100'));
  await sp.screenshot({ path: `${SHOTS}/student-acta.png`, fullPage: true });

  /* ---------- 4. Chat del estudiante ---------- */
  await sp.goto(BASE + '#/clase/chat', { waitUntil: 'networkidle' });
  await sp.waitForSelector('.chat-form textarea');
  await sp.fill('.chat-form textarea', 'Hola a todos desde el aula');
  await sp.getByRole('button', { name: /Enviar/ }).click();
  await sp.waitForSelector('text=Hola a todos desde el aula');
  check('el estudiante envía un mensaje al chat', true);

  /* ---------- 5. Administrador: entra con su cuenta y ve el avance ---------- */
  const admin = await newPage();
  const ap = admin.page;
  await ap.goto(BASE + '#/admin', { waitUntil: 'networkidle' });
  await ap.waitForSelector('text=Acceso restringido');
  check('el panel de administración pide inicio de sesión', true);
  await ap.getByRole('button', { name: /Iniciar sesión/ }).click();
  await ap.waitForSelector('h1:has-text("Avance en tiempo real")', { timeout: 15000 });
  await ap.waitForSelector('text=María Gómez');
  check('el administrador ve al estudiante en el centro de mando', true);
  const kpis = await ap.locator('.kpis').evaluate((el) => el.textContent);
  check('indicadores: participantes y en línea', kpis.includes('Participantes') && kpis.includes('En línea'));
  const rowText = await ap.locator('.a-table tbody').innerText();
  check('la tabla refleja las dos evaluaciones aprobadas', rowText.includes('4/4') && rowText.includes('eval 100'), rowText.replace(/\s+/g, ' ').slice(0, 160));
  // Tiempo real: el estudiante guarda una reflexión mientras el administrador mira el centro de mando.
  await sp.goto(BASE + '#/clase/modulo/2', { waitUntil: 'networkidle' });
  await sp.waitForSelector('.reflection textarea');
  await sp.locator('.reflection textarea').nth(1).fill('Una reflexión nueva para la prueba de tiempo real.');
  await sp.getByRole('button', { name: 'Guardar reflexión' }).nth(1).click();
  await ap.waitForSelector('.feed-list >> text=envió una reflexión', { timeout: 15000 });
  check('el administrador recibe la actividad en vivo sin recargar', true);
  // El estudiante queda en el chat para recibir el anuncio en vivo.
  await sp.goto(BASE + '#/clase/chat', { waitUntil: 'networkidle' });
  await sp.waitForSelector('text=Hola a todos desde el aula');
  await ap.screenshot({ path: `${SHOTS}/admin-centro.png`, fullPage: true });

  // Admin ve el mensaje del estudiante en el chat
  await ap.goto(BASE + '#/admin/chat', { waitUntil: 'networkidle' });
  await ap.waitForSelector('text=Hola a todos desde el aula');
  check('el administrador lee el chat del estudiante', true);
  await ap.fill('.chat-form textarea', 'Bienvenidos al curso. Revisen el Módulo 2.');
  await ap.getByRole('button', { name: /Enviar/ }).click();
  await ap.waitForSelector('text=Revisen el Módulo 2');
  check('el administrador publica un anuncio', true);

  // Configuración
  await ap.goto(BASE + '#/admin/config', { waitUntil: 'networkidle' });
  await ap.waitForSelector('text=Guardar cambios');
  await ap.getByRole('button', { name: 'Guardar cambios' }).click();
  await ap.waitForSelector('text=Configuración guardada');
  check('la configuración se guarda', true);

  /* ---------- 6. El estudiante recibe el anuncio ---------- */
  await sp.waitForSelector('text=Revisen el Módulo 2', { timeout: 15000 });
  check('el estudiante recibe el anuncio de la administración en vivo', true);
  await sp.screenshot({ path: `${SHOTS}/student-chat.png`, fullPage: false });

  /* ---------- 7. Separación de roles ---------- */
  const anon = await newPage();
  await anon.page.goto(BASE + '#/admin', { waitUntil: 'networkidle' });
  await anon.page.waitForSelector('text=Acceso restringido');
  check('un visitante sin sesión no entra al centro de mando', true);
  await anon.page.goto(BASE + '#/clase', { waitUntil: 'networkidle' });
  await anon.page.waitForSelector('#student-name');
  check('un visitante sin nombre es enviado a la entrada', true);
  await anon.ctx.close();

  /* ---------- 8. Móvil ---------- */
  const mobile = await newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
  await mobile.page.goto(BASE + '#/', { waitUntil: 'networkidle' });
  await mobile.page.fill('#student-name', 'Luis Ortega');
  await mobile.page.getByRole('button', { name: /Entrar a la clase/ }).click();
  await mobile.page.waitForSelector('h1:has-text("Hola")');
  const overflow = await mobile.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('móvil del estudiante sin desbordamiento', overflow <= 0, `desbordamiento=${overflow}px`);
  await mobile.page.screenshot({ path: `${SHOTS}/student-mobile.png`, fullPage: false });
  await mobile.ctx.close();

  const adminMobile = await newPage({ viewport: { width: 390, height: 844 } });
  await adminMobile.page.goto(BASE + '#/admin', { waitUntil: 'networkidle' });
  await adminMobile.page.evaluate(() => localStorage.setItem('harness-admin', '1'));
  await adminMobile.page.reload({ waitUntil: 'networkidle' });
  await adminMobile.page.waitForSelector('text=Avance en tiempo real', { timeout: 15000 });
  const aOverflow = await adminMobile.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('móvil del administrador sin desbordamiento', aOverflow <= 0, `desbordamiento=${aOverflow}px`);
  await adminMobile.ctx.close();

  check('sin errores de consola ni de página', errors.length === 0, errors.slice(0, 4).join(' | '));
  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log(`\nResultado: ${results.length - failed.length}/${results.length} comprobaciones correctas`);
  if (errors.length) console.log('Errores:', errors.slice(0, 6));
  process.exit(failed.length ? 1 : 0);
})().catch(async (e) => {
  console.error('ERROR E2E:', e.message);
  process.exit(2);
});
