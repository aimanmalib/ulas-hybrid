// J26 (D89): two regression cases from the round-3 judge run. (1) A draft that copied the teacher note and ended with a lone quote
// mark is cleaned before the validator, so the pupil never sees the stray mark. (2) "excels" for a pupil whose best component is
// 53 to 59 out of 100 (TP3, lower half of six bands) is rejected as praise too strong. `config/pengesah.json` is not changed.
import { describe, expect, it } from 'vitest';
import amanah from '../data/contoh/kelas-4-amanah-english.json';
import type { Kelas, Murid } from '../src/kelas/skema';
import { binaKit } from '../src/kit/templat';
import { komponenTerbaikBawah, semakDraf, type KonteksSemak } from '../src/pengesah';
import { kiraPilihan, purataPeratus } from '../src/templat/pilihan';
import { bersihDraf, binaUlasan } from '../src/ulasan/jana';
import { promptMurid, promptSistem } from '../src/ulasan/prompt';
import { kitConfig, padanDilarang } from '../src/kit/config';
import { pengesahConfig as cfg } from '../src/pengesah/config';

type Contoh = { kelas: Omit<Kelas, 'kitId' | 'dicipta' | 'dikemaskini'>; murid: Murid[] };
const c = amanah as unknown as Contoh;
const kelas = { ...c.kelas, kitId: 'kit-j26', dicipta: 1, dikemaskini: 1 } as Kelas;
const kit = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kit-j26');
const murid = (nama: string) => c.murid.find((m) => m.nama === nama)!;
const konteks = (m: Murid): KonteksSemak => ({ kelas, kit, murid: m, namaLain: c.murid.filter((x) => x.id !== m.id).map((x) => x.nama), purata: purataPeratus(m, kelas.komponen)! });

describe('J26 dangling quote after a copied note', () => {
  const m = murid('Adam bin Fauzi');
  const pilihan = kiraPilihan(m, kelas, kit.band)!;
  const draf = '[NAME] reads a wide range of texts with understanding. Essays are well organised with a rich vocabulary. "';

  it('the draft copies this pupil\'s note word for word', () => expect(draf).toContain(m.nota));

  it('a lone trailing quote is removed; balanced quotes stay', () => {
    expect(bersihDraf(draf)).toBe(`[NAME] reads a wide range of texts with understanding. ${m.nota}`);
    expect(bersihDraf('[NAME] wrote "My Town" well. "”')).toBe('[NAME] wrote "My Town" well.');
    expect(bersihDraf('[NAME] read "My Town" aloud with care."')).toBe('[NAME] read "My Town" aloud with care.');
    expect(bersihDraf('[NAME] wrote "My Town" well.')).toBe('[NAME] wrote "My Town" well.');
    expect(bersihDraf('[NAME] wrote “My Town” well.')).toBe('[NAME] wrote “My Town” well.');
  });

  it('the review shown to the teacher never ends with the stray quote', () => {
    const u = binaUlasan({ kelas, kit, murid: m, namaLain: [], pilihan, masa_ms: 1, jawapan: { salinan: pilihan, draf_en: draf } });
    expect(u.teks.en).not.toMatch(/"\s*$/);
    expect(u.teks.en.match(/"/g) ?? []).toHaveLength(0);
  });
});

describe('J26 strong praise for a TP3 best component', () => {
  const excels = '[NAME] excels in speaking and reads texts with understanding. To grow, [NAME] should write longer sentences in each paragraph.';

  it.each(['Juliana Majalang', 'Wong Jun En', 'Syahmi bin Zainal'])('%s (a component at 53/100, best component in TP3): "excels" is rejected', (nama) => {
    const m = murid(nama);
    expect(Object.values(m.markah)).toContain(53);
    const pilihan = kiraPilihan(m, kelas, kit.band)!;
    expect(komponenTerbaikBawah(konteks(m))).toBe(true);
    expect(semakDraf(excels, pilihan.band, konteks(m))).toContain('pujian_kuat');
  });

  it('the same draft without strong praise is accepted for that pupil', () => {
    const m = murid('Juliana Majalang');
    const d = '[NAME] reads texts and speaks at a fair level. To grow, [NAME] should write longer sentences in each paragraph.';
    expect(semakDraf(d, kiraPilihan(m, kelas, kit.band)!.band, konteks(m))).toEqual([]);
  });

  it('a pupil with a component in the upper half may still be called strong', () => {
    const m = murid('Chong Mei Hui');
    expect(komponenTerbaikBawah(konteks(m))).toBe(false);
    const d = '[NAME] is a strong reader of longer texts. To grow, [NAME] should plan each paragraph before writing.';
    expect(semakDraf(d, kiraPilihan(m, kelas, kit.band)!.band, konteks(m))).not.toContain('pujian_kuat');
  });
});

describe('J26 prompt', () => {
  it('the system prompt limits the draft to the level each score shows', () => {
    const p = promptSistem(kelas, kit);
    expect(p).toContain('Describe only the level each score shows.');
    expect(p).toContain("Do not copy the teacher's note word for word.");
  });

  it('example phrases that match a kit pattern never reach the model', () => {
    const m = murid('Adam bin Fauzi');
    const pilihan = kiraPilihan(m, kelas, kit.band)!;
    const dilarang = 'NAMA is a role model who listens in class.';
    expect(padanDilarang(dilarang)).not.toBeNull();
    const k = structuredClone(kit);
    const f = k.frasa[pilihan.band]!.kekuatan[pilihan.kekuatan[0]!]!;
    f.en = [dilarang.replace('NAMA', kitConfig.pemegang_nama), ...f.en];
    const p = promptMurid(m, kelas, k, pilihan);
    expect(p).not.toContain('role model');
    expect(p).toContain(`Example phrase for ${pilihan.kekuatan[0]}: `);
  });

  it('an example phrase with an absolute claim is skipped for the next variant', () => {
    const m = murid('Tharun a/l Velu');
    const pilihan = kiraPilihan(m, kelas, kit.band)!;
    const k = structuredClone(kit);
    const f = k.frasa[pilihan.band]!.kekuatan[pilihan.kekuatan[0]!]!;
    f.en = [`${kitConfig.pemegang_nama} produces top-tier writing.`, `${kitConfig.pemegang_nama} writes long essays in clear paragraphs.`];
    const p = promptMurid(m, kelas, k, pilihan);
    expect(p).not.toContain('top-tier');
    expect(p).toContain('writes long essays in clear paragraphs.');
  });

  it('a pupil whose best component is TP3 gets the strong-praise words to avoid, and no example that uses them', () => {
    const m = murid('Juliana Majalang');
    const pilihan = kiraPilihan(m, kelas, kit.band)!;
    const k = structuredClone(kit);
    for (const kod of pilihan.kekuatan) k.frasa[pilihan.band]!.kekuatan[kod]!.en = [`${kitConfig.pemegang_nama} excels at this skill.`];
    const p = promptMurid(m, kelas, k, pilihan);
    expect(p).toContain(`Never use: ${cfg.pujian_kuat.join(', ')}.`);
    expect(p).not.toContain('excels at this skill');
    expect(p).not.toMatch(/Example phrase for [A-Z]+: $/m);
  });

  it('a pupil with an upper-half component gets no praise ban', () => {
    const m = murid('Chong Mei Hui');
    expect(promptMurid(m, kelas, kit, kiraPilihan(m, kelas, kit.band)!)).not.toContain('Never use:');
  });
});
