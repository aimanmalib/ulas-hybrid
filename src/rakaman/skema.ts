import { z } from 'zod';

const Tarikh = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'tarikh YYYY-MM-DD');

/**
 * Format `data/rakaman/<kelas>.json` (J3, PRAHANTAR M4). Rakaman menyimpan OUTPUT MENTAH Firebase AI Logic (teks JSON kit awan dan teks JSON
 * setiap draf Nano), tidak pernah keputusan pengesah: main semula menghurai dan menyemak semula semuanya dengan kod SEMASA.
 * `bendera_chrome` = bendera `chrome://flags` yang hidup ketika merakam (cth Gemma 4 for Built-in AI). Data sintetik sahaja (D12).
 */
export const SkemaRakaman = z
  .object({
    versi: z.literal(1),
    sintetik: z.literal(true),
    kelas: z.string().min(1),
    /** Cincangan prompt ketika merakam (`versiPrompt`); berbeza = skrin menyatakan rakaman memakai prompt lebih awal. */
    versi_prompt: z.object({ kit: z.string().min(1), ulasan: z.string().min(1) }).strict(),
    kit: z.object({ tarikh: Tarikh, model: z.string().min(1), teks: z.string().min(1) }).strict(),
    nano: z
      .object({
        tarikh: Tarikh,
        versi_chrome: z.string().min(1),
        model: z.string().min(1),
        bendera_chrome: z.array(z.string()),
        draf: z.array(z.object({ muridId: z.string().min(1), teks: z.string(), masa_ms: z.number().nonnegative() }).strict()),
      })
      .strict(),
    /**
     * J11 (D64): jawapan MENTAH pengelas nota (Gemini Nano, `binaPengelas`) setiap murid bernota. `versi_prompt` = cincangan prompt
     * sistem pengelas ketika merakam. Pilihan: rakaman sebelum J11 tiada medan ini (tiada pemerhatian dimain semula).
     */
    pemerhatian: z
      .object({
        tarikh: Tarikh,
        versi_chrome: z.string().min(1),
        model: z.string().min(1),
        bendera_chrome: z.array(z.string()),
        versi_prompt: z.string().min(1),
        hasil: z.array(z.object({ muridId: z.string().min(1), teks: z.string(), masa_ms: z.number().nonnegative() }).strict()),
      })
      .strict()
      .optional(),
  })
  .strict();
export type Rakaman = z.infer<typeof SkemaRakaman>;
