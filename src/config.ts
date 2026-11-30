import { z } from 'zod';
import mentah from '../config/app.json';
import mentahKelas from '../config/kelas.json';
import mentahCorak from '../config/corak.json';
import mentahKeluar from '../config/keluar.json';
import mentahLaman from '../config/laman.json';

const Julat = z
  .object({ min_perkataan: z.number().int().positive(), maks_perkataan: z.number().int().positive() })
  .strict()
  .refine((j) => j.min_perkataan < j.maks_perkataan, 'min_perkataan mesti < maks_perkataan');

export const SkemaAppConfig = z
  .object({
    nama_produk: z.string().min(1),
    bahasa_lalai: z.enum(['ms', 'en']),
    bahasa: z.array(z.enum(['ms', 'en'])).min(1),
    /** Awalan `navigator.languages` → bahasa UI (J4). Tiada padanan = `bahasa_lalai`. */
    bahasa_pelayar: z.partialRecord(z.enum(['ms', 'en']), z.array(z.string().regex(/^[a-z]{2,3}$/)).min(1)),
    tema: z.array(z.enum(['auto', 'terang', 'gelap'])).min(1),
    had_murid_kelas: z.number().int().positive(),
    had_kadar_kit_saat: z.number().int().positive(),
    panjang_ulasan: z.object({ pendek: Julat, sederhana: Julat, panjang: Julat }).strict(),
    kunci_storan: z.object({ bahasa: z.string().min(1), tema: z.string().min(1), kit_terakhir: z.string().min(1) }).strict(),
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
  .object({
    mykad: Teks,
    telefon_my: Teks,
    emel: Teks,
    penyambung_nama: z.array(Teks).min(1),
    /** Bentuk nama lebih pendek daripada ini tidak dipadankan (elak "Ng" menyekat setiap "ng"). */
    nama_min_aksara: z.number().int().min(2),
  })
  .strict();

export type KelasConfig = z.infer<typeof SkemaKelasConfig>;
export const kelasConfig: KelasConfig = SkemaKelasConfig.parse(mentahKelas);
export const corakConfig = SkemaCorakConfig.parse(mentahCorak);

/** Gerbang keluar (PRD §4.3): histogram agregat, had saiz permintaan, hos awan untuk log. */
export const SkemaKeluarConfig = z
  .object({
    bilangan_band_histogram: z.number().int().min(2),
    had_bait_permintaan: z.number().int().positive(),
    url_awan: Teks,
    model_tiada: Teks,
    /**
     * D137: Firebase Installations + Remote Config hosts (Remote Config at "Write kit"). The fetch guard lets these through and logs
     * each request (status `config`, no class data); values of body keys matching `corak_sorok` are replaced by `ganti_sorok` in the log.
     */
    config_firebase: z.object({ hos: z.array(Teks).min(1), corak_sorok: Teks, ganti_sorok: Teks }).strict(),
    /** Pengawal `fetch` J6 (D55): corak laluan panggilan model (tanpa kira huruf) dan rekod kanari butang "Uji pengawal". */
    pengawal: z
      .object({ corak_url: Teks, ujian_url: z.string().url(), ujian_rekod: Teks })
      .strict(),
  })
  .strict();
export const keluarConfig = SkemaKeluarConfig.parse(mentahKeluar);


const UrlAtauKosong = z.union([z.literal(''), z.string().url().startsWith('https://')]);

/** Laman utama (J24): tangkapan produk (nisbah w:h CSS px), pautan pilihan. Medan meta (J23) dibaca oleh scripts/meta-laman.ts. */
const TinggiIkutBahasa = z.object({ en: z.number().int().positive(), ms: z.number().int().positive() });
export const SkemaLamanConfig = z.object({
  url_laman: z.string().url().startsWith('https://'),
  /** URL YouTube video demo; kosong = tiada pautan video (P13 pemilik). */
  video_youtube: UrlAtauKosong,
  /** URL docs/MEASUREMENTS.md dalam repo awam; kosong = nama fail sebagai teks (P12r mengisi). */
  pautan_ukuran: UrlAtauKosong,
  aset: z.object({
    /** R65: h boleh satu nilai setiap bahasa (ulasan BM lebih panjang dalam tangkapan telefon). */
    potong: z.record(z.string(), z.object({ w: z.number().int().positive(), h: z.union([z.number().int().positive(), TinggiIkutBahasa]) })),
    /** R65: media query di bawahnya tangkapan `<nama>-telefon` (bila ada dalam `potong`) menggantikan tangkapan desktop. */
    media_telefon: z.string().min(1),
  }),
});
export const lamanConfig = SkemaLamanConfig.parse(mentahLaman);
