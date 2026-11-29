// R62 (juri J62): the recorded kit (data/rakaman/kelas-4-amanah.json, written before the kit prompt said levels 3 and 4 are middle
// levels) praises TP3 and TP4 pupils as excellent: "high skill mastery in every task", "processing complex ideas", "school magazines",
// "kefahaman kritis". When the recorded prompt differs from today's, the replay takes the opening, strength and next-step phrases of the
// bands in `config/kit.json` `templat_band_rakaman` from the built-in kit (J40 pattern), and the recorded run panel says so. The recording
// file is not edited. Mutant check: emptying `templat_band_rakaman` turns the pupil checks red.
import { readFileSync, readdirSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '../src/kelas/db';
import { muatContoh } from '../src/kelas/repo';
import type { Ulasan } from '../src/kelas/skema';
import { kitConfig } from '../src/kit/config';
import { binaKit } from '../src/kit/templat';
import { mainRakaman, type HasilMain } from '../src/rakaman/main';
import { PanelRakaman } from '../src/rakaman/PanelRakaman';
import { SkemaRakaman } from '../src/rakaman/skema';
import { PembekalI18n } from '../src/i18n';

const POLA = ['excellent', 'high skill mastery', 'complex ideas', 'school magazines', 'kritis'];
const r = SkemaRakaman.parse(JSON.parse(readFileSync('data/rakaman/kelas-4-amanah.json', 'utf8')));
const failContoh = readdirSync('data/contoh').find((f) => f.endsWith('.json') && JSON.parse(readFileSync(`data/contoh/${f}`, 'utf8')).kelas.id === r.kelas)!;

let h: Extract<HasilMain, { status: 'siap' }>;
let nama: Map<string, string>;
beforeAll(async () => {
  await muatContoh(failContoh.replace(/\.json$/, ''));
  const hasil = await mainRakaman(r.kelas, r);
  if (hasil.status !== 'siap') throw new Error(hasil.status);
  h = hasil;
  nama = new Map((await db.murid.where('kelasId').equals(r.kelas).toArray()).map((m) => [m.id, m.nama]));
}, 120_000);

const ulasanBagi = (awal: string): Ulasan => h.ulasan.find((u) => nama.get(u.muridId)?.startsWith(awal))!;
const jumpa = (s: string) => POLA.filter((p) => s.toLocaleLowerCase().includes(p));

describe('R62: no top-band praise for TP3 and TP4 in the recorded run', () => {
  it('config lists TP3 and TP4, both real bands', () => {
    expect(kitConfig.templat_band_rakaman).toEqual(['TP3', 'TP4']);
  });

  it('the built-in TP3 and TP4 phrases do not use the patterns', async () => {
    const kelas = (await db.kelas.get(r.kelas))!;
    const t = binaKit(kelas, { sumber: 'TEMPLAT', model: '' });
    expect(jumpa(JSON.stringify([t.frasa.TP3, t.frasa.TP4]))).toEqual([]);
  });

  it('the recording is from an older prompt, so the override applies and is recorded on the kit', () => {
    expect(h.prompt_sama).toBe(false);
    expect(h.kit.rakaman?.templat_band).toEqual(['TP3', 'TP4']);
  });

  it.each(['Hannah', 'Qaseh binti Azman', 'Rayyan'])('%s (English) has no excellent-level praise', (awal) => {
    const u = ulasanBagi(awal);
    expect(u, awal).toBeDefined();
    expect(jumpa(u.teks.en)).toEqual([]);
  });

  it('Pravin (Malay) has no excellent-level praise', () => {
    const u = ulasanBagi('Pravin');
    expect(jumpa(u.teks.ms)).toEqual([]);
  });

  it('TP3 and TP4 phrases equal the built-in kit; the other bands keep cloud phrases; attendance stays from the recording', async () => {
    const t = binaKit((await db.kelas.get(r.kelas))!, { sumber: 'TEMPLAT', model: '' });
    for (const b of ['TP3', 'TP4']) {
      const f = h.kit.frasa[b]!;
      const d = t.frasa[b]!;
      expect([f.pembuka, f.kekuatan, f.langkah], b).toEqual([d.pembuka, d.kekuatan, d.langkah]);
    }
    for (const b of ['TP1', 'TP2', 'TP5', 'TP6']) expect(h.kit.frasa[b]!.kekuatan, b).not.toEqual(t.frasa[b]!.kekuatan);
  });

  it('Gemini Nano drafts kept: count reported (16 before R62)', () => {
    const n = h.ulasan.filter((u) => u.sumber === 'ON_DEVICE').length;
    expect(n).toBeGreaterThanOrEqual(12);
    expect(n).toBe(JSON.parse(readFileSync('docs/bukti/j35/ringkasan.json', 'utf8')).rakaman_baharu[r.kelas].dikekalkan);
  });

  it('the recorded run panel names the bands taken from the built-in kit', async () => {
    render(
      <PembekalI18n>
        <PanelRakaman kelasId={r.kelas} kit={h.kit} tawar={false} tempat="ulasan" cari={async () => r} />
      </PembekalI18n>,
    );
    expect(await screen.findByText(/TP3, TP4/)).toBeTruthy();
  });
});
