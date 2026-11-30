import { z } from 'zod';
import mentah from '../../config/ulasan.json';

const Susunan = z
  .object({
    pembuka: z.number().int().min(1),
    kekuatan: z.number().int().min(0),
    langkah: z.number().int().min(1),
    kehadiran: z.boolean(),
    /** J11 (D64): bilangan maks ayat pemerhatian (dari nota guru) setiap ulasan. */
    pemerhatian: z.number().int().min(0),
  })
  .strict();

/** Ulasan setiap murid (PRD §4.5, D34): nilai yang berubah di sini, bukan dalam kod. */
export const SkemaUlasanConfig = z
  .object({
    /** D34: BM Nano bercampur Indonesia; lalai `false` = BM sentiasa dari frasa kit. */
    nano_tulis_ms: z.boolean(),
    bahasa_peranti: z.array(z.enum(['en', 'ja', 'es', 'de', 'fr'])).min(1),
    /** Nano tidak pernah melihat nama murid; draf memakai pemegang ini dan pemasang menyuntik nama di peranti. */
    pemegang_nama_draf: z.string().min(1),
    /** J33: sentence openers Nano writes instead of the placeholder ("The student"); replaced by the placeholder before validation. */
    pembuka_ganti_nama: z.array(z.string().min(1)),
    kehadiran_peratus_min: z
      .object({ baik: z.number().min(0).max(100), sederhana: z.number().min(0).max(100) })
      .strict()
      .refine((k) => k.sederhana <= k.baik, 'sederhana mesti <= baik'),
    kekuatan_maks: z.number().int().min(1),
    /** Bilangan ayat setiap jenis mengikut panjang ulasan kelas. */
    susunan: z.object({ pendek: Susunan, sederhana: Susunan, panjang: Susunan }).strict(),
    /** Had kasar `maxLength` draf dalam skema = maks perkataan × nilai ini. */
    aksara_setiap_perkataan_draf: z.number().int().positive(),
    /** Anggaran awal masa setiap murid sebelum purata sebenar ada (D34: median CPU 19.4 s). */
    anggaran_saat_peranti: z.number().positive(),
    anggaran_saat_templat: z.number().positive(),
    had_masa_peranti_s: z.number().int().positive(),
    /** Teks butang "Sediakan model, kira-kira N minit" (PRD §4.7; D34 diukur 80 s di hos, rangkaian rumah lebih perlahan). */
    anggaran_minit_muat_turun: z.number().int().positive(),
    /** J8: bendera Chrome untuk Gemini Nano 4 (nama boleh berubah ikut versi Chrome; teks arahan dalam fail bahasa). */
    bendera_chrome: z.object({ url: z.string().startsWith('chrome://'), nama: z.string().min(1) }).strict(),
    /** D141: "similar comments" notice (`src/ulasan/serupa.ts`): word n-gram Jaccard, threshold 0 to 1, minimum words compared. */
    serupa: z
      .object({ _nota: z.string(), ngram: z.number().int().min(1).max(4), ambang: z.number().gt(0).max(1), min_perkataan: z.number().int().min(1) })
      .strict(),
    /** D141: cap on the teacher's own sentence per pupil and language (`src/ulasan/akhir.ts`). */
    ayat_guru_maks_aksara: z.number().int().positive(),
    /** D141: prompt rules from teacher feedback (plain words; lowest bands must hear "work harder"). `{NAMA}` = draft name placeholder. */
    arahan_ibu_bapa: z
      .object({
        _nota: z.string(),
        /** Empty = line left out of the Nano system prompt (the prompt the 25 Nov recordings used). */
        peranti_bahasa_mudah: z.string(),
        peranti_band_rendah: z.string().includes('{NAMA}'),
        kit_bahasa_mudah: z.string().min(1),
        kit_band_rendah: z.string().includes('{BAND}'),
      })
      .strict(),
  })
  .strict();

export type UlasanConfig = z.infer<typeof SkemaUlasanConfig>;
export const ulasanConfig: UlasanConfig = SkemaUlasanConfig.parse(mentah);
