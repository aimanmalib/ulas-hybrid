// PWA (P5, PRD §4.9): service worker cache aset asal sama sahaja; asal lain (awan) tidak dipintas (D5); precache berversi.
import { describe, expect, it } from 'vitest';
import { binaPrecache } from '../scripts/pwa-vite';
import { daftarSw } from '../src/pwa/daftar';
import { AWALAN_CACHE, cacheLama, pilihStrategi } from '../src/pwa/strategi';

const ASAL = 'https://ulas.example';
const req = (url: string, method = 'GET', mode = 'cors') => ({ url, method, mode });

describe('pilihStrategi', () => {
  it('asal lain tidak disentuh (Firebase AI Logic, App Check, reCAPTCHA)', () => {
    expect(pilihStrategi(req('https://firebasevertexai.googleapis.com/v1beta/x', 'POST'), ASAL)).toBe('abai');
    expect(pilihStrategi(req('https://firebaseappcheck.googleapis.com/v1/x'), ASAL)).toBe('abai');
    expect(pilihStrategi(req('https://www.google.com/recaptcha/enterprise.js', 'GET', 'no-cors'), ASAL)).toBe('abai');
  });
  it('bukan GET, sw.js sendiri dan URL rosak diabaikan; navigasi dan aset asal sama dikendali', () => {
    expect(pilihStrategi(req(`${ASAL}/assets/a.js`, 'POST'), ASAL)).toBe('abai');
    expect(pilihStrategi(req(`${ASAL}/sw.js`), ASAL)).toBe('abai');
    expect(pilihStrategi(req('bukan url'), ASAL)).toBe('abai');
    expect(pilihStrategi(req(`${ASAL}/kelas/x/eksport`, 'GET', 'navigate'), ASAL)).toBe('navigasi');
    expect(pilihStrategi(req(`${ASAL}/assets/index-abc.js`), ASAL)).toBe('aset');
  });
  it('cacheLama hanya membuang cache Ulas versi lain', () => {
    expect(cacheLama([`${AWALAN_CACHE}a`, `${AWALAN_CACHE}b`, 'lain'], `${AWALAN_CACHE}b`)).toEqual([`${AWALAN_CACHE}a`]);
  });
});

describe('binaPrecache', () => {
  it('fail bundle + public, tanpa sw.js dan .map, tersusun; versi berubah bila fail atau index.html berubah', () => {
    const a = binaPrecache(['assets/b-1.js', 'sw.js', 'assets/b-1.js.map', 'index.html'], ['/favicon.svg', '/manifest.webmanifest'], '<html>');
    expect(a.fail).toEqual(['/assets/b-1.js', '/favicon.svg', '/index.html', '/manifest.webmanifest']);
    expect(binaPrecache(['assets/b-1.js', 'index.html'], ['/favicon.svg', '/manifest.webmanifest'], '<html>').versi).toBe(a.versi);
    expect(binaPrecache(['assets/b-2.js', 'index.html'], ['/favicon.svg', '/manifest.webmanifest'], '<html>').versi).not.toBe(a.versi);
    expect(binaPrecache(['assets/b-1.js', 'index.html'], ['/favicon.svg', '/manifest.webmanifest'], '<html lang>').versi).not.toBe(a.versi);
  });
});

describe('daftarSw', () => {
  it('hanya binaan produksi mendaftar (dev dan e2e tidak, supaya page.route melihat setiap permintaan)', () => {
    const nav = { serviceWorker: { register: async () => ({}) } } as unknown as Navigator;
    expect(daftarSw('development', nav)).toBe(false);
    expect(daftarSw('e2e', nav)).toBe(false);
    expect(daftarSw('production', {} as Navigator)).toBe(false);
    expect(daftarSw('production', nav)).toBe(true);
  });
});
