// D148: built-in and cloud phrases name each component in their own language (config/kit.json nama_komponen). An English class read
// "Writing ialah kekuatan yang menonjol" in its Malay comments on /judge, and a Malay class "For the Menulis component" in English.
import { describe, expect, it } from 'vitest';
import { binaKit, namaKomponen } from '../src/kit/templat';

describe('D148: component names in the language of the phrase', () => {
  it('maps the listed names both ways, any case, and leaves other names as the class wrote them', () => {
    expect(namaKomponen('Writing', 'ms')).toBe('Menulis');
    expect(namaKomponen(' speaking ', 'ms')).toBe('Bertutur');
    expect(namaKomponen('Lisan', 'en')).toBe('Speaking');
    expect(namaKomponen('Writing', 'en')).toBe('Writing');
    expect(namaKomponen('Matematik', 'en')).toBe('Matematik');
  });

  it('template kit of an English class: Malay phrases say Menulis, English phrases say Writing', () => {
    const kit = binaKit({ id: 'k-d148', komponen: [{ kod: 'WRITE', nama: 'Writing', min: 0, maks: 100 }] }, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kit-d148');
    const ms = Object.values(kit.frasa).flatMap((b) => [...b.kekuatan.WRITE!.ms, ...b.langkah.WRITE!.ms]);
    const en = Object.values(kit.frasa).flatMap((b) => [...b.kekuatan.WRITE!.en, ...b.langkah.WRITE!.en]);
    expect(ms.length).toBeGreaterThan(0);
    expect(ms.some((x) => x.includes('Menulis'))).toBe(true);
    expect(ms.filter((x) => /\bWriting\b/i.test(x))).toEqual([]);
    expect(en.some((x) => x.includes('Writing'))).toBe(true);
  });
});
