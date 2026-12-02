// Recorrido de las funciones nuevas: calendario, repositorio, clases, foro, portafolio y equipo.
// Cuatro sesiones: estudiante, administrador (propietario), colega invitado y personal sin permisos.
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');

const BASE = process.env.BASE_URL || 'http://localhost:4180/';
const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}${extra ? ` (${extra})` : ''}`);
};
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  async function session(name) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await ctx.newPage();
    page.on('dialog', (d) => d.accept());
    page.on('pageerror', (e) => errors.push(`${name} pageerror: ${e}`));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource|ERR_|net::|net-/.test(m.text())) errors.push(`${name} console: ${m.text()}`);
    });
    return { ctx, page };
  }

  const admin = await session('admin');
  const ap = admin.page;
  const stu = await session('estudiante');
  const sp = stu.page;

  /* ---------- Estudiante entra y deja abiertas las secciones en vivo ---------- */
  await sp.goto(BASE + '#/', { waitUntil: 'networkidle' });
  await sp.fill('#student-name', 'Samuel Torres');
  await sp.getByRole('button', { name: /Entrar a la clase/ }).click();
  await sp.waitForSelector('h1:has-text("Hola")');

  await sp.goto(BASE + '#/clase/programa', { waitUntil: 'networkidle' });
  check('programa muestra la bienvenida del prototipo', (await sp.locator('main').innerText()).includes('La conservación comienza con el conocimiento'));
  check('programa lista las cinco orientaciones', (await sp.locator('.orient li').count()) === 5);
  check('programa incluye las unidades de los tres módulos', (await sp.locator('.program-unit').count()) === 12);

  await sp.goto(BASE + '#/clase/calendario', { waitUntil: 'networkidle' });
  await sp.waitForSelector('text=Calendario académico');
  check('calendario carga la sección del estudiante', true);

  /* ---------- Administrador publica una actividad ---------- */
  await ap.goto(BASE + '#/admin', { waitUntil: 'networkidle' });
  await ap.waitForSelector('text=Acceso restringido');
  await ap.getByRole('button', { name: /Iniciar sesión/ }).click();
  await ap.waitForSelector('h1:has-text("Avance en tiempo real")', { timeout: 15000 });

  await ap.goto(BASE + '#/admin/calendario', { waitUntil: 'networkidle' });
  await ap.waitForSelector('text=Nueva actividad');
  await ap.getByLabel('Fecha').fill('2026-12-15');
  await ap.getByLabel('Hora (opcional)').fill('09:30');
  await ap.locator('form[aria-label="Nueva actividad"] select').selectOption('evaluacion');
  await ap.getByLabel('Título').fill('Evaluación del Módulo 1');
  await ap.getByLabel('Descripción').fill('Prueba escrita sobre legislación ambiental.');
  await ap.getByRole('button', { name: 'Publicar actividad' }).click();
  await ap.waitForSelector('text=Actividad publicada');
  check('el administrador publica una actividad del calendario', true);

  // El estudiante ve la actividad sin recargar la página
  await sp.waitForSelector('text=Evaluación del Módulo 1', { timeout: 15000 });
  check('el calendario del estudiante se actualiza en vivo', true);
  await sp.screenshot({ path: path.join(SHOTS, 'f-student-calendario.png') });

  /* ---------- Repositorio y clases grabadas ---------- */
  await ap.goto(BASE + '#/admin/recursos', { waitUntil: 'networkidle' });
  await ap.waitForSelector('text=Nuevo recurso');
  await ap.getByLabel('Título').fill('Guía de patrullaje fronterizo');
  await ap.getByLabel('Tipo de recurso').selectOption('PDF');
  await ap.getByLabel('Módulo').selectOption('1');
  await ap.getByLabel('Enlace (https://)').fill('http://ejemplo.org/guia.pdf');
  await ap.getByRole('button', { name: 'Publicar recurso' }).click();
  await ap.waitForSelector('text=El enlace del recurso debe comenzar con https://', { timeout: 10000 }).catch(() => undefined);
  const httpBlocked = (await ap.locator('.notice-error').count()) > 0;
  check('el repositorio rechaza enlaces sin https', httpBlocked);
  await ap.getByLabel('Enlace (https://)').fill('https://ejemplo.org/guia.pdf');
  await ap.getByRole('button', { name: 'Publicar recurso' }).click();
  await ap.waitForSelector('text=Recurso publicado en el repositorio.');
  check('el administrador publica un recurso con enlace https', true);

  await ap.goto(BASE + '#/admin/clases', { waitUntil: 'networkidle' });
  await ap.waitForSelector('text=Nueva clase grabada');
  await ap.getByLabel('Título').fill('Clase: legislación ambiental');
  await ap.getByLabel('Módulo').selectOption('1');
  await ap.getByLabel('Enlace del video (https://, YouTube o Vimeo)').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await ap.getByRole('button', { name: 'Publicar clase' }).click();
  await ap.waitForSelector('text=Clase publicada.');
  check('el administrador publica una clase grabada', true);

  await sp.goto(BASE + '#/clase/recursos', { waitUntil: 'networkidle' });
  await sp.waitForSelector('text=Guía de patrullaje fronterizo');
  check('el repositorio muestra el recurso al estudiante', true);
  await sp.getByRole('button', { name: 'Módulo 2' }).click();
  check('el filtro por módulo oculta recursos de otros módulos', (await sp.locator('text=Guía de patrullaje fronterizo').count()) === 0);
  await sp.getByRole('button', { name: 'Módulo 1' }).click();

  await sp.goto(BASE + '#/clase/clases', { waitUntil: 'networkidle' });
  await sp.waitForSelector('text=Clase: legislación ambiental');
  check('la clase de YouTube se incrusta en el aula', (await sp.locator('iframe[src*="youtube.com/embed/dQw4w9WgXcQ"]').count()) >= 1);

  /* ---------- Foro en vivo con moderación ---------- */
  await sp.goto(BASE + '#/clase/foro', { waitUntil: 'networkidle' });
  await sp.waitForSelector('#foro-text');
  await sp.fill('#foro-text', '¿Qué prueba documenta una tala no autorizada?');
  await sp.getByRole('button', { name: 'Publicar aporte' }).click();
  await sp.waitForSelector('text=¿Qué prueba documenta una tala no autorizada?');
  check('el estudiante publica en el foro', true);

  await ap.goto(BASE + '#/admin/foro', { waitUntil: 'networkidle' });
  await ap.waitForSelector('text=Participaciones');
  await ap.waitForSelector('text=¿Qué prueba documenta una tala no autorizada?');
  check('la moderación del foro muestra la publicación', true);
  await ap.screenshot({ path: path.join(SHOTS, 'f-admin-foro.png') });

  await ap.getByRole('button', { name: /Eliminar publicación de Samuel Torres/ }).click();
  await sp.waitForSelector('text=¿Qué prueba documenta una tala no autorizada?', { state: 'detached', timeout: 15000 });
  check('la moderación borra la publicación y el estudiante la ve desaparecer en vivo', true);

  /* ---------- Portafolio docente ---------- */
  await ap.goto(BASE + '#/admin/portafolio', { waitUntil: 'networkidle' });
  await ap.waitForSelector('text=Portafolio docente');
  await ap.getByLabel('Nombre completo').fill('Dra. Ana Morales');
  await ap.getByLabel('Cargo').fill('Especialista en áreas protegidas');
  await ap.getByLabel('Formación').fill('Licenciatura en Ciencias Ambientales');
  await ap.getByLabel('Experiencia').fill('Patrullajes y vigilancia territorial en zonas fronterizas.');
  await ap.getByRole('button', { name: 'Guardar portafolio' }).click();
  await ap.waitForSelector('text=Portafolio actualizado');
  await sp.goto(BASE + '#/clase/docentes', { waitUntil: 'networkidle' });
  await sp.waitForSelector('h1:has-text("Dra. Ana Morales")');
  check('el portafolio docente se publica para los estudiantes', true);

  /* ---------- Equipo: invitación y aceptación ---------- */
  await ap.goto(BASE + '#/admin/equipo', { waitUntil: 'networkidle' });
  await ap.waitForSelector('text=Equipo de administración');
  check('el equipo muestra al propietario', (await ap.locator('.admin-list').innerText()).includes('Propietario'));
  await ap.getByLabel('Correo electrónico').fill('colega@example.com');
  await ap.getByRole('button', { name: 'Crear invitación' }).click();
  await ap.waitForSelector('.invite-link');
  const joinUrl = await ap.locator('.invite-link').innerText();
  const code = /appdeploy_invite=([A-Z0-9]+)/.exec(joinUrl)?.[1] ?? '';
  check('la invitación entrega un enlace con código', code.length >= 6, code);

  // Personal sin permisos: no entra al centro de mando
  const staff = await session('personal');
  await staff.page.goto(BASE + '#/admin', { waitUntil: 'networkidle' });
  await staff.page.evaluate(() => localStorage.setItem('harness-token', 'staff-token'));
  await staff.page.reload({ waitUntil: 'networkidle' });
  await staff.page.waitForSelector('text=Sin permisos');
  check('el personal sin rol de administrador no entra al panel', true);
  await staff.ctx.close();

  // Colega acepta la invitación con su propia cuenta
  const colega = await session('colega');
  const cp = colega.page;
  await cp.goto(BASE + `#/unirse?appdeploy_invite=${code}`, { waitUntil: 'networkidle' });
  await cp.evaluate(() => localStorage.setItem('harness-token', 'colega-token'));
  await cp.reload({ waitUntil: 'networkidle' });
  await cp.waitForSelector('text=Aceptar invitación');
  await cp.getByRole('button', { name: 'Aceptar invitación' }).click();
  await cp.waitForSelector('text=Invitación aceptada');
  check('el colega acepta la invitación con su cuenta', true);
  await cp.goto(BASE + '#/admin', { waitUntil: 'networkidle' });
  await cp.waitForSelector('h1:has-text("Avance en tiempo real")', { timeout: 15000 });
  check('el colega entra al centro de mando como administrador', true);
  await cp.screenshot({ path: path.join(SHOTS, 'f-colega-admin.png') });
  await colega.ctx.close();

  // El administrador ve al nuevo miembro en el equipo
  await ap.goto(BASE + '#/admin/config', { waitUntil: 'networkidle' });
  await ap.goto(BASE + '#/admin/equipo', { waitUntil: 'networkidle' });
  await ap.waitForSelector('text=Colega Docente');
  check('el equipo lista al nuevo administrador', true);

  await admin.ctx.close();
  await stu.ctx.close();
  await browser.close();

  check('sin errores de página ni de consola en las funciones nuevas', errors.length === 0, errors.slice(0, 3).join(' | '));
  const failed = results.filter((r) => !r.ok);
  console.log(`\nResultado: ${results.length - failed.length}/${results.length} comprobaciones correctas`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error('ERROR E2E:', e.message);
  process.exit(2);
});
