import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { pwaUlas } from './scripts/pwa-vite.ts';
import { metaLaman, type ConfigLaman } from './scripts/meta-laman.ts';

// Mod `e2e` (Playwright sahaja): konfigurasi web Firebase SINTETIK supaya laluan "Tulis kit" memanggil awan yang dipalsukan
// oleh `page.route`. Binaan biasa sentiasa membaca config/firebase.web.json.
const firebaseE2e = fileURLToPath(new URL('./e2e/firebase.web.e2e.json', import.meta.url));
const akar = fileURLToPath(new URL('.', import.meta.url));
const laman = JSON.parse(readFileSync(`${akar}config/laman.json`, 'utf8')) as ConfigLaman;

// apiKey web Firebase dan site key App Check tidak dikomit (D48, D49; pagar menolak bentuk kunci dalam pohon). Binaan
// `production` sahaja membacanya dari env (ULAS_FIREBASE_API_KEY, ULAS_APPCHECK_SITE_KEY) atau fail pemilik
// state/hackathon-ulas-firebase-config.json (diabaikan git; medan apiKey, recaptchaSiteKey). Kedua-dua kosong = kit templat.
export type KunciBinaan = { apiKey: string; siteKey: string };

function medanFail(fail: string, medan: string): string {
  if (!existsSync(fail)) return '';
  const v: unknown = (JSON.parse(readFileSync(fail, 'utf8')) as Record<string, unknown>)[medan];
  return typeof v === 'string' ? v : '';
}

export function kunciBinaanFirebase(
  mode: string,
  env: Record<string, string | undefined> = process.env,
  fail = `${akar}state/hackathon-ulas-firebase-config.json`,
): KunciBinaan {
  if (mode !== 'production') return { apiKey: '', siteKey: '' };
  const apiKey = env.ULAS_FIREBASE_API_KEY || medanFail(fail, 'apiKey');
  const siteKey = env.ULAS_APPCHECK_SITE_KEY || medanFail(fail, 'recaptchaSiteKey');
  // App Check ENFORCED: awan tanpa site key = 401 senyap di laman hidup. Gagalkan binaan, jangan terbitkan separuh.
  if (apiKey && !siteKey) {
    throw new Error(
      'Binaan production: apiKey Firebase ada tetapi site key App Check kosong. Tetapkan ULAS_APPCHECK_SITE_KEY atau ' +
        'recaptchaSiteKey dalam state/hackathon-ulas-firebase-config.json.',
    );
  }
  return { apiKey, siteKey };
}

export default defineConfig(({ mode }) => {
  const kunci = kunciBinaanFirebase(mode);
  return {
    plugins: [react(), metaLaman(laman), pwaUlas(akar, laman.bukan_precache)],
    define: {
      'import.meta.env.VITE_ULAS_FIREBASE_API_KEY': JSON.stringify(kunci.apiKey),
      'import.meta.env.VITE_ULAS_APPCHECK_SITE_KEY': JSON.stringify(kunci.siteKey),
    },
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
  };
});
