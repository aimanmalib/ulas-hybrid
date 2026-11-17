// J11 (D64): ayat pemerhatian dalam kit (awan atau templat), pemasang BM + EN, draf Nano, dan baris gilir dengan pengelas palsu.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appConfig } from '../src/config';
import { db } from '../src/kelas/db';
import type { Kelas, Murid, Pilihan } from '../src/kelas/skema';
import { kitLalai } from '../src/kit/config';
import { binaPrompt } from '../src/kit/prompt';
import { huraiKit, skemaJson, type KitAwan } from '../src/kit/skema';
import { binaKit } from '../src/kit/templat';
import { bahasaKelas, semakTeks } from '../src/pengesah';
import { pasangDariKit } from '../src/templat/pasang';
import { setKilangPenulisUjian, mulaJana } from '../src/ulasan/baris';
import { ulasanConfig } from '../src/ulasan/config';
import { binaUlasan } from '../src/ulasan/jana';
import { kodPemerhatian, pemerhatianConfig, type Pengelas } from '../src/ulasan/pemerhatian';
import type { PenulisPeranti } from '../src/ulasan/peranti';

const komponen = [
  { kod: 'BACA', nama: 'Membaca', min: 0, maks: 100 },
  { kod: 'TULIS', nama: 'Menulis', min: 0, maks: 100 },
];
const kelas: Kelas = {
  id: 'kp', nama: '5 Pemerhatian', subjek: 'Bahasa Melayu', tahap: 'Tahun 5', penggal: 'Penggal 2', topik: 'Puisi', nada: 'mesra',
  bahasa: 'both', panjang: 'pendek', komponen, kitId: 'kitp', dicipta: 1, dikemaskini: 1,
};
const kod = kodPemerhatian();
const kitT = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kitp');
const murid: Murid = { id: 'mp0', kelasId: 'kp', nama: 'Aisyah binti Rahman', markah: { BACA: 70, TULIS: 60 }, kehadiran: { peratus: 95 }, nota: 'Rajin bertanya.' };
const asas: Pilihan = { band: 'TP4', kekuatan: ['BACA'], langkah: 'TULIS', kehadiran: 'baik' };

describe('J11 kit: pemerhatian', () => {
  it('config templat ada ayat BM + EN untuk SETIAP kod, dengan pemegang nama, dan lulus pengesah teks', () => {
    expect(Object.keys(kitLalai.pemerhatian).sort()).toEqual([...kod].sort());
    for (const k of kod) for (const b of ['ms', 'en'] as const) expect(kitLalai.pemerhatian[k]![b]).toContain('{nama}');
  });

  it('kit templat: setiap kod diisi dari config', () => {
    expect(kitT.pemerhatian).toEqual(kitLalai.pemerhatian);
  });

  it('kit awan: ayat awan dipakai; ayat berdakwaan kemajuan, satu bahasa kosong atau kod asing = templat; skema hantar mewajibkan medan', () => {
    const awan: KitAwan = {
      frasa: [],
      larangan: [],
      pemerhatian: [
        { kod: kod[0]!, ms: '{nama} berani bercakap di hadapan kelas.', en: '{nama} speaks bravely in front of the class.' },
        { kod: kod[1]!, ms: '{nama} semakin yakin.', en: '{nama} is more confident.' },
        { kod: kod[2]!, ms: '  ', en: '{nama} asks good questions.' },
        { kod: 'bukan_kod', ms: 'x', en: 'x' },
      ],
    };
    const k = binaKit(kelas, { sumber: 'IN_CLOUD', model: 'm' }, awan, 'kawan');
    expect(k.pemerhatian![kod[0]!]).toEqual({ ms: '{nama} berani bercakap di hadapan kelas.', en: '{nama} speaks bravely in front of the class.' });
    expect(k.pemerhatian![kod[1]!]).toEqual(kitLalai.pemerhatian[kod[1]!]);
    expect(k.pemerhatian![kod[2]!]).toEqual(kitLalai.pemerhatian[kod[2]!]);
    expect(Object.keys(k.pemerhatian!)).not.toContain('bukan_kod');
    // Sandaran peranti (J7, Nano tiada BM) = templat sahaja.
    expect(binaKit(kelas, { sumber: 'ON_DEVICE', model: 'n' }, awan, 'kp2', true).pemerhatian).toEqual(kitLalai.pemerhatian);
    expect((skemaJson() as { required: string[] }).required).toContain('pemerhatian');
    // Kit rakaman sebelum J11 (tiada medan) masih sah dihurai.
    expect(huraiKit(JSON.stringify({ frasa: [{ band: 'TP1', pembuka: { ms: ['a'], en: ['a'] }, kekuatan: [], langkah: [],
      kehadiran: { baik: { ms: 'a', en: 'a' }, sederhana: { ms: 'a', en: 'a' }, rendah: { ms: 'a', en: 'a' } } }], larangan: [] }))).not.toBeNull();
  });

  it('prompt kit menyenaraikan setiap kod dari config dan tidak membawa nota atau nama murid', () => {
    const p = binaPrompt('{"subjek":"X"}');
    for (const k of pemerhatianConfig.kod) expect(p).toContain(`- ${k.kod}: the student ${k.huraian_en}`);
    expect(p).not.toContain('{{PEMERHATIAN}}');
  });
});

describe('J11 pemasang', () => {
  const o = { nama: murid.nama, panjang: kelas.panjang, benih: 'mp0' };
  it('ayat pemerhatian masuk BM dan EN dengan nama; tiada kod = teks sama seperti sebelum J11; had ikut susunan', () => {
    const tanpa = { ms: pasangDariKit(kitT, asas, 'ms', o), en: pasangDariKit(kitT, asas, 'en', o) };
    const p = { ...asas, pemerhatian: [kod[2]!, kod[3]!] };
    const ms = pasangDariKit(kitT, p, 'ms', o);
    const en = pasangDariKit(kitT, p, 'en', o);
    const n = ulasanConfig.susunan.pendek.pemerhatian;
    const ayat = (b: 'ms' | 'en', k: string) => kitLalai.pemerhatian[k]![b].replace('{nama}', 'Aisyah');
    expect(ms).toContain(ayat('ms', kod[2]!));
    expect(en).toContain(ayat('en', kod[2]!));
    if (n < 2) expect(en).not.toContain(ayat('en', kod[3]!));
    expect(pasangDariKit(kitT, { ...asas, pemerhatian: [] }, 'en', o)).toBe(tanpa.en);
    expect(en).not.toContain('{nama}');
    // Kit lama tanpa medan pemerhatian (IndexedDB sebelum J11) = ayat templat.
    expect(pasangDariKit({ ...kitT, pemerhatian: undefined }, p, 'en', o)).toBe(en);
  });

  it('setiap panjang: ulasan templat dengan pemerhatian maksimum kekal dalam had panjang (tiada bendera panjang)', () => {
    for (const panjang of ['pendek', 'sederhana', 'panjang'] as const) {
      const k = { ...kelas, panjang };
      for (let i = 0; i < kod.length; i++) {
        const p = { ...asas, kekuatan: ['BACA', 'TULIS'], pemerhatian: [kod[i]!, kod[(i + 1) % kod.length]!] };
        const u = binaUlasan({ kelas: k, kit: kitT, murid, namaLain: [], pilihan: p, masa_ms: 1 });
        for (const b of bahasaKelas(k.bahasa)) expect(semakTeks(u.teks[b], b, { kelas: k, kit: kitT, murid, namaLain: [], purata: 65 })).toEqual([]);
      }
    }
  });

  it('draf Nano: pemerhatian disambung bila muat dalam had; jika tidak draf dikekalkan', () => {
    const p = { ...asas, pemerhatian: [kod[2]!] };
    const pendek = '[NAME] reads with care and joins every class discussion.';
    const u = binaUlasan({ kelas, kit: kitT, murid, namaLain: [], pilihan: p, masa_ms: 1, jawapan: { salinan: p, draf_en: pendek } });
    expect(u.sumber).toBe('ON_DEVICE');
    expect(u.teks.en).toBe(`Aisyah reads with care and joins every class discussion. ${kitLalai.pemerhatian[kod[2]!]!.en.replace('{nama}', 'Aisyah')}`);
    const maks = appConfig.panjang_ulasan.pendek.maks_perkataan;
    const panjang = `[NAME] ${Array.from({ length: maks - 4 }, () => 'reads').join(' ')} well.`;
    const u2 = binaUlasan({ kelas, kit: kitT, murid, namaLain: [], pilihan: p, masa_ms: 1, jawapan: { salinan: p, draf_en: panjang } });
    if (u2.sumber === 'ON_DEVICE') expect(u2.teks.en).not.toContain('asks questions');
    expect(binaUlasan({ kelas, kit: kitT, murid, namaLain: [], pilihan: asas, masa_ms: 1, pemerhatianGagal: true }).bendera.map((b) => b.kod)).toContain('pemerhatian_gagal');
  });
});

describe('J11 baris gilir', () => {
  const senarai: Murid[] = [
    { ...murid, id: 'q0', nama: 'Aisyah binti Rahman', nota: 'Rajin bertanya.' },
    { ...murid, id: 'q1', nama: 'Tan Wei Ming', nota: '' },
    { ...murid, id: 'q2', nama: 'Kavitha a/p Raju', nota: 'Gagal.' },
  ];
  beforeEach(async () => {
    await Promise.all([db.kelas.clear(), db.murid.clear(), db.kit.clear(), db.ulasan.clear()]);
    await db.kelas.put(kelas);
    await db.kit.put(kitT);
    await db.murid.bulkPut(senarai);
  });
  const penulis = (): PenulisPeranti => ({
    sediakan: vi.fn(async (k: (x: number) => void) => k(1)),
    tulis: vi.fn(async () => {
      throw new Error('draf tidak diuji di sini');
    }),
  });

  it('mod peranti: pengelas dipanggil HANYA dengan nota (bukan nama), nota kosong dilangkau, gagal = bendera; mod templat tidak memanggilnya', async () => {
    const dipanggil: string[] = [];
    const pengelas: Pengelas = {
      sediakan: vi.fn(),
      kelas: vi.fn(async (nota: string) => {
        dipanggil.push(nota);
        if (nota === 'Gagal.') throw new Error('nano');
        return [kod[2]!];
      }),
    };
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setKilangPenulisUjian(async () => penulis(), async () => pengelas);
    await mulaJana('kp', 'peranti');
    expect(dipanggil.sort()).toEqual(['Gagal.', 'Rajin bertanya.']);
    const u = Object.fromEntries((await db.ulasan.toArray()).map((x) => [x.muridId, x]));
    expect(u.q0!.pilihan.pemerhatian).toEqual([kod[2]]);
    expect(u.q0!.teks.ms).toContain(kitLalai.pemerhatian[kod[2]!]!.ms.replace('{nama}', 'Aisyah'));
    expect(u.q1!.pilihan.pemerhatian).toBeUndefined();
    expect(u.q2!.bendera.map((b) => b.kod)).toContain('pemerhatian_gagal');

    const lain = vi.fn(async () => pengelas);
    setKilangPenulisUjian(async () => null, lain);
    await mulaJana('kp', 'templat', { semua: true });
    expect(lain).not.toHaveBeenCalled();
    expect((await db.ulasan.toArray()).every((x) => !x.pilihan.pemerhatian)).toBe(true);
  });
});
