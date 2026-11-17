import { z } from 'zod';
import { keluarConfig } from '../config';
import type { Kelas, Murid } from '../kelas/skema';

/**
 * `KitRequest` (PRD §4.3, D5): SATU-SATUNYA bentuk data yang boleh ke awan. Setiap objek `.strict()`, jadi medan tambahan
 * (nama, nota, markah seorang murid) ditolak sebelum diserikan. Markah hanya sebagai histogram agregat setiap komponen.
 */
const Teks = z.string().max(400);

export const SkemaKomponenKeluar = z
  .object({ kod: z.string().min(1).max(40), nama: Teks.min(1), min: z.number().finite(), maks: z.number().finite() })
  .strict();

export const SkemaTaburan = z
  .object({
    kod: z.string().min(1).max(40),
    /** Kiraan murid dalam setiap band sama lebar antara min dan maks komponen. */
    kiraan: z.array(z.number().int().nonnegative()).length(keluarConfig.bilangan_band_histogram),
  })
  .strict();

export const SkemaKitRequest = z
  .object({
    subjek: Teks,
    tahap: Teks,
    penggal: Teks,
    topik: Teks,
    nada: Teks,
    bahasa: z.enum(['ms', 'en', 'both']),
    panjang: z.enum(['pendek', 'sederhana', 'panjang']),
    komponen: z.array(SkemaKomponenKeluar).max(20),
    taburan: z.array(SkemaTaburan).max(20),
    bilangan_murid: z.number().int().nonnegative(),
  })
  .strict();

export type KitRequest = z.infer<typeof SkemaKitRequest>;

/**
 * J10 (D63): permintaan "tulis semula frasa" = SATU frasa bank kit (teks tanpa data murid; pemegang `{nama}` kekal pemegang) + gaya +
 * bahasa. `tugas` literal membezakannya daripada `KitRequest`; kedua-duanya `.strict()`, jadi tiada payload lulus sebagai kedua-duanya.
 * Ia melalui semakan nama kelas, MyKad, telefon dan e-mel yang sama (guru boleh menyunting frasa bank).
 */
export const SkemaUbahFrasaRequest = z
  .object({
    tugas: z.literal('ubah_frasa'),
    frasa: Teks.min(1),
    gaya: z.string().regex(/^[a-z_]{1,20}$/),
    bahasa: z.enum(['ms', 'en']),
  })
  .strict();

export type UbahFrasaRequest = z.infer<typeof SkemaUbahFrasaRequest>;

/** Semua bentuk yang `hantarAwan` terima (D5): kit kelas atau satu frasa. Tiada bentuk lain sampai ke awan. */
export const SkemaPermintaanAwan = z.union([SkemaKitRequest, SkemaUbahFrasaRequest]);
export type PermintaanAwan = z.infer<typeof SkemaPermintaanAwan>;

/** Medan yang dibenarkan keluar, ikut urutan skema (dipapar sebagai senarai benar di /keluar). */
export const MEDAN_DIBENARKAN = Object.keys(SkemaKitRequest.shape) as (keyof KitRequest)[];
export const MEDAN_DIBENARKAN_UBAH_FRASA = Object.keys(SkemaUbahFrasaRequest.shape) as (keyof UbahFrasaRequest)[];

/** Kunci rekod murid dan ulasan (PRD §4.2). Kiraan kunci ini di aras atas payload = "medan murid" (mesti 0). */
const MEDAN_MURID = new Set(['id', 'kelasId', 'muridId', 'nama', 'markah', 'kehadiran', 'nota', 'murid', 'ulasan', 'teks', 'pilihan']);

export function kiraMedanMurid(payload: unknown): number {
  if (!payload || typeof payload !== 'object') return 0;
  return Object.keys(payload).filter((k) => MEDAN_MURID.has(k)).length;
}

/** Band sama lebar; nilai maks masuk band terakhir. Markah kosong atau di luar julat tidak dikira. */
export function histogram(nilai: (number | null | undefined)[], min: number, maks: number, n = keluarConfig.bilangan_band_histogram): number[] {
  const kiraan = Array<number>(n).fill(0);
  if (!(maks > min)) return kiraan;
  for (const v of nilai) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > maks) continue;
    kiraan[Math.min(n - 1, Math.floor(((v - min) / (maks - min)) * n))]! += 1;
  }
  return kiraan;
}

/** Bina payload dari konteks kelas + agregat markah. Rekod murid dibaca di sini, tidak pernah disalin ke payload. */
export function binaKitRequest(kelas: Pick<Kelas, 'subjek' | 'tahap' | 'penggal' | 'topik' | 'nada' | 'bahasa' | 'panjang' | 'komponen'>, murid: Pick<Murid, 'markah'>[]): KitRequest {
  return {
    subjek: kelas.subjek.trim(),
    tahap: kelas.tahap.trim(),
    penggal: kelas.penggal.trim(),
    topik: kelas.topik.trim(),
    nada: kelas.nada,
    bahasa: kelas.bahasa,
    panjang: kelas.panjang,
    komponen: kelas.komponen.map(({ kod, nama, min, maks }) => ({ kod, nama: nama.trim(), min, maks })),
    taburan: kelas.komponen.map((k) => ({ kod: k.kod, kiraan: histogram(murid.map((m) => m.markah[k.kod]), k.min, k.maks) })),
    bilangan_murid: murid.length,
  };
}
