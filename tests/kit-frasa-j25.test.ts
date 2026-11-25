// J25 (jury round 3, PRAHANTAR §5 J25): second pass of the kit phrase filter. The 22 English phrases below are quoted from the kit
// recorded on 17 Nov (`tests/fixtures/rakaman-20261117/kelas-4-amanah.json`), as are their Malay twins: behaviour the marks cannot show, absolute claims,
// openers that judge effort or need, and next steps that hand pupils roles. `config/kit.json` `frasa_dilarang` holds short PATTERNS
// (not whole sentences) that catch each of them. The recorded runs then replay with zero matches in English and Malay, written to
// `docs/bukti/j25/ringkasan.json` with `TULIS_BUKTI=1 pnpm vitest run tests/kit-frasa-j25.test.ts`.
// Mutant check: dropping the J25 patterns from `config/kit.json` turns this file red.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { muatContoh } from '../src/kelas/repo';
import { kitConfig, kitLalai, padanDilarang } from '../src/kit/config';
import { mainRakaman } from '../src/rakaman/main';
import { SkemaRakaman } from '../src/rakaman/skema';

// J20b (D90): data/rakaman/ was recorded again on 25 Nov; the 17 Nov recordings these regression phrases were quoted from are frozen here.
const REKOD_17NOV = 'tests/fixtures/rakaman-20261117';

const TINGKAH_LAKU = [
  'pays attention when the teacher reads the text together',
  'can look at the pictures in the textbook carefully',
  'listens to verbal instructions carefully from the teacher',
  'copies uppercase letters with persistent effort',
  'uses body language to convey basic meaning',
  'gives a smile as a sign of verbal response',
  'completes the lines on written exercise sheets',
  'recognizes a few simple words that are frequently repeated',
];
const MUTLAK = [
  'displays high intellectual leadership inside the classroom',
  'writes without any grammatical and spelling flaws',
  'uses high-class English in daily interactions',
  'masters the entire lesson content beyond curriculum expectations',
  'shows extraordinary excellence in every aspect of this subject',
  'composes analytical essays with extremely convincing arguments',
];
const PEMBUKA = [
  'shows very basic effort in learning',
  'shows slow yet positive interest',
  'requires close guidance in all aspects of language instruction',
];
const LANGKAH = [
  'Deliver open lectures on global topics to audiences',
  'Guide school-level English discussion groups',
  'Contribute creative writing works for school publications',
  'Guide peers in weekly book review activities',
  'Connect letter dot-to-dot shapes to strengthen fine motor control',
];
const SEMUA = [...TINGKAH_LAKU, ...MUTLAK, ...PEMBUKA, ...LANGKAH];

/** Malay twins as recorded in the same kit (the Malay cell of the same phrase). */
const KEMBAR_MS = [
  'memberikan tumpuan apabila guru membaca teks bersama-sama',
  'dapat melihat gambar di dalam buku teks dengan teliti',
  'mendengar arahan lisan dengan teliti daripada guru',
  'menyalin huruf besar dengan usaha yang gigih',
  'menggunakan bahasa badan untuk menyampaikan maksud asas',
  'memberikan senyuman sebagai tanda tindak balas lisan',
  'melengkapkan garisan pada helaian latihan bertulis',
  'mengenali beberapa perkataan mudah yang sering diulang',
  'mempamerkan kepimpinan intelek yang tinggi di dalam kelas',
  'menulis tanpa sebarang kecacatan tatabahasa dan ejaan',
  'menggunakan bahasa Inggeris kelas tinggi dalam interaksi harian',
  'menguasai seluruh isi pelajaran melangkaui jangkaan kurikulum',
  'menunjukkan kecemerlangan luar biasa dalam setiap aspek subjek ini',
  'mengarang esei analitikal dengan hujah yang sangat menyakinkan',
  'menunjukkan usaha yang sangat asas dalam pembelajaran',
  'menunjukkan minat yang perlahan tetapi positif terhadap tugasan',
  'memerlukan bimbingan rapi dalam semua aspek pengajaran bahasa',
  'Sampaikan syarahan terbuka tentang topik global kepada audiens',
  'Bimbing kumpulan diskusi bahasa Inggeris peringkat sekolah',
  'Sumbangkan karya penulisan kreatif untuk penerbitan sekolah',
  'Bimbing rakan sebaya dalam aktiviti bedah buku mingguan',
  'Sambung titik-titik bentuk huruf bagi mengukuhkan kawalan motor halus',
];

/** Sentences that state only the level the marks show: they must stay allowed (J20 cases + template-style phrases). */
const SAH = [
  '{nama} shows strong mastery in Speaking.',
  '{nama} shows strong mastery.',
  'Practise speaking aloud at home.',
  '{nama} reads well.',
  '{nama} menguasai kandungan dengan baik.',
  'Berlatih bercakap.',
];

describe('J25: second pass of frasa_dilarang', () => {
  it('covers 22 quoted phrases', () => {
    expect(SEMUA).toHaveLength(22);
    expect(KEMBAR_MS).toHaveLength(22);
  });

  it.each(SEMUA)('EN "%s" matches a pattern', (f) => {
    expect(padanDilarang(`{nama} ${f}.`)).not.toBeNull();
  });

  it.each(KEMBAR_MS)('MS "%s" matches a pattern', (f) => {
    expect(padanDilarang(`{nama} ${f}.`)).not.toBeNull();
  });

  it('patterns are short (not whole sentences) and lower case', () => {
    for (const p of kitConfig.frasa_dilarang) {
      expect(p).toBe(p.toLocaleLowerCase());
      expect(p.split(/\s+/).length, p).toBeLessThanOrEqual(4);
    }
  });

  it('level-only sentences and every template phrase stay allowed', () => {
    expect(SAH.filter((x) => padanDilarang(x))).toEqual([]);
    const lalai = JSON.stringify(kitLalai);
    expect(kitConfig.frasa_dilarang.filter((p) => lalai.toLocaleLowerCase().includes(p))).toEqual([]);
  });
});

describe('J25: recorded runs replay with zero matches in English and Malay', () => {
  const contoh = new Map(
    readdirSync('data/contoh')
      .filter((f) => f.endsWith('.json'))
      .map((f) => [JSON.parse(readFileSync(`data/contoh/${f}`, 'utf8')).kelas.id as string, f.replace(/\.json$/, '')]),
  );
  const fail = readdirSync(REKOD_17NOV).filter((f) => f.endsWith('.json')).sort();

  it('every recorded class: comments on screen hold no banned pattern; summary matches docs/bukti/j25/ringkasan.json', async () => {
    const kelas: Record<string, { ulasan: number; padan_en: number; padan_ms: number; diganti: number }> = {};
    for (const f of fail) {
      const r = SkemaRakaman.parse(JSON.parse(readFileSync(`${REKOD_17NOV}/${f}`, 'utf8')));
      await muatContoh(contoh.get(r.kelas)!);
      const h = await mainRakaman(r.kelas, r);
      if (h.status !== 'siap') throw new Error(`${f}: ${h.status}`);
      kelas[r.kelas] = {
        ulasan: h.ulasan.length,
        padan_en: h.ulasan.filter((u) => padanDilarang(u.teks.en)).length,
        padan_ms: h.ulasan.filter((u) => padanDilarang(u.teks.ms)).length,
        diganti: h.kit.diganti ?? 0,
      };
    }
    for (const [k, v] of Object.entries(kelas)) {
      expect(v.ulasan, k).toBe(30);
      expect([v.padan_en, v.padan_ms], k).toEqual([0, 0]);
    }
    const ringkasan = { keterangan: 'J25: recorded runs (data/rakaman/) replayed through mainRakaman; padan_* = comments with a frasa_dilarang pattern; diganti = kit phrases replaced by template phrases of the same band.', kelas };
    const failBukti = 'docs/bukti/j25/ringkasan.json';
    if (process.env.TULIS_BUKTI === '1') writeFileSync(failBukti, `${JSON.stringify(ringkasan, null, 1)}\n`);
    expect(JSON.parse(readFileSync(failBukti, 'utf8'))).toEqual(ringkasan);
  });
});
