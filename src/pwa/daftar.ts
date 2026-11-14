/**
 * Daftar service worker aset (PRD §4.9) dalam binaan produksi sahaja. Binaan `e2e` dan dev tidak mendaftar supaya `page.route`
 * Playwright dan HMR melihat setiap permintaan.
 */
export function daftarSw(mod: string = import.meta.env.MODE, nav: Navigator | undefined = globalThis.navigator): boolean {
  if (mod !== 'production' || !nav || !('serviceWorker' in nav)) return false;
  window.addEventListener('load', () => {
    nav.serviceWorker.register('/sw.js', { scope: '/' }).catch((e: unknown) => console.warn('sw', e));
  });
  return true;
}
