import { z } from 'zod';
import mentah from '../config/app.json';
import mentahKelas from '../config/kelas.json';
import mentahCorak from '../config/corak.json';

const Julat = z
  .object({ min_perkataan: z.number().int().positive(), maks_perkataan: z.number().int().positive() })
  .strict()
  .refine((j) => j.min_perkataan < j.maks_perkataan, 'min_perkataan mesti < maks_perkataan');

export const SkemaAppConfig = z
  .object({
    nama_produk: z.string().min(1),
    bahasa_lalai: z.enum(['ms', 'en']),
    bahasa: z.array(z.enum(['ms', 'en'])).min(1),
    tema: z.array(z.enum(['auto', 'terang', 'gelap'])).min(1),
    had_murid_kelas: z.number().int().positive(),
    had_kadar_kit_saat: z.number().int().positive(),
    panjang_ulasan: z.object({ pendek: Julat, sederhana: Julat, panjang: Julat }).strict(),
    kunci_storan: z.object({ bahasa: z.string().min(1), tema: z.string().min(1) }).strict(),
  })
  .strict();

export type AppConfig = z.infer<typeof SkemaAppConfig>;
export type Bahasa = AppConfig['bahasa'][number];
export type Tema = AppConfig['tema'][number];

export const appConfig: AppConfig = SkemaAppConfig.parse(mentah);

const Teks = z.string().min(1);
const JulatMarkah = z
  .object({ min: z.number().int(), maks: z.number().int() })
  .strict()
  .refine((j) => j.min < j.maks, 'min mesti < maks');

export const SkemaKelasConfig = z
  .object({
    subjek: z.array(Teks).min(1),
    tahap: z.array(Teks).min(1),
    penggal: z.array(Teks).min(1),
    nada: z.array(Teks).length(3),
    bahasa_ulasan: z.array(z.enum(['ms', 'en', 'both'])).min(1),
    topik_maks_aksara: z.number().int().positive(),
    nota_maks_aksara: z.number().int().positive(),
    nama_maks_aksara: z.number().int().positive(),
    kelas_baharu: z
      .object({
        nama: z.string(),
        subjek: z.string(),
        tahap: z.string(),
        penggal: z.string(),
        topik: z.string(),
        nada: Teks,
        bahasa: z.enum(['ms', 'en', 'both']),
        panjang: z.enum(['pendek', 'sederhana', 'panjang']),
      })
      .strict(),
    contoh_ikut_bahasa: z.object({ ms: Teks, en: Teks }).strict(),
    /** Julat dicuba ikut urutan semasa mengesan lajur markah tampal: semua nilai muat = julat itu. */
    julat_markah: z.array(JulatMarkah).min(1),
    tajuk_lajur: z.object({ nama: z.array(Teks), kehadiran: z.array(Teks), nota: z.array(Teks) }).strict(),
    kod_komponen_maks: z.number().int().positive(),
  })
  .strict()
  .refine((k) => k.nada.includes(k.kelas_baharu.nada), 'kelas_baharu.nada mesti dalam nada');

export const SkemaCorakConfig = z
  .object({ mykad: Teks, telefon_my: Teks, emel: Teks, penyambung_nama: z.array(Teks).min(1) })
  .strict();

export type KelasConfig = z.infer<typeof SkemaKelasConfig>;
export const kelasConfig: KelasConfig = SkemaKelasConfig.parse(mentahKelas);
export const corakConfig = SkemaCorakConfig.parse(mentahCorak);
