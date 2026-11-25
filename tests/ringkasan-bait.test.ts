// @vitest-environment node
// J28 (PRAHANTAR 6.16): the 8,192-byte limit in src/keluar/hantarAwan.ts applies to the serialised class summary, not to the full HTTP
// body. docs/bukti/j28/ringkasan-bait.json records that summary size for every sample class; this test recomputes it from the real
// code and data so the evidence cannot drift. Regenerate: TULIS_BUKTI=1 pnpm vitest run tests/ringkasan-bait.test.ts
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import keluarCfg from '../config/keluar.json';
import kelasCfg from '../config/kelas.json';
import { pratonton } from '../src/keluar/hantarAwan';
import { binaKitRequest } from '../src/keluar/permintaan';
import type { Kelas, Murid } from '../src/kelas/skema';

const akar = join(import.meta.dirname, '..');
const failBukti = join(akar, 'docs/bukti/j28/ringkasan-bait.json');

type Baris = { kelas: string; bahasa_contoh: string | null; murid: number; status: string; bait_ringkasan: number; medan_murid: number };

function ukur(): { had_bait: number; kelas: Baris[] } {
  const dir = join(akar, 'data/contoh');
  const ikutBahasa = Object.entries(kelasCfg.contoh_ikut_bahasa as Record<string, string>);
  const kelas = readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f): Baris => {
    const d = JSON.parse(readFileSync(join(dir, f), 'utf8')) as { kelas: Kelas; murid: Murid[] };
    const p = pratonton(binaKitRequest(d.kelas, d.murid), d.murid.map((m) => m.nama));
    if (!('bait' in p)) throw new Error(`${f}: ${p.status}`);
    const nama = f.replace(/\.json$/, '');
    return { kelas: nama, bahasa_contoh: ikutBahasa.find(([, v]) => v === nama)?.[0] ?? null, murid: d.murid.length,
      status: p.status, bait_ringkasan: p.bait, medan_murid: p.medanMurid };
  });
  return { had_bait: keluarCfg.had_bait_permintaan, kelas };
}

describe('class summary bytes (J28, PRAHANTAR 6.16)', () => {
  const kini = ukur();
  if (process.env.TULIS_BUKTI === '1') {
    mkdirSync(join(akar, 'docs/bukti/j28'), { recursive: true });
    writeFileSync(failBukti, `${JSON.stringify({ dijana: 'TULIS_BUKTI=1 pnpm vitest run tests/ringkasan-bait.test.ts', ...kini }, null, 2)}\n`);
  }

  it('the evidence file matches the summary the gate measures today', () => {
    const rekod = JSON.parse(readFileSync(failBukti, 'utf8')) as ReturnType<typeof ukur>;
    expect({ had_bait: rekod.had_bait, kelas: rekod.kelas }).toEqual(kini);
  });

  it('every sample class summary is ready to send, under the limit, with 0 student fields', () => {
    for (const k of kini.kelas) {
      expect(k.status).toBe('sedia');
      expect(k.bait_ringkasan).toBeLessThanOrEqual(kini.had_bait);
      expect(k.medan_murid).toBe(0);
    }
  });
});
