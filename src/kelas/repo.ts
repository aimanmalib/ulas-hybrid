import { z } from 'zod';
import { kelasConfig } from '../config';
import { ulasanConfig } from '../ulasan/config';
import { db } from './db';
import type { BarisImport } from './importJadual';
import { SkemaKelas, SkemaMurid, type Kelas, type Komponen, type Murid } from './skema';

const idBaharu = () => globalThis.crypto.randomUUID();

export async function ciptaKelas(): Promise<Kelas> {
  const kini = Date.now();
  const kelas: Kelas = { id: idBaharu(), ...kelasConfig.kelas_baharu, komponen: [], kitId: null, dicipta: kini, dikemaskini: kini };
  await db.kelas.add(kelas);
  return kelas;
}

export async function kemaskiniKelas(id: string, ubah: Partial<Omit<Kelas, 'id' | 'dicipta'>>): Promise<void> {
  await db.kelas.update(id, { ...ubah, dikemaskini: Date.now() });
}

export function muridBaharu(kelasId: string, komponen: Komponen[]): Murid {
  return {
    id: idBaharu(),
    kelasId,
    nama: '',
    markah: Object.fromEntries(komponen.map((k) => [k.kod, null])),
    kehadiran: null,
    nota: '',
  };
}

export async function simpanMurid(murid: Murid): Promise<void> {
  await db.transaction('rw', db.murid, db.kelas, async () => {
    await db.murid.put(SkemaMurid.parse(murid));
    await db.kelas.update(murid.kelasId, { dikemaskini: Date.now() });
  });
}

/**
 * D141: the teacher's own sentence for one pupil and one language (trimmed, capped at `ayat_guru_maks_aksara`; empty = removed).
 * Only `murid.ayat_guru` changes: the class date, the comment and the kit stay as they are, so nothing is regenerated.
 */
export async function simpanAyatGuru(muridId: string, b: 'ms' | 'en', teks: string): Promise<void> {
  await db.transaction('rw', db.murid, async () => {
    const m = await db.murid.get(muridId);
    const nilai = teks.trim().slice(0, ulasanConfig.ayat_guru_maks_aksara).trim();
    if (!m || (m.ayat_guru?.[b] ?? '') === nilai) return;
    const ayat = { ...m.ayat_guru, [b]: nilai };
    if (!nilai) delete ayat[b];
    const baru: Murid = { ...m, ayat_guru: ayat };
    if (Object.keys(ayat).length === 0) delete baru.ayat_guru;
    await db.murid.put(SkemaMurid.parse(baru));
  });
}

export async function buangMurid(id: string): Promise<void> {
  await db.murid.delete(id);
}

/** Masukkan hasil import. `ganti` = senarai dan komponen lama dibuang; `tambah` = komponen baharu digabung ikut nama. */
export async function masukkanImport(
  kelasId: string,
  hasil: { komponen: Komponen[]; murid: BarisImport[] },
  cara: 'ganti' | 'tambah',
): Promise<void> {
  await db.transaction('rw', db.kelas, db.murid, async () => {
    const kelas = await db.kelas.get(kelasId);
    if (!kelas) throw new Error(`kelas tiada: ${kelasId}`);
    let komponen = hasil.komponen;
    const petaKod = new Map(hasil.komponen.map((k) => [k.kod, k.kod]));
    if (cara === 'tambah') {
      komponen = [...kelas.komponen];
      for (const k of hasil.komponen) {
        const sedia = komponen.find((x) => x.nama.toLowerCase() === k.nama.toLowerCase());
        if (sedia) petaKod.set(k.kod, sedia.kod);
        else komponen.push(k);
      }
    } else {
      await db.murid.where('kelasId').equals(kelasId).delete();
    }
    await db.murid.bulkAdd(
      hasil.murid.map((b) => ({
        ...muridBaharu(kelasId, komponen),
        nama: b.nama,
        markah: Object.fromEntries(Object.entries(b.markah).map(([kod, v]) => [petaKod.get(kod) ?? kod, v])),
        kehadiran: b.kehadiran,
        nota: b.nota,
      })),
    );
    await db.kelas.update(kelasId, { komponen, dikemaskini: Date.now() });
  });
}

const SkemaFailContoh = z.object({
  sintetik: z.literal(true),
  kelas: SkemaKelas.omit({ kitId: true, dicipta: true, dikemaskini: true }),
  murid: z.array(SkemaMurid.extend({ nota_en: z.string().optional() })),
});

const failContoh = import.meta.glob<unknown>('../../data/contoh/*.json', { import: 'default' });

export function namaContoh(): string[] {
  return Object.keys(failContoh).map((l) => l.replace(/^.*\/|\.json$/g, ''));
}

/** Muat kelas contoh sintetik (PRD §4.6). Dimuat semula = kelas dan murid contoh diganti, bukan digandakan. */
export async function muatContoh(nama: string): Promise<Kelas> {
  const muat = Object.entries(failContoh).find(([l]) => l.endsWith(`/${nama}.json`))?.[1];
  if (!muat) throw new Error(`kelas contoh tiada: ${nama}`);
  const fail = SkemaFailContoh.parse(await muat());
  const kini = Date.now();
  const kelas: Kelas = { ...fail.kelas, kitId: null, dicipta: kini, dikemaskini: kini };
  // D33: `nota_en` hanya untuk ujian bahasa nota; aplikasi menyimpan `nota` sahaja.
  const murid: Murid[] = fail.murid.map(({ id, kelasId, nama, markah, kehadiran, nota }) => ({ id, kelasId, nama, markah, kehadiran, nota }));
  await db.transaction('rw', db.kelas, db.murid, async () => {
    await db.murid.where('kelasId').equals(kelas.id).delete();
    await db.kelas.put(kelas);
    await db.murid.bulkAdd(murid);
  });
  return kelas;
}
