import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/kelas/db';
import { importJadual } from '../src/kelas/importJadual';
import { ciptaKelas, masukkanImport, muatContoh, namaContoh, simpanMurid } from '../src/kelas/repo';
import { sahkanMurid } from '../src/kelas/sahkan';
import { kelasConfig } from '../src/config';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('pangkalan ulas', () => {
  it('lima jadual PRD §4.2', () => {
    expect(db.name).toBe('ulas');
    expect(db.tables.map((t) => t.name).sort()).toEqual(['kelas', 'kit', 'log_keluar', 'murid', 'ulasan']);
  });

  it('ciptaKelas memakai lalai config dan id unik', async () => {
    const a = await ciptaKelas();
    const b = await ciptaKelas();
    expect(a.id).not.toBe(b.id);
    expect(await db.kelas.get(a.id)).toMatchObject({ ...kelasConfig.kelas_baharu, komponen: [], kitId: null });
  });
});

describe('kelas contoh', () => {
  it('setiap fail dalam data/contoh dapat dimuat (bentuk sah, murid ikut kelas)', async () => {
    expect(namaContoh().length).toBeGreaterThanOrEqual(2);
    for (const nama of namaContoh()) {
      const kelas = await muatContoh(nama);
      const murid = await db.murid.where('kelasId').equals(kelas.id).toArray();
      expect(murid.length).toBeGreaterThan(0);
      expect(kelas.komponen.length).toBeGreaterThan(0);
      for (const m of murid) expect(Object.keys(m.markah).sort()).toEqual(kelas.komponen.map((k) => k.kod).sort());
    }
  });

  it('D33: nota_en tidak disimpan; muat semula tidak menggandakan', async () => {
    const nama = kelasConfig.contoh_ikut_bahasa.ms;
    const kelas = await muatContoh(nama);
    const pertama = await db.murid.where('kelasId').equals(kelas.id).count();
    await muatContoh(nama);
    expect(await db.murid.where('kelasId').equals(kelas.id).count()).toBe(pertama);
    const satu = await db.murid.where('kelasId').equals(kelas.id).first();
    expect(satu && 'nota_en' in satu).toBe(false);
  });

  it('kanari dalam nota kelas contoh dikesan sebagai amaran (bukan sekatan)', async () => {
    const kod: string[] = [];
    for (const nama of namaContoh()) {
      const kelas = await muatContoh(nama);
      const murid = await db.murid.where('kelasId').equals(kelas.id).toArray();
      kod.push(...murid.flatMap((m) => sahkanMurid(m, kelas, murid)).map((i) => i.kod));
    }
    expect(kod).toContain('nota_mykad');
    expect(kod).toContain('nota_telefon');
    expect(kod.every((k) => k.startsWith('nota_') || k === 'nama_ada_nombor')).toBe(true);
  });

  it('nama tiada = ralat jelas', async () => {
    await expect(muatContoh('tiada-ini')).rejects.toThrow(/tiada-ini/);
  });
});

describe('masukkanImport', () => {
  it('ganti membuang senarai lama dan menetapkan komponen', async () => {
    const kelas = await ciptaKelas();
    await masukkanImport(kelas.id, importJadual('Nama\tA\nX\t1\nY\t2', 45), 'ganti');
    await masukkanImport(kelas.id, importJadual('Nama\tB\nZ\t50', 45), 'ganti');
    const murid = await db.murid.where('kelasId').equals(kelas.id).toArray();
    expect(murid.map((m) => m.nama)).toEqual(['Z']);
    expect((await db.kelas.get(kelas.id))?.komponen.map((k) => k.kod)).toEqual(['B']);
  });

  it('tambah menggabungkan komponen sama nama (tidak peka huruf) dan memetakan kod', async () => {
    const kelas = await ciptaKelas();
    await masukkanImport(kelas.id, importJadual('Nama\tSains\nX\t10', 45), 'ganti');
    await masukkanImport(kelas.id, importJadual('Nama\tsains\tSejarah\nY\t20\t30', 45), 'tambah');
    const k = await db.kelas.get(kelas.id);
    expect(k?.komponen.map((x) => x.nama)).toEqual(['Sains', 'Sejarah']);
    const y = (await db.murid.where('kelasId').equals(kelas.id).toArray()).find((m) => m.nama === 'Y');
    expect(y?.markah).toEqual({ SAINS: 20, SEJARAH: 30 });
  });

  it('simpanMurid menolak bentuk tidak sah (zod)', async () => {
    const kelas = await ciptaKelas();
    // @ts-expect-error medan asing sengaja
    await expect(simpanMurid({ id: 'm', kelasId: kelas.id, nama: 'A', markah: {}, kehadiran: null, nota: '', mykad: '1' })).rejects.toThrow();
  });
});
