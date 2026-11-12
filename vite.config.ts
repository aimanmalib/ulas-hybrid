import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Mod `e2e` (Playwright sahaja): konfigurasi web Firebase SINTETIK supaya laluan "Tulis kit" memanggil awan yang dipalsukan
// oleh `page.route`. Binaan biasa sentiasa membaca config/firebase.web.json.
const firebaseE2e = fileURLToPath(new URL('./e2e/firebase.web.e2e.json', import.meta.url));

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve: {
    alias: mode === 'e2e' ? [{ find: /^.*\/config\/firebase\.web\.json$/, replacement: firebaseE2e }] : [],
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  css: {
    modules: { localsConvention: 'camelCaseOnly' },
  },
}));
