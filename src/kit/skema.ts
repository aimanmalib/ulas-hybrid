import { z } from 'zod';
import { pemerhatianConfig } from '../ulasan/configPemerhatian';
import { aiConfig } from './config';

/**
 * `SkemaKit` (PRD §4.4): bentuk JSON yang awan (atau Nano melalui sandaran SDK) tulis. Senarai, bukan rekod berkunci, kerana
 * skema output model lebih stabil dengan tatasusunan. `keKit` menukarnya ke bentuk simpanan PRD §4.2.
 */
const Frasa = z.string().min(1).max(aiConfig.teks_maks_aksara);
const Senarai = z.array(Frasa).max(aiConfig.variasi.maks * 2);
const Dwi = z.object({ ms: Senarai, en: Senarai }).strict();
const DwiSatu = z.object({ ms: Frasa, en: Frasa }).strict();
const Sel = z.object({ komponen: z.string().min(1), ms: Senarai, en: Senarai }).strict();
/** J11 (D64): satu ayat BM + EN setiap kod pemerhatian (tiada data murid: kod dan huraian datang dari config). */
const Pemerhatian = z.array(z.object({ kod: z.string().min(1), ms: Frasa, en: Frasa }).strict()).max(pemerhatianConfig.kod.length * 2);

export const SkemaKit = z
  .object({
    frasa: z
      .array(
        z
          .object({
            band: z.string().min(1),
            pembuka: Dwi,
            kekuatan: z.array(Sel),
            langkah: z.array(Sel),
            kehadiran: z.object({ baik: DwiSatu, sederhana: DwiSatu, rendah: DwiSatu }).strict(),
          })
          .strict(),
      )
      .min(1),
    /** Pilihan semasa menghurai: kit yang dirakam sebelum J11 tiada medan ini (ayat templat dipakai). Wajib dalam skema yang dihantar. */
    pemerhatian: Pemerhatian.optional(),
    larangan: z.array(z.string().min(1).max(60)).max(aiConfig.larangan_maks),
  })
  .strict();

export type KitAwan = z.infer<typeof SkemaKit>;

/** JSON Schema untuk `responseJsonSchema` (awan) dan `responseConstraint` (peranti). */
export function skemaJson(): Record<string, unknown> {
  const skema = z.toJSONSchema(SkemaKit.extend({ pemerhatian: Pemerhatian }), { target: 'draft-7' }) as Record<string, unknown>;
  delete skema.$schema;
  return skema;
}

/** Jawapan model = teks JSON; kadang-kadang dibalut pagar kod Markdown. */
export function huraiKit(teks: string): KitAwan | null {
  const bersih = teks.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const sah = SkemaKit.safeParse(JSON.parse(bersih));
    return sah.success ? sah.data : null;
  } catch {
    return null;
  }
}
