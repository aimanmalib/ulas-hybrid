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
    /** J19: absolute claims no mark can show ("native speaker", "perfect"); a draft with one is rejected in every band. */
    dakwaan_mutlak: Senarai.min(1),
    /** Perkataan Melayu/Indonesia dalam draf EN = bahasa bercampur (D34 varian B cubaan pertama). */
    perkataan_bm: Senarai,
    /** Skrip Unicode yang dibenarkan untuk huruf dalam draf EN. */
    skrip_huruf: z.string().min(1),
    /**
     * Frasa EN yang menandakan satu kategori kehadiran (PRD §4.5: frasa kehadiran mesti sepadan julat config). Draf yang menyebut frasa
     * kategori LAIN daripada kategori murid (atau apa-apa frasa bila kehadiran tiada direkod) ditolak.
     */
    frasa_kehadiran: z.object({ baik: Senarai, sederhana: Senarai, rendah: Senarai }).strict(),
    /** J19: English words that mean a text already talks about attendance (then no attendance sentence is added to a draft). */
    kata_kehadiran: Senarai.min(1),
    /** J5b: purata markah di bawah nilai ini = tiada pujian langsung (pujian_kuat + pujian_umum) dalam draf; band yang bermula di bawahnya tidak menerima frasa awan berpujian. */
    pujian_purata_maks: z.number().min(0).max(100),
    pujian_umum: Senarai,
    /** J5b: dakwaan kemajuan dari masa ke masa (EN + BM). Tiada data penggal lepas, jadi ditolak kecuali nota guru sendiri menyebutnya. */
    frasa_kemajuan: Senarai,
    /** J5a: nota guru yang mengandungi salah satu perkataan ini (atau `perkataan_bm`) dianggap bukan English; perkataannya tidak boleh muncul dalam draf EN. */
    nota_penanda_bm: Senarai,
    /** J5a: perkataan nota yang lebih pendek daripada ini tidak disemak (elak padanan kebetulan). */
    nota_min_aksara: z.number().int().min(1),
    /** J5d: frasa pembuka = bilangan perkataan pertama ini (nama diganti pemegang). */
    pembuka_perkataan: z.number().int().min(1),
    /** J5d: paling banyak murid berturut (ikut nama) dengan frasa pembuka sama; draf yang menjadi murid seterusnya dalam larian ditolak. */
    pembuka_berturut_maks: z.number().int().min(1),
  })
  .strict();

export type PengesahConfig = z.infer<typeof SkemaPengesahConfig>;
export const pengesahConfig: PengesahConfig = SkemaPengesahConfig.parse(mentah);
