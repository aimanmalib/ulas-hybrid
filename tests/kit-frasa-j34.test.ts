// J34 (jury round 4, PRAHANTAR §5 J34): third pass of the kit phrase filter, Malay and English. The three quotes below are from the
// kit recorded on 25 Nov (`data/rakaman/`): an exaggerated strength for a middle mark (Writing 62) and two next steps no Year 3 or
// Year 5 child can do. `config/kit.json` `frasa_dilarang` gains short patterns for exaggerated or absolute praise and for activities
// beyond the age; `src/prompt/kit.md` gains two rules (next steps fit the school year in the request; TP3 and TP4 are middle bands).
// Invariants: every template phrase (`config/kit-lalai.json`) and the level-only sentences of J20/J25 stay allowed.
// Mutant check: dropping the J34 patterns from `config/kit.json` turns this file red.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { kitConfig, kitLalai, padanDilarang } from '../src/kit/config';

const PETIKAN = [
  '{nama} menunjukkan kesempurnaan dalam aspek ejaan dan struktur ayat.',
  'Hasilkan laporan kritikan sastera yang profesional dan terperinci.',
  'Kendalikan sesi forum, perbahasan, atau taklimat rasmi peringkat sekolah.',
];

/** Patterns this pass adds (PELAN J34). Each must be in the config and must catch a sentence that uses it. */
const MUTLAK = [
  'mutlak', 'tiada tolok bandingnya', 'tiada sebarang cacat cela', 'kesempurnaan', 'karya agung', 'peringkat tertinggi', 'memukau',
  'amat mendalam', 'sangat matang', 'kosa kata tahap tinggi', 'absolute mastery', 'masterpiece', 'sophisticated command',
  'complex texts', 'high fluency', 'mind-challenging',
];
const UMUR = [
  'forum', 'perbahasan', 'taklimat rasmi', 'pidato', 'berpidato', 'pengacaraan majlis', 'kritikan sastera', 'profesional',
  'sastera klasik', 'ilmiah peringkat tinggi', 'cabaran semasa', 'membimbing murid lain', 'panel discussion', 'mini-forum', 'debate',
  'official briefing', 'lecturing', 'literary', 'advanced essay',
];

/** Level-only sentences (J20, J25) and plain next steps for a child: they must stay allowed. */
const SAH = [
  '{nama} shows strong mastery in Speaking.',
  '{nama} shows strong mastery.',
  'Practise speaking aloud at home.',
  '{nama} reads well.',
  '{nama} menguasai kandungan dengan baik.',
  'Berlatih bercakap.',
  '{nama} writes clear sentences with few spelling errors.',
  'Read a short storybook aloud for 10 minutes each evening.',
  'Baca buku cerita pendek dengan kuat selama 10 minit setiap petang.',
  '{nama} menulis ayat yang jelas dengan sedikit kesilapan ejaan.',
];

describe('J34: third pass of frasa_dilarang', () => {
  it.each(PETIKAN)('quoted "%s" matches a pattern', (f) => {
    expect(padanDilarang(f)).not.toBeNull();
  });

  it.each([...MUTLAK, ...UMUR])('pattern "%s" is in config and catches a sentence', (p) => {
    expect(kitConfig.frasa_dilarang).toContain(p);
    expect(padanDilarang(`{nama} ${p.toLocaleUpperCase()} here.`)).not.toBeNull();
  });

  it('level-only sentences and every template phrase stay allowed', () => {
    expect(SAH.filter((x) => padanDilarang(x))).toEqual([]);
    const lalai = JSON.stringify(kitLalai).toLocaleLowerCase();
    expect(kitConfig.frasa_dilarang.filter((p) => lalai.includes(p))).toEqual([]);
  });
});

describe('J34: kit prompt rules', () => {
  const prompt = readFileSync('src/prompt/kit.md', 'utf8');

  it('next steps fit the school year in the request', () => {
    expect(prompt).toContain('next steps must be something a child in that year can do in class or at home');
  });

  it('TP3 and TP4 are middle bands', () => {
    expect(prompt).toContain('TP3 and TP4 are middle bands: do not use excellent, high, mature, deep or perfect for them');
  });
});
