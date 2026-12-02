import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { handler } from '../backend/index';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
const HERE = dirname(fileURLToPath(import.meta.url));

const DIST = join(HERE, '..', 'dist-local');
const PORT = Number(process.env.PORT ?? 4180);
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

http
  .createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/__ws') {
      const id = url.searchParams.get('conn') ?? '';
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
      res.write(': open\n\n');
      const sinks = ((globalThis as any).__wsSinks ??= new Map());
      sinks.set(id, (payload: unknown) => res.write(`data: ${JSON.stringify(payload)}\n\n`));
      req.on('close', () => sinks.delete(id));
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const raw = Buffer.concat(chunks).toString('utf8');
      const event = {
        httpMethod: req.method,
        path: url.pathname,
        headers: req.headers,
        body: raw || null,
        queryStringParameters: Object.fromEntries(url.searchParams),
      };
      const out: any = await (handler as any)(event);
      res.writeHead(out.statusCode, { 'content-type': 'application/json' });
      res.end(out.body);
      return;
    }
    const p = url.pathname === '/' ? '/index.html' : url.pathname;
    const file = normalize(join(DIST, p));
    if (!file.startsWith(DIST)) {
      res.writeHead(403);
      res.end('forbidden');
      return;
    }
    try {
      const data = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('not found');
    }
  })
  .listen(PORT, () => console.log(`listening ${PORT}`));
