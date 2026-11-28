// Servidor estático mínimo sin dependencias.
// Los módulos ES y los archivos JSON necesitan servirse por HTTP (no funcionan con file://).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(fileURLToPath(new URL('.', import.meta.url)));

const TIPOS_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

export function crearServidor(raiz = RAIZ) {
  const base = resolve(raiz);
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      let ruta = decodeURIComponent(url.pathname);
      if (ruta.endsWith('/')) ruta += 'index.html';
      const archivo = resolve(join(base, ruta));
      if (archivo !== base && !archivo.startsWith(base + sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Prohibido');
      }
      const info = await stat(archivo);
      if (!info.isFile()) throw new Error('No es un archivo');
      const contenido = await readFile(archivo);
      res.writeHead(200, {
        'Content-Type': TIPOS_MIME[extname(archivo).toLowerCase()] ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      res.end(contenido);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('No encontrado');
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const puerto = Number(process.env.PORT) || 8080;
  crearServidor().listen(puerto, () => {
    console.log(`WatchFace Studio disponible en http://localhost:${puerto}`);
  });
}
