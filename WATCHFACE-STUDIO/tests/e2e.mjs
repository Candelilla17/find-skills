// Ejecuta las pruebas de navegador (Playwright) contra un servidor local temporal.
// Requiere Playwright instalado en el entorno (el navegador Chromium debe estar disponible).
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearServidor } from '../servidor.mjs';

const CARPETA = join(dirname(fileURLToPath(import.meta.url)), 'e2e');

const servidor = crearServidor();
await new Promise((resolver) => servidor.listen(0, '127.0.0.1', resolver));
const { port } = servidor.address();
const base = `http://127.0.0.1:${port}`;

let archivosConFallos = 0;
try {
  const archivos = readdirSync(CARPETA).filter((f) => f.endsWith('.cjs')).sort();
  for (const archivo of archivos) {
    console.log(`\n== ${archivo} ==`);
    // spawn asíncrono: el servidor corre en este mismo proceso y no debe bloquearse.
    const codigo = await new Promise((resolver) => {
      const hijo = spawn(process.execPath, [join(CARPETA, archivo)], {
        stdio: 'inherit',
        env: { ...process.env, BASE_URL: base },
      });
      hijo.on('close', (c) => resolver(c));
    });
    if (codigo !== 0) archivosConFallos++;
  }
} finally {
  servidor.close();
}

console.log(archivosConFallos
  ? `\n${archivosConFallos} archivo(s) de pruebas con fallos.`
  : '\nTodas las pruebas de navegador pasaron.');
process.exitCode = archivosConFallos ? 1 : 0;
