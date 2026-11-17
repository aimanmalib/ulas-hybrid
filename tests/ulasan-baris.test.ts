// P4a: baris gilir ulasan (berturutan, jeda, sambung, simpan setiap murid) dengan penulis peranti palsu, dan status model (PRD §4.7).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../src/kelas/db';
import type { Kelas, Murid } from '../src/kelas/skema';
import { binaKit } from '../src/kit/templat';
import { bacaStatusModel, telefon } from '../src/model/status';
import { anggaranBaki, jedaJana, mulaJana, setKilangPenulisUjian } from '../src/ulasan/baris';
import type { PenulisPeranti } from '../src/ulasan/peranti';

const komponen = [
  { kod: 'BACA', nama: 'Membaca', min: 0, maks: 100 },
  { kod: 'TULIS', nama: 'Menulis', min: 0, maks: 100 },
];
const kelas: Kelas = {
  id: 'kb', nama: '5 Baris', subjek: 'Bahasa Melayu', tahap: 'Tahun 5', penggal: 'Penggal 2', topik: 'Puisi', nada: 'mesra',
  bahasa: 'both', panjang: 'pendek', komponen, kitId: 'kitb', dicipta: 1, dikemaskini: 1,
};
const kit = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kitb');
const nama = ['Aisyah binti Rahman', 'Tan Wei Ming', 'Kavitha a/p Raju', 'Daniel anak Jawing'];
const murid: Murid[] = nama.map((n, i) => ({
  id: `mb${i}`, kelasId: 'kb', nama: n, markah: { BACA: 50 + i * 10, TULIS: i === 3 ? null : 60 }, kehadiran: { peratus: 95 }, nota: '',
}));

function penulisPalsu(o: { gagalPada?: number; selepas?: (n: number) => void } = {}) {
  const rekod: string[] = [];
  const p: PenulisPeranti = {
    sediakan: vi.fn(async (k: (x: number) => void) => k(1)),
    tulis: vi.fn(async (r: string) => {
      rekod.push(r);
      o.selepas?.(rekod.length);
      if (rekod.length === o.gagalPada) throw new Error('nano');
      const pilih = /band: (\w+)\. kekuatan: ([\w, ]+)\. langkah: (\w+)\. kehadiran: (\w+)\./.exec(r)!;
      return JSON.stringify({ band: pilih[1], kekuatan: pilih[2]!.split(', '), langkah: pilih[3], kehadiran: pilih[4],
        draf_en: '[NAME] reads with care and joins every class discussion. Next, [NAME] can plan each paragraph before writing it.' });
    }),
  };
  return { p, rekod };
}

beforeEach(async () => {
  await Promise.all([db.kelas.clear(), db.murid.clear(), db.kit.clear(), db.ulasan.clear()]);
  await db.kelas.put(kelas);
  await db.kit.put(kit);
  await db.murid.bulkPut(murid);
});

describe('baris gilir ulasan', () => {
  it('mod templat: semua murid sah disimpan, markah tidak lengkap dilangkau, tiada penulis peranti dibina', async () => {
    const kilang = vi.fn(async () => null);
    setKilangPenulisUjian(kilang);
    const k = await mulaJana('kb', 'templat');
    expect(k).toMatchObject({ status: 'siap', jumlah: 4, selesai: 4, dilangkau: 1 });
    expect(kilang).not.toHaveBeenCalled();
    const u = await db.ulasan.toArray();
    expect(u).toHaveLength(3);
    expect(u.every((x) => x.sumber === 'TEMPLAT' && x.kitId === 'kitb')).toBe(true);
  });

  it('jana semula semua: ulasan yang guru sunting dikekalkan; jana semula satu murid menindih', async () => {
    setKilangPenulisUjian(vi.fn(async () => null));
    await mulaJana('kb', 'templat');
    const sunting = (await db.ulasan.where('muridId').equals('mb0').first())!;
    await db.ulasan.put({ ...sunting, teks: { ms: 'Suntingan guru.', en: 'Teacher edit.' }, disunting: true });
    const k = await mulaJana('kb', 'templat', { semua: true });
    expect(k).toMatchObject({ status: 'siap', jumlah: 4, selesai: 4, dilangkau: 1 });
    expect((await db.ulasan.where('muridId').equals('mb0').first())).toMatchObject({ disunting: true, teks: { ms: 'Suntingan guru.' } });
    expect(await db.ulasan.count()).toBe(3);
    await mulaJana('kb', 'templat', { hanya: 'mb0' });
    expect((await db.ulasan.where('muridId').equals('mb0').first())).toMatchObject({ disunting: false });
  });

  it('mod peranti: sediakan dahulu, satu panggilan setiap murid, rekod tanpa nama, satu gagal tidak menghentikan baris', async () => {
    const { p, rekod } = penulisPalsu({ gagalPada: 2 });
    setKilangPenulisUjian(async () => p);
    const ralat = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const amaran = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const k = await mulaJana('kb', 'peranti');
    // P5h: gagal satu draf ditangani (templat + bendera), jadi amaran konsol, bukan ralat (PRD §2.2 "tanpa ralat konsol").
    expect(ralat).not.toHaveBeenCalled();
    expect(amaran).toHaveBeenCalledOnce();
    expect(p.sediakan).toHaveBeenCalledOnce();
    expect(k).toMatchObject({ status: 'siap', selesai: 4, dilangkau: 1 });
    expect(rekod).toHaveLength(3);
    for (const n of nama) for (const r of rekod) expect(r).not.toContain(n.split(' ')[0]);
    const u = await db.ulasan.toArray();
    expect(u.filter((x) => x.sumber === 'ON_DEVICE')).toHaveLength(2);
    expect(u.find((x) => x.sumber === 'TEMPLAT')!.bendera.map((b) => b.kod)).toContain('peranti_gagal');
    expect(u.find((x) => x.sumber === 'ON_DEVICE')!.teks.en).not.toContain('[NAME]');
  });

  it('jeda selepas murid semasa, sambung melangkau murid yang sudah siap (tiada kerja hilang)', async () => {
    const { p, rekod } = penulisPalsu({ selepas: (n) => n === 1 && jedaJana('kb') });
    setKilangPenulisUjian(async () => p);
    expect(await mulaJana('kb', 'peranti')).toMatchObject({ status: 'dijeda', selesai: 1 });
    expect(await db.ulasan.count()).toBe(1);
    expect(await mulaJana('kb', 'peranti')).toMatchObject({ status: 'siap', selesai: 4 });
    expect(rekod).toHaveLength(3);
    expect(await db.ulasan.count()).toBe(3);
  });

  it('jana semula satu murid menggantikan ulasan lamanya (id sama, satu ulasan setiap murid)', async () => {
    setKilangPenulisUjian(async () => null);
    await mulaJana('kb', 'templat');
    const lama = await db.ulasan.where('muridId').equals('mb0').first();
    await mulaJana('kb', 'templat', { hanya: 'mb0' });
    const baru = await db.ulasan.where('muridId').equals('mb0').toArray();
    expect(baru).toHaveLength(1);
    expect(baru[0]!.id).toBe(lama!.id);
  });

  it('peranti tiada (konfigurasi belum dipasang) = gagal peranti tanpa menyimpan apa-apa; kelas tanpa kit = tiada_kit', async () => {
    setKilangPenulisUjian(async () => null);
    expect(await mulaJana('kb', 'peranti')).toMatchObject({ status: 'gagal', sebab: 'peranti' });
    expect(await db.ulasan.count()).toBe(0);
    expect(await mulaJana('tiada', 'templat')).toMatchObject({ status: 'gagal', sebab: 'tiada_kit' });
  });

  it('anggaran baki: config sebelum purata ada, purata sebenar selepas itu', () => {
    const asas = { status: 'berjalan' as const, mod: 'peranti' as const, jumlah: 10, selesai: 4, dilangkau: 0, semasa: null };
    expect(anggaranBaki({ ...asas, purata_ms: 0 })).toBeGreaterThan(0);
    expect(anggaranBaki({ ...asas, purata_ms: 2000 })).toBe(12);
    expect(anggaranBaki({ status: 'rehat' })).toBeNull();
  });
});

describe('status model peranti (PRD §4.7)', () => {
  const desktop = { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/157' };
  it('telefon = mod templat tanpa muat turun; tiada API = bukan_chrome', async () => {
    expect(telefon({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })).toBe(true);
    expect(telefon({ userAgent: 'x', userAgentData: { mobile: false } })).toBe(false);
    expect(await bacaStatusModel({ navigator: { userAgent: 'Android Mobile' } })).toEqual({ status: 'unavailable', sebab: 'telefon' });
    expect(await bacaStatusModel({ navigator: desktop })).toEqual({ status: 'unavailable', sebab: 'bukan_chrome' });
  });
  it.each([
    ['available', { status: 'available' }],
    ['downloadable', { status: 'downloadable' }],
    ['downloading', { status: 'downloading', pecahan: null }],
    ['unavailable', { status: 'unavailable', sebab: 'perkakasan' }],
  ])('availability() %s', async (a, jangka) => {
    const availability = vi.fn(async () => a);
    expect(await bacaStatusModel({ navigator: desktop, LanguageModel: { availability } })).toEqual(jangka);
    expect(availability).toHaveBeenCalledWith(expect.objectContaining({ expectedInputs: [{ type: 'text', languages: ['en'] }] }));
  });
});
