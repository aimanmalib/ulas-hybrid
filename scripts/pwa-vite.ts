import { createHash } from 'node:crypto';
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

export const PEMEGANG = '__ULAS_PRECACHE__';

/** Fail `public/` (disalin terus oleh Vite, tiada dalam bundle) sebagai laluan URL. */
function failAwam(dir: string): string[] {
  const hasil: string[] = [];
  const jalan = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) jalan(p);
      else hasil.push('/' + relative(dir, p).split(sep).join('/'));
    }
  };
  try {
    jalan(dir);
  } catch {
    /* public/ tiada */
  }
  return hasil;
}

/** Senarai precache + versi (cincangan nama fail berhash dan isi index.html). Tulen supaya boleh diuji. */
export function binaPrecache(
  failBundle: string[],
  awam: string[],
  indexHtml: string,
  kecuali: string[] = [],
): { versi: string; fail: string[] } {
  // `kecuali` = public files for crawlers only (og.jpg, robots.txt; config/laman.json): not worth caching offline.
  const fail = [...new Set([...failBundle.map((f) => '/' + f), ...awam])]
    .filter((f) => f !== '/sw.js' && !f.endsWith('.map') && !kecuali.includes(f))
    .sort();
  const versi = createHash('sha256').update(fail.join('\n')).update(indexHtml).digest('hex').slice(0, 12);
  return { versi, fail };
}

/**
 * Pemalam PWA (PRD §4.9): `src/sw.ts` dibina sebagai `/sw.js` (entri berasingan, tanpa import), kemudian pemegang
 * `__ULAS_PRECACHE__` diganti dengan senarai fail binaan. Binaan gagal jika sw.js berkongsi chunk atau pemegang hilang.
 */
export function pwaUlas(akar: string, kecuali: string[] = []): Plugin {
  return {
    name: 'pwa-ulas',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_o, bundle) {
        const sw = bundle['sw.js'];
        if (!sw || sw.type !== 'chunk') return;
        if (sw.imports.length > 0) this.error(`sw.js mengimport chunk lain: ${sw.imports.join(', ')}`);
        const index = bundle['index.html'];
        const html = index && index.type === 'asset' ? String(index.source) : '';
        const data = binaPrecache(Object.keys(bundle), failAwam(join(akar, 'public')), html, kecuali);
        const corak = new RegExp(`(["'\`])${PEMEGANG}\\1`);
        if (!corak.test(sw.code)) this.error('pemegang precache tiada dalam sw.js');
        sw.code = sw.code.replace(corak, JSON.stringify(data));
      },
    },
  };
}
