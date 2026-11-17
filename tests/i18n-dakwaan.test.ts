import { describe, expect, it } from 'vitest';
import ms from '../src/i18n/ms.json';
import en from '../src/i18n/en.json';

// D62: ulasan murid ialah draf model di peranti HANYA bila model ada dan draf lulus pengesah; selebihnya templat
// bank frasa kit. Teks UI tidak boleh mendakwa setiap/semua ulasan ditulis oleh model.
const DAKWAAN_SEMUA = [
  /\b(each|every|all)\b[^.;:]*\bcomments?\b[^.;:]*\b(is|are)\s+(written|drafted|generated)\b/i,
  /\b(setiap|semua)\b[^.;:]*\bulasan\b[^.;:]*\b(ditulis|dijana|didraf)\s+oleh\b/i,
  /\bulasan\s+(setiap|semua)\b[^.;:]*\b(ditulis|dijana|didraf)\s+oleh\b/i,
];

describe('teks UI tidak mendakwa setiap ulasan ditulis model (D62)', () => {
  it('tiada kunci ms/en dengan dakwaan "setiap ulasan ditulis oleh model"', () => {
    const langgar: string[] = [];
    for (const [bahasa, kamus] of Object.entries({ ms, en })) {
      for (const [k, v] of Object.entries(kamus)) {
        if (DAKWAAN_SEMUA.some((re) => re.test(v))) langgar.push(`${bahasa}:${k}`);
      }
    }
    expect(langgar).toEqual([]);
  });

  it('corak menangkap ayat lama yang ditolak', () => {
    const lama = [
      'Each student comment is written by an on-device model and reviewed by the teacher.',
      'Setiap ulasan murid ditulis oleh model di peranti dan disemak oleh guru.',
      'Ulasan setiap murid ditulis oleh Gemini Nano, model kecil.',
    ];
    for (const s of lama) expect(DAKWAAN_SEMUA.some((re) => re.test(s)), s).toBe(true);
  });
});
