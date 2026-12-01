import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relativo: la app funciona en cualquier subruta de hosting estático.
export default defineConfig({
  base: './',
  plugins: [react()],
});
