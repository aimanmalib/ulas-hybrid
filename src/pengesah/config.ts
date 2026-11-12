import { z } from 'zod';
import mentah from '../../config/pengesah.json';

const Senarai = z.array(z.string().min(1));

/** Peraturan pengesah deterministik (PRD §4.5, D34). Senarai perkataan diubah di sini tanpa menyentuh kod. */
export const SkemaPengesahConfig = z
  .object({
    /** Beza band Nano lawan band markah: <= nilai ini = amaran; lebih = ralat dan band markah dipakai. */
    band_toleransi: z.number().int().min(0),
    /** Panjang di luar julat kelas tolak/tambah pecahan ini = amaran. */
    panjang_toleransi: z.number().min(0).max(1),
    /** Bilangan band terendah yang tidak boleh menerima pujian kuat dalam draf. */
    band_rendah_bilangan: z.number().int().min(0),
    kata_ganti: Senarai,
    pujian_kuat: Senarai,
    /** Perkataan Melayu/Indonesia dalam draf EN = bahasa bercampur (D34 varian B cubaan pertama). */
    perkataan_bm: Senarai,
    /** Skrip Unicode yang dibenarkan untuk huruf dalam draf EN. */
    skrip_huruf: z.string().min(1),
    /**
     * Frasa EN yang menandakan satu kategori kehadiran (PRD §4.5: frasa kehadiran mesti sepadan julat config). Draf yang menyebut frasa
     * kategori LAIN daripada kategori murid (atau apa-apa frasa bila kehadiran tiada direkod) ditolak.
     */
    frasa_kehadiran: z.object({ baik: Senarai, sederhana: Senarai, rendah: Senarai }).strict(),
  })
  .strict();

export type PengesahConfig = z.infer<typeof SkemaPengesahConfig>;
export const pengesahConfig: PengesahConfig = SkemaPengesahConfig.parse(mentah);
