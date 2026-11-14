/**
 * Strategi service worker (PRD §4.9: cache ASET sahaja). Hanya permintaan GET asal sama disentuh; permintaan ke asal lain
 * (Firebase AI Logic, App Check, reCAPTCHA) tidak dipintas, tidak dicache dan tidak diubah, jadi `hantarAwan` kekal satu-satunya
 * laluan awan (D5). Kit dan data murid kekal dalam IndexedDB, bukan cache ini.
 */
export type Strategi = 'abai' | 'navigasi' | 'aset';

export const AWALAN_CACHE = 'ulas-aset-';

export function pilihStrategi(req: { method: string; url: string; mode: string }, asal: string): Strategi {
  if (req.method !== 'GET') return 'abai';
  let u: URL;
  try {
    u = new URL(req.url);
  } catch {
    return 'abai';
  }
  if (u.origin !== asal) return 'abai';
  if (req.mode === 'navigate') return 'navigasi';
  if (u.pathname === '/sw.js') return 'abai';
  return 'aset';
}

/** Cache lama (versi binaan terdahulu) yang patut dibuang semasa `activate`. */
export function cacheLama(nama: string[], semasa: string): string[] {
  return nama.filter((n) => n.startsWith(AWALAN_CACHE) && n !== semasa);
}
