// J40 (jury round 5, PRAHANTAR §5 J40): next steps of the top bands come from the built-in kit, by structure.
// The live cloud kit of 28 Nov 2026 16:16 UTC still proposed activities no Year 3 or Year 5 pupil can do in TP5 and TP6, after 114
// filter patterns. A pattern list never catches every new variant, so for the bands in `config/kit.json` `langkah_templat_band` the
// `langkah` cells always come from `config/kit-lalai.json`, whatever the cloud wrote. The quotes below are from that live kit
// (an independent review run on the live site, 28 Nov 2026 16:16 UTC; copied as test text).
// Mutant check: removing the band list from `config/kit.json` or the branch in `src/kit/templat.ts` turns this file red.
import { describe, expect, it } from 'vitest';
import type { Kelas } from '../src/kelas/skema';
import { kitConfig, kitLalai, padanDilarang } from '../src/kit/config';
import type { KitAwan } from '../src/kit/skema';
import { binaKit, namaKomponen } from '../src/kit/templat';

const LANGKAH_EN = [
  'Join high-level international speech competitions.',
  'Serve as a facilitator for public speaking activities.',
  'Contribute talent to language theater productions.',
  'Compose mini-novels or personal poetry collections.',
  'Contribute articles to language journals or magazines.',
  'Continue exploring international classical and academic texts.',
  'Write critical analytical reviews for external publication.',
  'Study deeper language philosophy structures.',
  'Share reading expertise through mentorship programs.',
  'Study the writing structures of prominent authors.',
  'Write analytical summaries for heavy reading materials.',
  'Produce creative writing for publication in school magazines.',
  'Practice word art and poetry skills orally.',
];
const LANGKAH_MS = [
  'Teruskan penerokaan teks klasik dan ilmiah antarabangsa.',
  'Kaji struktur falsafah bahasa yang lebih mendalam.',
  'Kongsi kepakaran pembacaan melalui program mentor.',
  'Gubah novel mini atau koleksi puisi peribadi.',
  'Sumbang artikel untuk jurnal atau majalah bahasa.',
  'Menjadi fasilitator untuk aktiviti pengucapan awam.',
  'Sumbang bakat dalam pementasan teater bahasa.',
  'Kaji struktur penulisan penulis terkemuka.',
  'Tulis ringkasan analisis untuk bahan bacaan berat.',
];

/** Openers and strengths from the same live kit and the recorded run that the new patterns must catch. */
const PUJIAN = [
  '{nama} displays genius oratorical skills.',
  '{nama} mesmerises listeners when reading aloud.',
  '{nama} reaches the highest level with flawless mastery.',
  'Top-tier command of grammar.',
  'Shows top speech arts in class.',
  'Strong text critique skills.',
  'Writing surpassing expectations for the year.',
  '{nama} mencapai tahap tertinggi dalam penulisan.',
  '{nama} menunjukkan penguasaan yang sempurna.',
  'Bahasa penulisan sempurna dan teratur.',
  'Mampu membuat kritikan teks yang baik.',
  'Membaca karya sastera mendalam.',
  'Hasil kerja bertaraf tinggi.',
];
const POLA_J40 = [
  'genius', 'oratorical', 'mesmeris', 'flawless', 'absolute', 'top-tier', 'highest level', 'top speech arts', 'text critique',
  'surpassing expectations', 'tahap tertinggi', 'penguasaan yang sempurna', 'bahasa penulisan sempurna', 'kritikan teks',
  'karya sastera mendalam', 'bertaraf tinggi',
];

const komponen = [
  { kod: 'BERTUTUR', nama: 'Bertutur', min: 0, maks: 100 },
  { kod: 'MEMBACA', nama: 'Membaca', min: 0, maks: 100 },
  { kod: 'MENULIS', nama: 'Menulis', min: 0, maks: 100 },
];
const kelas: Pick<Kelas, 'id' | 'komponen'> = { id: 'k-j40', komponen };
const hadir = { baik: { ms: 'b', en: 'b' }, sederhana: { ms: 's', en: 's' }, rendah: { ms: 'r', en: 'r' } };

/** A cloud kit that writes its own next steps for every band, with the live quotes in every band. */
function kitAwan(): KitAwan {
  return {
    frasa: kitConfig.band.map((b, i) => ({
      band: b.kod,
      pembuka: { ms: [`{nama} pembuka ${b.kod}`], en: [`{nama} opener ${b.kod}`] },
      kekuatan: komponen.map((k) => ({ komponen: k.kod, ms: [`Kuat ${k.nama}`], en: [`Strong ${k.nama}`] })),
      langkah: komponen.map((k, j) => ({
        komponen: k.kod,
        ms: [LANGKAH_MS[(i + j) % LANGKAH_MS.length]!, `Latih ${k.nama} ${b.kod}`],
        en: [LANGKAH_EN[(i + j) % LANGKAH_EN.length]!, `Practise ${k.nama} ${b.kod}`],
      })),
      kehadiran: hadir,
    })),
    larangan: [],
  };
}

const terbina = new Set(kitConfig.langkah_templat_band);
const aras = (band: string) => (kitLalai.band_rendah.includes(band) ? 'rendah' : 'tinggi');

describe('J40: next steps of the top bands come from the built-in kit', () => {
  it('config names TP5 and TP6, and only bands that exist', () => {
    expect([...terbina]).toEqual(['TP5', 'TP6']);
    for (const b of terbina) expect(kitConfig.band.map((x) => x.kod)).toContain(b);
  });

  it('a cloud kit with the live quotes: TP5 and TP6 next steps are the built-in phrases, in both languages', () => {
    const kit = binaKit(kelas, { sumber: 'IN_CLOUD', model: 'm' }, kitAwan());
    for (const b of terbina) {
      for (const k of komponen) {
        const sel = kit.frasa[b]!.langkah[k.kod]!;
        const t = kitLalai.langkah[aras(b)];
        // D148: the built-in phrase carries the component name in its own language (config/kit.json nama_komponen).
        expect(sel.en).toEqual(t.en.map((x) => x.split(kitConfig.pemegang_komponen).join(namaKomponen(k.nama, 'en'))));
        expect(sel.ms).toEqual(t.ms.map((x) => x.split(kitConfig.pemegang_komponen).join(namaKomponen(k.nama, 'ms'))));
      }
      const teks = JSON.stringify(kit.frasa[b]!.langkah);
      for (const q of [...LANGKAH_EN, ...LANGKAH_MS]) expect(teks).not.toContain(q);
    }
    expect(kit.langkahTerbina).toEqual(['TP5', 'TP6']);
  });

  it('bands below keep the cloud next steps the filter allows', () => {
    const kit = binaKit(kelas, { sumber: 'IN_CLOUD', model: 'm' }, kitAwan());
    for (const b of kitConfig.band.map((x) => x.kod).filter((x) => !terbina.has(x))) {
      // D148: the kept cloud phrase names the component in English ("Bertutur" → "Speaking").
      expect(kit.frasa[b]!.langkah.BERTUTUR!.en).toContain(`Practise ${namaKomponen('Bertutur', 'en')} ${b}`);
    }
  });

  it('a template kit carries no note (every phrase is built in already)', () => {
    const kit = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' });
    expect(kit.langkahTerbina).toBeUndefined();
  });

  it('the built-in TP5 and TP6 next steps themselves pass the phrase filter', () => {
    for (const b of terbina) {
      const t = kitLalai.langkah[aras(b)];
      expect([...t.ms, ...t.en].filter((x) => padanDilarang(x))).toEqual([]);
    }
  });
});

describe('J40: fourth pass of frasa_dilarang (openers and strengths of the top bands)', () => {
  it.each(PUJIAN)('quoted "%s" matches a pattern', (f) => {
    expect(padanDilarang(f)).not.toBeNull();
  });

  it.each(POLA_J40)('pattern "%s" is in config', (p) => {
    expect(kitConfig.frasa_dilarang).toContain(p);
  });

  it('no template phrase uses a J40 pattern', () => {
    const lalai = JSON.stringify(kitLalai).toLocaleLowerCase();
    expect(POLA_J40.filter((p) => lalai.includes(p))).toEqual([]);
  });
});
