import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { pwaUlas } from './scripts/pwa-vite.ts';

// Mod `e2e` (Playwright sahaja): konfigurasi web Firebase SINTETIK supaya laluan "Tulis kit" memanggil awan yang dipalsukan
// oleh `page.route`. Binaan biasa sentiasa membaca config/firebase.web.json.
const firebaseE2e = fileURLToPath(new URL('./e2e/firebase.web.e2e.json', import.meta.url));
const akar = fileURLToPath(new URL('.', import.meta.url));

// apiKey web Firebase tidak dikomit (D48; pagar menolak bentuk kunci dalam pohon). Binaan `production` sahaja membacanya dari
// ULAS_FIREBASE_API_KEY atau fail pemilik state/hackathon-ulas-firebase-config.json (diabaikan git). Tiada = kosong = kit templat.
export function kunciWebFirebase(mode: string, env: Record<string, string | undefined> = process.env, fail = `${akar}state/hackathon-ulas-firebase-config.json`): string {
  if (mode !== 'production') return '';
  if (env.ULAS_FIREBASE_API_KEY) return env.ULAS_FIREBASE_API_KEY;
  if (!existsSync(fail)) return '';
  const k: unknown = (JSON.parse(readFileSync(fail, 'utf8')) as { apiKey?: unknown }).apiKey;
  return typeof k === 'string' ? k : '';
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), pwaUlas(akar)],
  define: { 'import.meta.env.VITE_ULAS_FIREBASE_API_KEY': JSON.stringify(kunciWebFirebase(mode)) },
  resolve: {
    alias: mode === 'e2e' ? [{ find: /^.*\/config\/firebase\.web\.json$/, replacement: firebaseE2e }] : [],
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      // Service worker = entri kedua, keluar sebagai /sw.js tanpa hash (skop akar, PRD §4.9).
      input: { index: fileURLToPath(new URL('./index.html', import.meta.url)), sw: fileURLToPath(new URL('./src/sw.ts', import.meta.url)) },
      output: { entryFileNames: (c) => (c.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js') },
    },
  },
  css: {
    modules: { localsConvention: 'camelCaseOnly' },
  },
}));
