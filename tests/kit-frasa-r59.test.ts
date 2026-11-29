// R59 (juri J59): three sentences that contradict what Ulas says about itself.
// (a) The built-in TP6 opening "can support classmates" claims something no mark shows; it now says mastery across the components.
// (b) The recorded kit says a reads_widely pupil is "borrowing extra books" while the note only says "Reads extra storybooks every
//     week". A `frasa_dilarang` pattern makes `binaKit` use the built-in reads_widely sentence; the recording file is not edited.
// (c) `had.bahasa.1` said the on-device model chooses band, strengths and next step; the app works those out from the marks and the
//     model writes the English draft.
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import en from '../src/i18n/en.json';
import ms from '../src/i18n/ms.json';
import { muatContoh } from '../src/kelas/repo';
import { kitConfig, kitLalai, padanDilarang } from '../src/kit/config';
import { mainRakaman, type HasilMain } from '../src/rakaman/main';
import { SkemaRakaman } from '../src/rakaman/skema';

const RAKAMAN = ['data/rakaman/kelas-4-amanah.json', 'data/rakaman/kelas-5-bestari.json'];

/** reads_widely sentences in the recorded kits (EN + MS), read from the recordings themselves. */
function ayatBacaRakaman(): string[] {
  return RAKAMAN.flatMap((f) => {
    const r = SkemaRakaman.parse(JSON.parse(readFileSync(f, 'utf8')));
    const teks = JSON.stringify(r);
    return [...teks.matchAll(/\{nama\}[^"\\]*?(?:borrowing|meminjam)[^"\\]*/g)].map((m) => m[0]);
  });
}

describe('R59 (a): built-in TP6 opening', () => {
  it('no classmates claim; mastery across the components in both languages', () => {
    const tp6 = kitLalai.pembuka.TP6!;
    expect(JSON.stringify(tp6)).not.toMatch(/classmates|rakan|support|membimbing/i);
    expect(tp6.en).toContain('{nama} shows excellent mastery across the components.');
    expect(tp6.ms).toContain('{nama} menunjukkan penguasaan cemerlang dalam semua komponen.');
  });

  it('the built-in kit still passes every frasa_dilarang pattern', () => {
    const lalai = JSON.stringify(kitLalai).toLocaleLowerCase();
    expect(kitConfig.frasa_dilarang.filter((p) => lalai.includes(p))).toEqual([]);
  });
});

describe('R59 (b): "borrowing books" in the recorded kits', () => {
  const ayat = ayatBacaRakaman();

  it('finds the recorded sentences (EN + MS in both recordings)', () => {
    expect(ayat.length).toBeGreaterThanOrEqual(4);
  });

  it('every recorded borrowing sentence matches a pattern', () => {
    expect(ayat.filter((a) => !padanDilarang(a))).toEqual([]);
  });

  it('plain reading sentences stay allowed', () => {
    const sah = [
      kitLalai.pemerhatian.reads_widely!.en,
      kitLalai.pemerhatian.reads_widely!.ms,
      '{nama} reads extra storybooks every week.',
      '{nama} membaca buku cerita tambahan setiap minggu.',
      '{nama} shows strong mastery in Speaking.',
      '{nama} menguasai kandungan dengan baik.',
    ];
    expect(sah.filter((s) => padanDilarang(s))).toEqual([]);
  });

  it('the built-in reads_widely sentence is backed by a note about extra books', () => {
    expect(kitLalai.pemerhatian.reads_widely!.en).toMatch(/extra books/);
  });
});

describe('R59 (b): recorded run', () => {
  const r = SkemaRakaman.parse(JSON.parse(readFileSync(RAKAMAN[0]!, 'utf8')));
  let h: Extract<HasilMain, { status: 'siap' }>;
  beforeAll(async () => {
    const fail = readdirSync('data/contoh').find((f) => f.endsWith('.json') && JSON.parse(readFileSync(`data/contoh/${f}`, 'utf8')).kelas.id === r.kelas)!;
    await muatContoh(fail.replace(/\.json$/, ''));
    const hasil = await mainRakaman(r.kelas, r);
    if (hasil.status !== 'siap') throw new Error(hasil.status);
    h = hasil;
  }, 120_000);

  it('the kit uses the built-in reads_widely sentence and counts the replacement', () => {
    expect(h.kit.pemerhatian?.reads_widely).toEqual(kitLalai.pemerhatian.reads_widely);
    expect(h.kit.diganti ?? 0).toBeGreaterThan(0);
  });

  it('no comment mentions borrowing, in either language', () => {
    const teks = h.ulasan.flatMap((u) => [u.teks.en, u.teks.ms]);
    expect(teks.length).toBeGreaterThan(0);
    expect(teks.filter((t) => /borrow|meminjam/i.test(t))).toEqual([]);
  });

  it('Gemini Nano drafts kept: same count as before R59', () => {
    const n = h.ulasan.filter((u) => u.sumber === 'ON_DEVICE').length;
    expect(n).toBe(JSON.parse(readFileSync('docs/bukti/j35/ringkasan.json', 'utf8')).rakaman_baharu[r.kelas].dikekalkan);
  });
});

describe('R59 (c): who works out band, strengths and next step', () => {
  it('EN: the app works them out; the model writes the English draft', () => {
    expect(en['had.bahasa.1']).not.toMatch(/It chooses phrases/);
    expect(en['had.bahasa.1']).toMatch(/The app works out the band, strengths and next step/);
    expect(en['had.bahasa.1']).toMatch(/model writes an English draft/);
  });

  it('MS: aplikasi mengira; model menulis draf EN', () => {
    expect(ms['had.bahasa.1']).not.toMatch(/Ia memilih frasa/);
    expect(ms['had.bahasa.1']).toMatch(/Aplikasi mengira band, kekuatan dan langkah seterusnya/);
    expect(ms['had.bahasa.1']).toMatch(/model menulis draf EN/);
  });
});
