/* Pruebas de humo de Charla (interfaz de la APK) en Chromium con viewport de móvil.
 *
 * Uso:
 *   python3 -m http.server 8123 --directory apps/charla/android/app/src/main/assets/web
 *   CHARLA_URL=http://localhost:8123/index.html node apps/charla/tests/web/smoke.cjs
 */
const { chromium } = require('playwright');
const assert = require('assert');

const BASE = process.env.CHARLA_URL || 'http://localhost:8123/index.html';
const SHOTS = process.env.CHARLA_SHOTS || '';
const PASS = 'secreto123';
const EXPORT_PASS = 'exportar1';

const results = [];

async function step(name, fn) {
    try {
        await fn();
        results.push({ name, ok: true });
        console.log('  ok   ' + name);
    } catch (err) {
        results.push({ name, ok: false, message: err.message });
        console.log('  FAIL ' + name + ' -> ' + err.message);
    }
}

async function shot(page, name) {
    if (SHOTS) await page.screenshot({ path: SHOTS + '/' + name + '.png' });
}

async function openApp(browser, errors) {
    const context = await browser.newContext({
        viewport: { width: 412, height: 915 },
        isMobile: true,
        hasTouch: true,
        locale: 'es-ES'
    });
    const page = await context.newPage();
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
    page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));
    await page.goto(BASE);
    return { context, page };
}

(async () => {
    const browser = await chromium.launch();
    const errors = [];
    const ana = await openApp(browser, errors);
    const p = ana.page;

    await step('bienvenida visible y con fondo oscuro', async () => {
        await p.getByRole('button', { name: 'Entrar al chat' }).waitFor({ timeout: 10000 });
        const bg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
        assert.notStrictEqual(bg, 'rgba(0, 0, 0, 0)');
        assert.ok(!/255, 255, 255/.test(bg), 'fondo blanco: ' + bg);
        await shot(p, '01-bienvenida');
    });

    await step('alta con apodo corto rechazada', async () => {
        await p.fill('#nickname', 'A');
        await p.getByRole('button', { name: 'Entrar al chat' }).click();
        await p.getByText('El apodo debe tener entre 2 y 20 caracteres').waitFor();
    });

    await step('alta con apodo válido', async () => {
        await p.fill('#nickname', 'Ana');
        await p.getByRole('button', { name: 'Entrar al chat' }).click();
        await p.getByText('Hola, Ana').waitFor();
    });

    await step('crear sala General', async () => {
        await p.getByRole('button', { name: 'Nueva sala' }).click();
        await p.fill('#room-name', 'General');
        await p.getByRole('button', { name: 'Crear sala' }).click();
        await p.getByText('# General').waitFor();
    });

    await step('mensaje normal se muestra', async () => {
        await p.fill('textarea[name="text"]', 'Hola a todos');
        await p.getByRole('button', { name: 'Enviar' }).click();
        await p.locator('.msg--mine', { hasText: 'Hola a todos' }).waitFor();
    });

    await step('modo cifrado exige contraseña de 4+ caracteres', async () => {
        await p.locator('[data-act="toggle-secret"]').click();
        assert.strictEqual(await p.locator('[data-act="toggle-secret"]').getAttribute('aria-pressed'), 'true');
        await p.fill('input[name="secretPass"]', 'abc');
        await p.fill('textarea[name="text"]', 'no debe enviarse');
        await p.getByRole('button', { name: 'Enviar' }).click();
        await p.getByText('La contraseña del mensaje necesita al menos 4 caracteres').waitFor();
        assert.strictEqual(await p.locator('.msg', { hasText: 'no debe enviarse' }).count(), 0);
    });

    await step('mensaje cifrado se envía y su autor lo ve abierto', async () => {
        await p.fill('input[name="secretPass"]', PASS);
        await p.fill('textarea[name="text"]', 'Dato privado');
        await p.getByRole('button', { name: 'Enviar' }).click();
        await p.getByText('Cifrado · abierto').waitFor();
        await p.getByText('Dato privado').waitFor();
        await shot(p, '02-sala-cifrado');
    });

    await step('texto con HTML se muestra como texto, sin ejecutarse', async () => {
        await p.locator('[data-act="toggle-secret"]').click();
        const payload = '<img src=x onerror="document.title=1">';
        await p.fill('textarea[name="text"]', payload);
        await p.getByRole('button', { name: 'Enviar' }).click();
        await p.getByText(payload).waitFor();
        assert.strictEqual(await p.locator('.messages img').count(), 0);
    });

    await step('tras recargar, el mensaje cifrado aparece bloqueado', async () => {
        await p.reload();
        await p.getByText('Hola, Ana').waitFor();
        await p.locator('.room').first().click();
        await p.getByText('Mensaje cifrado').waitFor();
    });

    await step('contraseña incorrecta no abre el mensaje', async () => {
        await p.fill('input[name="pass"]', 'nope-nope');
        await p.getByRole('button', { name: 'Abrir' }).click();
        await p.getByText('Contraseña incorrecta').waitFor();
        assert.strictEqual(await p.getByText('Dato privado').count(), 0);
    });

    await step('contraseña correcta abre el mensaje', async () => {
        await p.fill('input[name="pass"]', PASS);
        await p.getByRole('button', { name: 'Abrir' }).click();
        await p.getByText('Dato privado').waitFor();
    });

    let code = '';
    await step('compartir sala genera código CHARLA1 cifrado', async () => {
        await p.getByRole('button', { name: 'Compartir sala' }).click();
        await p.fill('#export-pass', EXPORT_PASS);
        await p.fill('#export-pass2', EXPORT_PASS);
        await p.getByRole('button', { name: 'Generar código' }).click();
        await p.locator('.code').waitFor();
        code = (await p.locator('.code').textContent()).trim();
        assert.ok(code.startsWith('CHARLA1:'), 'código: ' + code.slice(0, 20));
        assert.ok(!code.includes('Hola a todos'), 'el código no debe contener texto en claro');
        await shot(p, '03-compartir');
        await p.getByRole('button', { name: 'Cerrar' }).click();
    });

    await step('botón atrás: primero sale de la sala, luego indica que no lo gestiona', async () => {
        const first = await p.evaluate(() => window.charlaBack());
        assert.strictEqual(first, true);
        await p.getByText('Hola, Ana').waitFor();
        const second = await p.evaluate(() => window.charlaBack());
        assert.strictEqual(second, false);
    });

    await step('ajustes: cambiar apodo', async () => {
        await p.getByRole('button', { name: 'Ajustes' }).click();
        await p.fill('#settings-nick', 'Carla');
        await p.getByRole('button', { name: 'Guardar apodo' }).click();
        await p.getByText('Hola, Carla').waitFor();
    });

    await step('sin scroll horizontal a 360 px', async () => {
        await p.setViewportSize({ width: 360, height: 740 });
        const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(overflow <= 0, 'desbordamiento de ' + overflow + ' px');
        await p.setViewportSize({ width: 412, height: 915 });
    });

    const beto = await openApp(browser, errors);
    const b = beto.page;

    await step('importar código en otro dispositivo', async () => {
        await b.getByRole('button', { name: 'Entrar al chat' }).waitFor({ timeout: 10000 });
        await b.fill('#nickname', 'Beto');
        await b.getByRole('button', { name: 'Entrar al chat' }).click();
        await b.getByText('Hola, Beto').waitFor();
        await b.getByRole('button', { name: 'Importar código' }).click();
        await b.fill('#import-code', code);
        await b.fill('#import-pass', EXPORT_PASS);
        await b.getByRole('button', { name: 'Importar sala' }).click();
        await b.getByText('importada con 3 mensajes').waitFor();
    });

    await step('la sala importada conserva mensajes normales y cifrados', async () => {
        await b.locator('.room', { hasText: 'General' }).click();
        await b.getByText('Hola a todos').waitFor();
        assert.strictEqual(await b.locator('.msg--secret').count(), 1);
        await b.getByText('Mensaje cifrado').waitFor();
        await shot(b, '04-importada');
    });

    await step('importar el mismo código otra vez no duplica mensajes', async () => {
        await b.getByRole('button', { name: 'Volver a salas' }).click();
        await b.getByRole('button', { name: 'Importar código' }).click();
        await b.fill('#import-code', code);
        await b.fill('#import-pass', EXPORT_PASS);
        await b.getByRole('button', { name: 'Importar sala' }).click();
        await b.getByText('actualizada: 0 mensajes nuevos').waitFor();
    });

    await step('contraseña errónea al importar muestra error', async () => {
        await b.getByRole('button', { name: 'Importar código' }).click();
        await b.fill('#import-code', code);
        await b.fill('#import-pass', 'mala-pass');
        await b.getByRole('button', { name: 'Importar sala' }).click();
        await b.getByText('Contraseña incorrecta').waitFor();
        await b.getByRole('button', { name: 'Cerrar' }).click();
    });

    await step('Beto responde y puede borrar la sala', async () => {
        await b.locator('.room', { hasText: 'General' }).click();
        await b.fill('textarea[name="text"]', 'Hola Ana');
        await b.getByRole('button', { name: 'Enviar' }).click();
        await b.locator('.msg--mine', { hasText: 'Hola Ana' }).waitFor();
        await b.getByRole('button', { name: 'Borrar sala' }).click();
        await b.getByRole('button', { name: 'Sí, borrar sala' }).click();
        await b.getByText('Aún no tienes salas').waitFor();
    });

    await step('borrar todos los datos devuelve a la bienvenida', async () => {
        await p.getByRole('button', { name: 'Ajustes' }).click();
        await p.getByRole('button', { name: 'Borrar todos los datos' }).click();
        await p.getByRole('button', { name: 'Sí, borrar todo' }).click();
        await p.getByRole('button', { name: 'Entrar al chat' }).waitFor();
        const stored = await p.evaluate(() => localStorage.getItem('charla.v2'));
        assert.strictEqual(stored, null);
    });

    await browser.close();

    const failed = results.filter((r) => !r.ok);
    console.log('');
    console.log('Pasos: ' + results.length + ' · correctos: ' + (results.length - failed.length) + ' · fallidos: ' + failed.length);
    if (errors.length) {
        console.log('Errores de consola / página:');
        errors.forEach((e) => console.log('  - ' + e));
    }
    if (failed.length || errors.length) process.exit(1);
    console.log('Sin errores de consola ni de página.');
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
