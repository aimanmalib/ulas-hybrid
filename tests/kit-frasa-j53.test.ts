// J53 (D119): sixth pass of `frasa_dilarang`, praise a Year 3 mark cannot show. The recorded kit (data/rakaman/kelas-4-amanah.json) still
// gave TP5 and TP6 pupils phrases such as "unmatched work standards" and "extraordinarily great public speaking mastery", and the Malay
// comment of every such pupil is built from these phrases. Three recorded Gemini Nano drafts had copied "top-level creativity and mature
// language style"; the validator now rejects them, so the English sample class keeps 16 of 30 drafts instead of 19. The quotes below
// are copied from that kit as test text. Mutant check: removing the J53 line from `config/kit.json` turns this file red.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { muatContoh } from '../src/kelas/repo';
import { kitConfig, kitLalai, padanDilarang } from '../src/kit/config';
import { mainRakaman } from '../src/rakaman/main';
import { SkemaRakaman } from '../src/rakaman/skema';

/** TP5 and TP6 cells of the recorded kit, as the cloud wrote them. */
const PETIKAN = [
  '{nama} demonstrates a superior and impressive level of competence.',
  'Reading displays optimal fluency in various text forms.',
  'Writing showcases top-level creativity and mature language style.',
  '{nama} consistently shows unmatched work standards.',
  'Speaking involves extraordinarily great public speaking mastery.',
  'Speaking reflects the ability to captivate listeners with well-reasoned arguments.',
  '{nama} menunjukkan tahap kompetensi yang unggul dan mengagumkan.',
  'Bacaan memaparkan kelancaran optimum dalam pelbagai bentuk teks.',
  'Penulisan menunjukkan kebolehan menghasilkan tugasan yang kemas dan bermutu tinggi.',
  '{nama} mencapai tahap penguasaan tertinggi yang amat cemerlang dan membanggakan.',
  'Bacaan memaparkan kelancaran sempurna dalam pelbagai petikan kompleks.',
  'Penulisan melibatkan pengolahan idea yang sangat bernas serta sempurna.',
  'Pertuturan memaparkan komunikasi lisan yang sempurna dalam semua situasi.',
];
const POLA_J53 = [
  'superior', 'optimal', 'top-level', 'unmatched', 'extraordinar', 'captivate', 'mature language', 'mengagumkan', 'optimum',
  'bermutu tinggi', 'penguasaan tertinggi', 'kelancaran sempurna', 'serta sempurna', 'sempurna dalam semua',
];

const contoh = new Map(
  readdirSync('data/contoh')
    .filter((f) => f.endsWith('.json'))
    .map((f) => [JSON.parse(readFileSync(`data/contoh/${f}`, 'utf8')).kelas.id as string, f.replace(/\.json$/, '')]),
);
const j35 = JSON.parse(readFileSync('docs/bukti/j35/ringkasan.json', 'utf8')) as { rakaman_baharu: Record<string, { dikekalkan: number }> };

describe('J53: sixth pass of frasa_dilarang (top-band praise of the recorded kit)', () => {
  it.each(PETIKAN)('quoted "%s" matches a pattern', (f) => {
    expect(padanDilarang(f)).not.toBeNull();
  });

  it.each(POLA_J53)('pattern "%s" is in config', (p) => {
    expect(kitConfig.frasa_dilarang).toContain(p);
  });

  it('no built-in template phrase uses a J53 pattern', () => {
    const lalai = JSON.stringify(kitLalai).toLocaleLowerCase();
    expect(POLA_J53.filter((p) => lalai.includes(p))).toEqual([]);
  });

  it('ordinary praise teachers use stays allowed', () => {
    for (const f of ['An impressive effort in Reading.', 'Writing shows high-quality work for the year.', 'Prestasi yang cemerlang dalam Bacaan.'])
      expect(padanDilarang(f), f).toBeNull();
  });

  it('recorded run: none of the patterns is displayed, and the kept drafts match docs/bukti/j35/ringkasan.json', async () => {
    for (const f of readdirSync('data/rakaman').filter((x) => x.endsWith('.json')).sort()) {
      const r = SkemaRakaman.parse(JSON.parse(readFileSync(`data/rakaman/${f}`, 'utf8')));
      await muatContoh(contoh.get(r.kelas)!);
      const h = await mainRakaman(r.kelas, r);
      expect(h.status, f).toBe('siap');
      if (h.status !== 'siap') continue;
      const dipapar = h.ulasan.flatMap((u) => POLA_J53.filter((p) => `${u.teks.en} ${u.teks.ms}`.toLocaleLowerCase().includes(p)));
      expect(dipapar, f).toEqual([]);
      expect(h.ulasan.filter((u) => u.sumber === 'ON_DEVICE').length, f).toBe(j35.rakaman_baharu[r.kelas]!.dikekalkan);
    }
  }, 120_000);
});
