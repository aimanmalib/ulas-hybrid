/*
 * Service worker Ulas (PRD §4.9). Dibina sebagai `sw.js` di akar oleh pemalam `pwaUlas` dalam vite.config.ts, yang menggantikan
 * pemegang di bawah dengan senarai fail binaan + versi. Aset dicache semasa pasang; navigasi = rangkaian dahulu, sandaran
 * `index.html` dari cache (luar talian); aset = cache dahulu. Asal lain tidak disentuh (pwa/strategi.ts).
 */
import { AWALAN_CACHE, cacheLama, pilihStrategi } from './pwa/strategi';

interface DataPrecache {
  versi: string;
  fail: string[];
}

interface PeristiwaLanjut extends Event {
  waitUntil(p: Promise<unknown>): void;
}
interface PeristiwaAmbil extends PeristiwaLanjut {
  request: Request;
  respondWith(r: Promise<Response>): void;
}
interface SwGlobal {
  location: Location;
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void> };
  addEventListener(jenis: 'install' | 'activate', f: (e: PeristiwaLanjut) => void): void;
  addEventListener(jenis: 'fetch', f: (e: PeristiwaAmbil) => void): void;
}

const DATA = '__ULAS_PRECACHE__' as unknown as DataPrecache;
const sw = self as unknown as SwGlobal;
const NAMA = AWALAN_CACHE + DATA.versi;
const INDEX = '/index.html';

sw.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(NAMA)
      .then((c) => c.addAll(DATA.fail))
      .then(() => sw.skipWaiting()),
  );
});

sw.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(cacheLama(k, NAMA).map((n) => caches.delete(n))))
      .then(() => sw.clients.claim()),
  );
});

sw.addEventListener('fetch', (e) => {
  const strategi = pilihStrategi(e.request, sw.location.origin);
  if (strategi === 'abai') return;
  if (strategi === 'navigasi') {
    e.respondWith(
      fetch(e.request).catch(async () => (await caches.match(INDEX, { cacheName: NAMA })) ?? Response.error()),
    );
    return;
  }
  e.respondWith(caches.match(e.request, { cacheName: NAMA }).then((ada) => ada ?? fetch(e.request)));
});
