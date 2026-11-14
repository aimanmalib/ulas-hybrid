import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { pwaUlas } from './scripts/pwa-vite.ts';

// Mod `e2e` (Playwright sahaja): konfigurasi web Firebase SINTETIK supaya laluan "Tulis kit" memanggil awan yang dipalsukan
// oleh `page.route`. Binaan biasa sentiasa membaca config/firebase.web.json.
const firebaseE2e = fileURLToPath(new URL('./e2e/firebase.web.e2e.json', import.meta.url));
const akar = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig(({ mode }) => ({
  plugins: [react(), pwaUlas(akar)],
  resolve: {
    alias: mode === 'e2e' ? [{ find: /^.*\/config\/firebase\.web\.json$/, replacement: firebaseE2e }] : [],
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      // Service worker = entri kedua, keluar sebagai /sw.js tanpa hash (skop akar, PRD §4.9).
      input: { index: fileURLToPath(new URL('./index.html', import.meta.url)), sw: fileURLToPath(new URL('./src/pwa/sw.ts', import.meta.url)) },
      output: { entryFileNames: (c) => (c.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js') },
    },
  },
  css: {
    modules: { localsConvention: 'camelCaseOnly' },
  },
}));
