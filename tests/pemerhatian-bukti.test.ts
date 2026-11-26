// J19: an observation sentence from a teacher note is used only when the note's own words support the code the on-device model chose.
// The six cases are the independent judge's real on-device run (22 Nov 2026): the note text and the wrong code the model returned.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../src/kelas/db';
import type { Kelas, Murid } from '../src/kelas/skema';
import { binaKit } from '../src/kit/templat';
import { setKilangPenulisUjian, mulaJana } from '../src/ulasan/baris';
import { pemerhatianConfig, tapisBukti, type Pengelas } from '../src/ulasan/pemerhatian';
import type { PenulisPeranti } from '../src/ulasan/peranti';
import nota from './fixtures/nota-berlabel.json';

/** [note, wrong codes the model returned, codes from the same answer that the note does support]. */
const KES: [string, string[], string[]][] = [
  ['Homework is complete but sometimes rushed.', ['homework_incomplete'], ['rushed_work']],
  ['Essays are well organised with a rich vocabulary.', ['confident', 'reads_widely'], []],
  ['Enjoys drawing.', ['reads_widely', 'asks_questions'], []],
  ['Spelling has improved since the start of term.', ['confident'], []],
  // Case 5 and 6: from the judge's run file (hasil.json, 22 Nov 2026), see D80.
  ['Faham isi bacaan tetapi perlu membina ayat lebih panjang.', ['needs_confidence'], []],
  ['Enjoys drawing; can be supported through mind maps.', ['reads_widely'], ['needs_guidance']],
];

describe('J19 tapisBukti', () => {
  it.each(KES)('%s: wrong codes are dropped', (n, salah, betul) => {
    const r = tapisBukti(n, [...salah, ...betul]);
    expect(r.diterima).toEqual(betul);
    expect(r.ditolak.sort()).toEqual([...salah].sort());
  });

  it('every labelled note keeps every one of its labelled codes (the filter does not drop correct readings in the J11 set)', () => {
    for (const x of nota.nota) expect(tapisBukti(x.nota, x.label), x.nota).toEqual({ diterima: x.label, ditolak: [] });
  });

  it('a negation before the evidence word cancels it; "complete" without a negation rules out homework_incomplete', () => {
    expect(tapisBukti('Kurang yakin membaca dengan kuat.', ['confident']).ditolak).toEqual(['confident']);
    expect(tapisBukti('Not confident when reading aloud.', ['confident']).ditolak).toEqual(['confident']);
    expect(tapisBukti('Lacks confidence reading aloud.', ['confident', 'needs_confidence']).diterima).toEqual(['needs_confidence']);
    expect(tapisBukti('Kerja rumah lengkap tetapi kadang-kadang tergesa-gesa.', ['homework_incomplete', 'rushed_work'])).toEqual({
      diterima: ['rushed_work'],
      ditolak: ['homework_incomplete'],
    });
    expect(tapisBukti('Sering tidak siap kerja rumah.', ['homework_incomplete']).diterima).toEqual(['homework_incomplete']);
  });

  it('J38: writes_well and short_sentences need their own words; a negation cancels them', () => {
    expect(tapisBukti('Essays are well organised with a rich vocabulary.', ['writes_well']).diterima).toEqual(['writes_well']);
    expect(tapisBukti('Karangan tersusun dan kaya kosa kata.', ['writes_well']).diterima).toEqual(['writes_well']);
    expect(tapisBukti('Karangan tidak tersusun.', ['writes_well']).ditolak).toEqual(['writes_well']);
    expect(tapisBukti('Tulisan kemas.', ['writes_well']).ditolak).toEqual(['writes_well']);
    expect(tapisBukti('Faham isi bacaan tetapi perlu membina ayat lebih panjang.', ['short_sentences']).diterima).toEqual(['short_sentences']);
    expect(tapisBukti('Understands texts but needs to build longer sentences.', ['short_sentences', 'writes_well'])).toEqual({
      diterima: ['short_sentences'],
      ditolak: ['writes_well'],
    });
  });

  it('a code with no evidence list is never accepted; every config code has lower-case evidence in both languages', () => {
    const cfg = { ...pemerhatianConfig, kod: pemerhatianConfig.kod.map((k) => (k.kod === 'confident' ? { ...k, bukti_en: [], bukti_ms: [] } : k)) };
    expect(tapisBukti('Speaks confidently.', ['confident'], cfg).ditolak).toEqual(['confident']);
    for (const k of pemerhatianConfig.kod) {
      expect(k.bukti_en.length, k.kod).toBeGreaterThan(0);
      expect(k.bukti_ms.length, k.kod).toBeGreaterThan(0);
      for (const w of [...k.bukti_en, ...k.bukti_ms, ...(k.penafian ?? [])]) expect(w).toBe(w.toLowerCase());
    }
  });
});

describe('J19 review queue with a fake classifier that returns the judge’s wrong codes', () => {
  const komponen = [
    { kod: 'READ', nama: 'Reading', min: 0, maks: 100 },
    { kod: 'WRITE', nama: 'Writing', min: 0, maks: 100 },
  ];
  const kelas: Kelas = {
    id: 'kb', nama: '4 Bukti', subjek: 'English', tahap: 'Year 4', penggal: 'Term 2', topik: 'Stories', nada: 'mesra',
    bahasa: 'both', panjang: 'pendek', komponen, kitId: 'kitb', dicipta: 1, dikemaskini: 1,
  };
  const kit = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kitb');
  const murid: Murid[] = KES.map(([n], i) => ({ id: `b${i}`, kelasId: 'kb', nama: `Murid Sintetik ${i}`, markah: { READ: 70, WRITE: 60 }, kehadiran: { peratus: 95 }, nota: n }));
  const salahIkutNota = new Map(KES.map(([n, salah]) => [n, salah]));

  beforeEach(async () => {
    await Promise.all([db.kelas.clear(), db.murid.clear(), db.kit.clear(), db.ulasan.clear()]);
    await db.kelas.put(kelas);
    await db.kit.put(kit);
    await db.murid.bulkPut(murid);
  });

  it('no observation sentence, and an information flag "note not used" in Malay and English', async () => {
    const penulis: PenulisPeranti = {
      sediakan: vi.fn(async (k: (x: number) => void) => k(1)),
      tulis: vi.fn(async () => {
        throw new Error('draft not under test');
      }),
    };
    const pengelas: Pengelas = { sediakan: vi.fn(), kelas: vi.fn(async (n: string) => salahIkutNota.get(n) ?? []) };
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setKilangPenulisUjian(async () => penulis, async () => pengelas);
    await mulaJana('kb', 'peranti');
    const semua = await db.ulasan.toArray();
    expect(semua).toHaveLength(KES.length);
    for (const u of semua) {
      expect(u.pilihan.pemerhatian ?? [], u.muridId).toEqual([]);
      const f = u.bendera.find((b) => b.kod === 'nota_tidak_dipakai');
      expect(f, u.muridId).toBeDefined();
      expect(f!.tahap).toBe('maklumat');
      expect(f!.mesej_ms).not.toBe(f!.mesej_en);
      expect(f!.mesej_en.length).toBeGreaterThan(0);
    }
  });
});
