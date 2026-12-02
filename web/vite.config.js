import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// La página se publica en https://makore-0612.github.io/energia_datosmasivos/
export default defineConfig({
  plugins: [react()],
  base: '/energia_datosmasivos/',
  // La pestaña Theory muestra fragmentos de src/*.py (fuera de web/) importados como texto
  server: { fs: { allow: ['..'] } }
});
