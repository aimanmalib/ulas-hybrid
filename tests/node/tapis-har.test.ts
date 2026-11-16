// @vitest-environment node
// J1h: HAR bukti tidak membawa nilai kunci web dalam URL (`key=` pertukaran App Check, `k=` iframe reCAPTCHA); fail bukti yang dijejak
// git tidak mengandungi nilai berbentuk kunci (D48, D49).
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tapisKunciHar, tapisUrl } from '../../scripts/tapis-har.ts';

const bentukKunci = [/AIza[0-9A-Za-z_-]{20,}/, /\b6L[0-9A-Za-z_-]{38}\b/];

describe('tapis HAR bukti (J1h)', () => {
  it('membuang key= dan k= dari URL, queryString dan pengepala; parameter lain kekal', () => {
    const har = {
      log: {
        entries: [
          {
            request: {
              url: 'https://x.example/v1/app:exchange?key=KUNCI-UJIAN&alt=json',
              headers: [{ name: 'referer', value: 'https://y.example/anchor?ar=1&k=SITE-UJIAN&co=abc' }],
              queryString: [
                { name: 'key', value: 'KUNCI-UJIAN' },
                { name: 'alt', value: 'json' },
              ],
            },
            response: { headers: [{ name: 'location', value: '/reload?k=SITE-UJIAN' }], redirectURL: '/clr?k=SITE-UJIAN' },
          },
        ],
      },
    };
    tapisKunciHar(har);
    const t = JSON.stringify(har);
    expect(t).not.toContain('KUNCI-UJIAN');
    expect(t).not.toContain('SITE-UJIAN');
    expect(t).toContain('alt=json');
    expect(t).toContain('co=abc');
    expect(har.log.entries[0].request.queryString[1]).toEqual({ name: 'alt', value: 'json' });
  });

  it('tapisUrl tidak menyentuh parameter yang hanya berakhir dengan k', () => {
    expect(tapisUrl('/a?ok=1&back=2&k=x')).toBe('/a?ok=1&back=2&k=[dibuang]');
  });

  it('fail teks dalam docs/bukti tiada nilai berbentuk kunci', () => {
    const fail: string[] = [];
    const jalan = (d: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) jalan(p);
        else if (/\.(json|jsonl|md|txt)$/.test(n)) fail.push(p);
      }
    };
    jalan('docs/bukti');
    expect(fail.length).toBeGreaterThan(0);
    for (const p of fail) for (const r of bentukKunci) expect(readFileSync(p, 'utf8'), p).not.toMatch(r);
  });
});
