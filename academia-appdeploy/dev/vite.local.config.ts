import base from '../vite.config';

// Compilación local: @appdeploy/client se sustituye por un doble para pruebas.
const cfg: any = base;
export default {
  ...cfg,
  root: new URL('..', import.meta.url).pathname,
  resolve: { alias: { '@appdeploy/client': new URL('./shims/appdeploy-client.ts', import.meta.url).pathname } },
  build: { ...cfg.build, outDir: 'dist-local', emptyOutDir: true },
};
