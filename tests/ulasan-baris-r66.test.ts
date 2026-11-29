// R66 (D132): a comment run must not write over a kit that replaced its own. (a) The class kit changes while a pupil is being written
// (the recorded run or a new kit replaced it): the run stops as paused and saves nothing for that pupil, so the pupil keeps the newer
// comment. (b) A pause asked for during the model download (what the recorded run asks for) stops the run before the first pupil.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../src/kelas/db';
import type { Kelas, Murid, Ulasan } from '../src/kelas/skema';
import { binaKit } from '../src/kit/templat';
import { jedaJana, mulaJana, setKilangPenulisUjian } from '../src/ulasan/baris';
import type { PenulisPeranti } from '../src/ulasan/peranti';

const komponen = [
  { kod: 'BACA', nama: 'Membaca', min: 0, maks: 100 },
  { kod: 'TULIS', nama: 'Menulis', min: 0, maks: 100 },
];
const kelas: Kelas = {
  id: 'kr', nama: '5 Rakaman', subjek: 'Bahasa Melayu', tahap: 'Tahun 5', penggal: 'Penggal 2', topik: 'Puisi', nada: 'mesra',
  bahasa: 'both', panjang: 'pendek', komponen, kitId: 'kit-lama', dicipta: 1, dikemaskini: 1,
};
const kitLama = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kit-lama');
const murid: Murid[] = ['Aisyah binti Rahman', 'Tan Wei Ming', 'Kavitha a/p Raju'].map((n, i) => ({
  id: `mr${i}`, kelasId: 'kr', nama: n, markah: { BACA: 50 + i * 10, TULIS: 60 }, kehadiran: { peratus: 95 }, nota: '',
}));

function jawapan(r: string): string {
  const pilih = /band: (\w+)\. kekuatan: ([\w, ]+)\. langkah: (\w+)\. kehadiran: (\w+)\./.exec(r)!;
  return JSON.stringify({ band: pilih[1], kekuatan: pilih[2]!.split(', '), langkah: pilih[3], kehadiran: pilih[4],
    draf_en: '[NAME] reads with care and joins every class discussion. Next, [NAME] can plan each paragraph before writing it.' });
}

beforeEach(async () => {
  await Promise.all([db.kelas.clear(), db.murid.clear(), db.kit.clear(), db.ulasan.clear()]);
  await db.kelas.put(kelas);
  await db.kit.put(kitLama);
  await db.murid.bulkPut(murid);
});

describe('R66: a comment run stops when its kit is replaced', () => {
  it('(a) kit replaced while pupil 2 is written: paused, pupil 2 keeps the newer comment', async () => {
    const baharu = { id: 'u-rakaman', muridId: 'mr1', kelasId: 'kr', kitId: 'kit-rakaman' } as unknown as Ulasan;
    let n = 0;
    const p: PenulisPeranti = {
      sediakan: vi.fn(async (k: (x: number) => void) => k(1)),
      tulis: vi.fn(async (r: string) => {
        n++;
        if (n === 2) {
          // The recorded run installs its kit and the recorded comment of this pupil while the model is still answering.
          await db.kelas.update('kr', { kitId: 'kit-rakaman' });
          await db.ulasan.put(baharu);
        }
        return jawapan(r);
      }),
    };
    setKilangPenulisUjian(vi.fn(async () => p));
    const k = await mulaJana('kr', 'peranti');
    expect(k.status).toBe('dijeda');
    expect(p.tulis).toHaveBeenCalledTimes(2);
    const semua = await db.ulasan.toArray();
    expect(semua.filter((u) => u.kitId === 'kit-lama').map((u) => u.muridId)).toEqual(['mr0']);
    expect(semua.find((u) => u.muridId === 'mr1')?.id, 'the recorded comment of pupil 2 is kept').toBe('u-rakaman');
  });

  it('(b) pause during the model download: no pupil is written', async () => {
    let siap!: () => void;
    const muatTurun = new Promise<void>((r) => (siap = r));
    const p: PenulisPeranti = {
      sediakan: vi.fn(async (k: (x: number) => void) => {
        k(0.5);
        await muatTurun;
      }),
      tulis: vi.fn(async (r: string) => jawapan(r)),
    };
    setKilangPenulisUjian(vi.fn(async () => p));
    const larian = mulaJana('kr', 'peranti');
    await vi.waitFor(() => expect(p.sediakan).toHaveBeenCalled());
    jedaJana('kr');
    siap();
    expect((await larian).status).toBe('dijeda');
    expect(p.tulis).not.toHaveBeenCalled();
    expect(await db.ulasan.count()).toBe(0);
  });
});
