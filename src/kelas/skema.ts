import { z } from 'zod';

/** Model data PRD §4.2. `kelas` dan `murid` disahkan zod (data masuk dari import dan fail contoh). */
export const SkemaKomponen = z
  .object({ kod: z.string().min(1), nama: z.string().min(1), min: z.number(), maks: z.number() })
  .strict()
  .refine((k) => k.min < k.maks, 'min mesti < maks');
export type Komponen = z.infer<typeof SkemaKomponen>;

export const SkemaKehadiran = z.union([
  z.object({ hadir: z.number().int().nonnegative(), jumlah: z.number().int().positive() }).strict(),
  z.object({ peratus: z.number().min(0).max(100) }).strict(),
]);
export type Kehadiran = z.infer<typeof SkemaKehadiran>;

export const SkemaKelas = z
  .object({
    id: z.string().min(1),
    nama: z.string(),
    subjek: z.string(),
    tahap: z.string(),
    penggal: z.string(),
    topik: z.string(),
    nada: z.string().min(1),
    bahasa: z.enum(['ms', 'en', 'both']),
    panjang: z.enum(['pendek', 'sederhana', 'panjang']),
    komponen: z.array(SkemaKomponen),
    kitId: z.string().nullable(),
    dicipta: z.number(),
    dikemaskini: z.number(),
    /** D141: optional closing line (`config/penutup.json` `pilihan`); absent or unknown = none. Never in a cloud request. */
    penutup: z.string().max(40).optional(),
  })
  .strict();
export type Kelas = z.infer<typeof SkemaKelas>;

/** Markah kosong = `null` (baris disimpan, pengesah menandakannya). */
export const SkemaMurid = z
  .object({
    id: z.string().min(1),
    kelasId: z.string().min(1),
    nama: z.string(),
    markah: z.record(z.string(), z.number().nullable()),
    kehadiran: SkemaKehadiran.nullable(),
    nota: z.string(),
    /**
     * D141: the teacher's own sentence for this pupil, per comment language, added after the comment. Kept in this browser only:
     * no prompt, no request and no regenerate reads or writes it (regenerate writes `ulasan`, never `murid`).
     */
    ayat_guru: z.object({ ms: z.string(), en: z.string() }).partial().strict().optional(),
  })
  .strict();
export type Murid = z.infer<typeof SkemaMurid>;

export type Sumber = 'IN_CLOUD' | 'ON_DEVICE' | 'TEMPLAT';
type Dwi<T> = { ms: T; en: T };

/** `kit`, `ulasan`, `log_keluar`: bentuk PRD §4.2; skema zod penuh ditambah oleh P3a (kit) dan P4a (ulasan). */
export interface Kit {
  id: string;
  kelasId: string;
  sumber: Sumber;
  model: string;
  dicipta: number;
  band: { kod: string; label_ms: string; label_en: string; julat: [number, number] }[];
  frasa: Record<
    string,
    {
      pembuka: Dwi<string[]>;
      kekuatan: Record<string, Dwi<string[]>>;
      langkah: Record<string, Dwi<string[]>>;
      kehadiran: { baik: Dwi<string>; sederhana: Dwi<string>; rendah: Dwi<string> };
    }
  >;
  /** J11 (D64): ayat setiap kod pemerhatian. Tiada (kit lama dalam IndexedDB) = ayat templat `kitLalai.pemerhatian`. */
  pemerhatian?: Record<string, Dwi<string>>;
  larangan: string[];
  gaya: { orang: 'ketiga'; nama: 'pertama' | 'penuh' };
  /**
   * J3: kit dimain semula dari rakaman (`data/rakaman/`), bukan ditulis sekarang. `prompt_sama` = prompt semasa sama dengan prompt rakaman.
   * D68: `pemerhatian_templat` = kit awan yang dirakam tiada ayat pemerhatian (dirakam sebelum J11), jadi ayat itu dari `kitLalai`.
   * R62: `templat_band` = band yang pembuka, kekuatan dan langkahnya dari kit terbina kerana prompt rakaman lain (`config/kit.json` `templat_band_rakaman`).
   */
  rakaman?: { tarikh: string; prompt_sama: boolean; pemerhatian_templat?: true; templat_band?: string[] };
  /** J20: model phrases replaced by template phrases because they matched `frasa_dilarang` (absent = none). */
  diganti?: number;
  /** J40: bands whose next steps came from the built-in kit by design (`config/kit.json` `langkah_templat_band`); absent = none or a template kit. */
  langkahTerbina?: string[];
  /** D137: where the cloud model list came from (Firebase Remote Config or `config/ai.json`); absent = kit written without that step. */
  modelDari?: 'remote_config' | 'lalai';
  /** D137: extra blocked phrases from Remote Config applied to this kit (add-only; `frasa_dilarang` always applies); absent = none. */
  frasaTambahan?: string[];
}

export type KategoriKehadiran = 'baik' | 'sederhana' | 'rendah';

/** Pilihan ulasan (PRD §4.5): `kehadiran` null = kehadiran tidak direkod, ayat kehadiran ditinggalkan (D40). */
export interface Pilihan {
  band: string;
  kekuatan: string[];
  langkah: string;
  kehadiran: KategoriKehadiran | null;
  /** J11 (D64): kod pemerhatian yang Gemini Nano baca dari nota guru di peranti (tiada = tiada ayat pemerhatian). */
  pemerhatian?: string[];
}

/** Bendera pengesah: `tahap` ditambah pada bentuk PRD §4.2 supaya amaran (kuning) dan ralat dibezakan (D40). */
export interface Bendera {
  kod: string;
  /** J19: `maklumat` = information only (e.g. a note reading was not used); not a warning. */
  tahap: 'maklumat' | 'amaran' | 'ralat';
  mesej_ms: string;
  mesej_en: string;
}

export interface Ulasan {
  id: string;
  kelasId: string;
  muridId: string;
  kitId: string;
  sumber: Exclude<Sumber, 'IN_CLOUD'>;
  pilihan: Pilihan;
  teks: { ms: string; en: string };
  bendera: Bendera[];
  disunting: boolean;
  masa_ms: number;
  /** J3: draf Nano dari rakaman yang lulus pengesah SEMASA (tarikh rakaman, versi Chrome dan model terbina yang menulisnya; D59). */
  rakaman?: { tarikh: string; versi_chrome: string; model: string };
}

export interface LogKeluar {
  id: string;
  masa: number;
  url: string;
  saiz: number;
  payload: string;
  model: string;
  status: string;
  medan_murid: 0;
}
