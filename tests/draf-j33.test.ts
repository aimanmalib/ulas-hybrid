// J33 (PRAHANTAR §5 J33): defects in kept Gemini Nano drafts that the validator missed in the round-4 judge run (25 Nov 2026).
// The quoted sentences below are copied as text from the judge's notes (names replaced by the draft placeholder, as Nano writes them).
// (a) attendance: when the class layout includes attendance, Nano's own attendance sentences are dropped and the kit sentence for the
//     computed category is always appended; when that is too long, Nano's LAST sentence goes, never the attendance sentence.
// (b) "The student" / "This student" openers become the name placeholder; a draft that still has no name is rejected (`tanpa_nama`).
// (c) add-only patterns in config/pengesah.json and config/kit.json `frasa_dilarang`: each case must be rejected, the valid ones pass.
import { describe, expect, it } from 'vitest';
import amanah from '../data/contoh/kelas-4-amanah-english.json';
import { appConfig } from '../src/config';
import type { Kelas, Murid } from '../src/kelas/skema';
import { kitLalai, padanDilarang } from '../src/kit/config';
import { binaKit } from '../src/kit/templat';
import { cariPerkataan, semakDraf, sebutKehadiran, type KonteksSemak } from '../src/pengesah';
import { pengesahConfig } from '../src/pengesah/config';
import { gantiNama, namaPaparan } from '../src/templat/pasang';
import { kiraPilihan, purataPeratus } from '../src/templat/pilihan';
import { ulasanConfig } from '../src/ulasan/config';
import { bersihDraf, binaUlasan } from '../src/ulasan/jana';

type Contoh = { kelas: Omit<Kelas, 'kitId' | 'dicipta' | 'dikemaskini'>; murid: Murid[] };
const c = amanah as unknown as Contoh;
const kelas = { ...c.kelas, kitId: 'kit-j33', dicipta: 1, dikemaskini: 1 } as Kelas;
const kit = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kit-j33');
const murid = (awal: string) => c.murid.find((m) => m.nama.startsWith(awal))!;
const namaLain = (m: Murid) => c.murid.filter((x) => x.id !== m.id).map((x) => x.nama);
const konteks = (m: Murid): KonteksSemak => ({ kelas, kit, murid: m, namaLain: namaLain(m), purata: purataPeratus(m, kelas.komponen)! });
const N = ulasanConfig.pemegang_nama_draf;
const ulas = (m: Murid, draf: string) => {
  const pilihan = kiraPilihan(m, kelas, kit.band)!;
  return { pilihan, u: binaUlasan({ kelas, kit, murid: m, namaLain: namaLain(m), pilihan, masa_ms: 1, jawapan: { salinan: pilihan, draf_en: draf } }) };
};
const ayatKitHadir = (m: Murid) => {
  const p = kiraPilihan(m, kelas, kit.band)!;
  return gantiNama(kit.frasa[p.band]!.kehadiran[p.kehadiran!].en, namaPaparan(m.nama, kit.gaya.nama));
};
const kiraPerkataan = (s: string) => s.split(/\s+/).filter(Boolean).length;

describe('J33 (a) attendance in kept drafts', () => {
  it('the sample class layout includes attendance', () => expect(ulasanConfig.susunan[kelas.panjang].kehadiran).toBe(true));

  it('Damia (45/60): Nano\'s attendance sentence is dropped and the kit sentence for the computed category is appended', () => {
    const m = murid('Damia');
    expect(m.kehadiran).toEqual({ hadir: 45, jumlah: 60 });
    const draf = `${N} writes clear sentences in short paragraphs. To grow, ${N} should read aloud for ten minutes each day. The attendance is adequate, and ${N} consistently attends school.`;
    const { u } = ulas(m, draf);
    expect(u.sumber).toBe('ON_DEVICE');
    expect(u.teks.en).not.toContain('adequate');
    expect(u.teks.en).not.toContain('consistently attends');
    expect(u.teks.en).toContain(ayatKitHadir(m));
    expect(u.teks.en).toContain('writes clear sentences');
  });

  it('Kavya (44/60): a draft without an attendance sentence gets the kit sentence', () => {
    const m = murid('Kavya');
    const { u } = ulas(m, `${N} reads extra storybooks with understanding. ${N} writes well organised paragraphs. To grow, ${N} should speak in longer turns.`);
    expect(u.sumber).toBe('ON_DEVICE');
    expect(u.teks.en).toContain(ayatKitHadir(m));
  });

  it('Insyirah: "Attendance is moderate, meaning … attends school regularly." is replaced by the kit sentence', () => {
    const m = murid('Insyirah');
    const { u } = ulas(m, `${N} answers simple questions about a text. To grow, ${N} should finish practice at home. Attendance is moderate, meaning ${N} attends school regularly.`);
    expect(u.sumber).toBe('ON_DEVICE');
    expect(u.teks.en).not.toContain('regularly');
    expect(u.teks.en).toContain(ayatKitHadir(m));
    expect(u.teks.en.match(/attend/gi)?.length).toBe(ayatKitHadir(m).match(/attend/gi)?.length);
  });

  it('over the length limit: Nano\'s last sentence is dropped, the attendance sentence stays', () => {
    const m = murid('Kavya');
    const maks = appConfig.panjang_ulasan[kelas.panjang].maks_perkataan;
    const ayat = [
      `${N} reads extra storybooks with understanding and talks about the characters in each one.`,
      `${N} writes well organised paragraphs with linking words between the main ideas.`,
      `To grow, ${N} should speak in longer turns and give one reason for each opinion shared.`,
      `${N} can also join the class reading corner each week to share a favourite book aloud.`,
    ];
    expect(kiraPerkataan(ayat.join(' ')) + kiraPerkataan(ayatKitHadir(m))).toBeGreaterThan(maks);
    const { u } = ulas(m, ayat.join(' '));
    expect(u.sumber).toBe('ON_DEVICE');
    expect(u.teks.en).toContain(ayatKitHadir(m));
    expect(u.teks.en).not.toContain('reading corner');
    expect(u.teks.en).toContain('writes well organised paragraphs');
    expect(kiraPerkataan(u.teks.en)).toBeLessThanOrEqual(maks);
  });

  it('a class layout without attendance keeps the draft as written', () => {
    const pendek = { ...kelas, panjang: 'pendek' as const };
    expect(ulasanConfig.susunan.pendek.kehadiran).toBe(false);
    const m = murid('Damia');
    const pilihan = kiraPilihan(m, pendek, kit.band)!;
    const draf = `${N} writes clear sentences. To grow, ${N} should read aloud each day.`;
    const u = binaUlasan({ kelas: pendek, kit, murid: m, namaLain: namaLain(m), pilihan, masa_ms: 1, jawapan: { salinan: pilihan, draf_en: draf } });
    expect(sebutKehadiran(u.teks.en)).toBe(false);
  });
});

describe('J33 (b) drafts that do not name the pupil', () => {
  it('"The student" / "This student" openers become the name placeholder', () => {
    expect(bersihDraf('The student reads well. This student speaks clearly.')).toBe(`${N} reads well. ${N} speaks clearly.`);
    expect(bersihDraf(`${N} reads well. The student’s writing is clear.`)).toBe(`${N} reads well. ${N}’s writing is clear.`);
    expect(bersihDraf('Ask the student to read aloud.')).toBe('Ask the student to read aloud.');
  });

  it('a draft with no name after cleaning is rejected with its own reason (EN + BM)', () => {
    const m = murid('Damia');
    const { u } = ulas(m, 'Reading is one of the stronger areas so far. To grow, practise speaking every day.');
    expect(u.sumber).toBe('TEMPLAT');
    const f = u.bendera.find((b) => b.kod === 'draf_ditolak')!;
    expect(f.mesej_en).toContain('does not name the student');
    expect(f.mesej_ms).toContain('tidak menyebut nama murid');
  });
});

describe('J33 (c) add-only patterns', () => {
  const tolak = (awal: string, draf: string) => semakDraf(bersihDraf(draf), kiraPilihan(murid(awal), kelas, kit.band)!.band, konteks(murid(awal)));

  it.each([
    ['Kavin', 'The student demonstrates strengths in Reading and Writing.', 'pujian_purata_rendah'],
    ['Wong Jun En', 'Your speaking shows high fluency and confidence when communicating.', 'kata_ganti'],
    ['Tharun', 'Detailed information for inquiries can be found at the provided telephone number.', 'frasa_dilarang'],
    ['Kavya', `${N} reads widely, consistently achieving high scores throughout the year.`, 'kemajuan_tanpa_data'],
  ])('%s: "%s" is rejected (%s)', (awal, draf, sebab) => expect(tolak(awal, draf)).toContain(sebab));

  it('Kavin\'s marks give a very low average (22/20/13)', () => expect(purataPeratus(murid('Kavin'), kelas.komponen)!).toBeLessThan(pengesahConfig.pujian_purata_maks));

  it.each([
    ['Rishi', `${N} reads stories with care. Reading is a clear strength.`],
    ['Melvin', `${N} demonstrates excellent abilities in Reading and Writing.`],
  ])('%s: "%s" passes', (awal, draf) => expect(tolak(awal, draf)).toEqual([]));

  it.each(['telephone', 'phone number', 'contact number', 'nombor telefon', 'i suggest', 'i recommend'])('frasa_dilarang matches "%s"', (p) =>
    expect(padanDilarang(`Some text, ${p} here.`)).not.toBeNull());

  it('template and kit-lalai phrases match none of the new patterns', () => {
    const teks: string[] = [];
    const jalan = (o: unknown): void => {
      if (typeof o === 'string') teks.push(o);
      else if (Array.isArray(o)) o.forEach(jalan);
      else if (o && typeof o === 'object') Object.values(o).forEach(jalan);
    };
    jalan(kitLalai);
    expect(teks.length).toBeGreaterThan(50);
    expect(teks.filter((t) => padanDilarang(t))).toEqual([]);
    const en = JSON.stringify(kit.frasa);
    expect(cariPerkataan(en, ['you', 'your', 'yours', 'yourself', 'throughout the year', 'all year', 'over the year', 'consistently achieving'])).toBeNull();
  });
});
