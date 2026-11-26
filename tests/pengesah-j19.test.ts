// J19: validator rejects absolute claims in every band and "secure"/"solid" praise for a very low average; an accepted English draft
// gets the kit attendance sentence when the Malay comment has one and the draft does not. Drafts are real on-device output (D80).
import { describe, expect, it } from 'vitest';
import amanah from '../data/contoh/kelas-4-amanah-english.json';
import type { Kelas, Murid } from '../src/kelas/skema';
import { binaKit } from '../src/kit/templat';
import { sebutKehadiran, semakDraf, type KonteksSemak } from '../src/pengesah';
import { pengesahConfig as cfg } from '../src/pengesah/config';
import { kiraPilihan, purataPeratus } from '../src/templat/pilihan';
import { binaUlasan } from '../src/ulasan/jana';
import { ulasanConfig } from '../src/ulasan/config';

type Contoh = { kelas: Omit<Kelas, 'kitId' | 'dicipta' | 'dikemaskini'>; murid: Murid[] };
const c = amanah as unknown as Contoh;
const kelas = { ...c.kelas, kitId: 'kit-j19', dicipta: 1, dikemaskini: 1 } as Kelas;
const kit = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kit-j19');
const murid = (nama: string) => c.murid.find((m) => m.nama === nama)!;

function semak(nama: string, draf: string) {
  const m = murid(nama);
  const pilihan = kiraPilihan(m, kelas, kit.band)!;
  const k: KonteksSemak = { kelas, kit, murid: m, namaLain: c.murid.filter((x) => x.id !== m.id).map((x) => x.nama), purata: purataPeratus(m, kelas.komponen)! };
  return { sebab: semakDraf(draf, pilihan.band, k), pilihan, m };
}

describe('J19 validator', () => {
  it('Kavin (22/20/13): the judge’s live draft "secure foundation" is rejected', () => {
    const d =
      '[NAME] demonstrates a secure foundation in Reading and Writing. To further develop their ability to express themselves verbally, consistent guided practice in Speaking a few times a week will build their confidence.';
    const { sebab } = semak('Kavin a/l Muniandy', d);
    expect(sebab).toContain('pujian_kuat');
    expect(sebab).toContain('pujian_purata_rendah');
  });

  it('Chong Mei Hui (Speaking 64): the recorded draft "comparable to native speakers" is rejected for an absolute claim', () => {
    const d =
      "[NAME] appreciates complex reading materials with deep understanding. [NAME] speaks with fluency comparable to native speakers. To further develop, [NAME] should focus on writing discussion essays on current children's world issues.";
    // J20 (D81): "native speaker" is also a kit pattern no mark can show, so the draft carries both reasons.
    expect(semak('Chong Mei Hui', d).sebab).toEqual(['dakwaan_mutlak', 'frasa_dilarang']);
  });

  it('"top-tier" and "perfect fluency" are rejected in the top band too', () => {
    const d =
      '[NAME] produces top-tier writing that is highly creative. [NAME] also delivers authoritative speeches with perfect fluency. Moving forward, [NAME] should focus on studying simplified classic literature texts adapted for the age group.';
    const { sebab, pilihan } = semak('Tharun a/l Velu', d);
    expect(pilihan.band).toBe(kit.band[kit.band.length - 1]!.kod);
    expect(sebab).toContain('dakwaan_mutlak');
  });

  it('config: "secure" and "solid" are strong praise; the absolute-claim list has the words the judge found', () => {
    expect(cfg.pujian_kuat).toEqual(expect.arrayContaining(['secure', 'solid']));
    expect(cfg.dakwaan_mutlak).toEqual(expect.arrayContaining(['native speaker', 'perfect', 'authoritative', 'top-tier', 'flawless', 'penutur asli', 'sempurna']));
    // Kavin's average must sit below the no-praise threshold (D80 table).
    expect(purataPeratus(murid('Kavin a/l Muniandy'), kelas.komponen)!).toBeLessThan(cfg.pujian_purata_maks);
  });
});

describe('J19 attendance sentence in the English draft', () => {
  const m = murid('Chong Mei Hui');
  const pilihan = kiraPilihan(m, kelas, kit.band)!;
  const bina = (draf: string) => binaUlasan({ kelas, kit, murid: m, namaLain: [], pilihan, masa_ms: 1, jawapan: { salinan: pilihan, draf_en: draf } });

  it('Malay mentions attendance, the draft does not: the kit English attendance sentence is added', () => {
    expect(ulasanConfig.susunan[kelas.panjang].kehadiran).toBe(true);
    expect(pilihan.kehadiran).not.toBeNull();
    const u = bina('[NAME] reads with care and writes clear answers. More practice in speaking will help [NAME] share ideas.');
    expect(u.sumber).toBe('ON_DEVICE');
    const ayat = kit.frasa[pilihan.band]!.kehadiran[pilihan.kehadiran!].en;
    expect(sebutKehadiran(ayat)).toBe(true);
    expect(u.teks.en.endsWith(ayat.replace('{nama}', 'Chong Mei Hui'))).toBe(true);
    expect(sebutKehadiran(u.teks.en)).toBe(true);
  });

  // J33 replaces the J19 rule "a draft that already mentions attendance is left as it is": the draft's own attendance sentence is
  // dropped and the kit sentence for the computed category is used, so English and Malay say the same thing (tests/draf-j33.test.ts).
  it('a draft that already mentions attendance: its sentence is replaced by the kit sentence (J33)', () => {
    const d = '[NAME] reads with care and writes clear answers. Consistent attendance supports learning in speaking.';
    const ayat = kit.frasa[pilihan.band]!.kehadiran[pilihan.kehadiran!].en.replace('{nama}', 'Chong Mei Hui');
    expect(bina(d).teks.en).toBe(`Chong Mei Hui reads with care and writes clear answers. ${ayat}`);
  });
});
