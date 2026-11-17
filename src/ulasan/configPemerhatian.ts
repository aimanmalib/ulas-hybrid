import { z } from 'zod';
import mentah from '../../config/pemerhatian.json';

/** J11 (D64): senarai kod pemerhatian tetap (`config/pemerhatian.json`). Fail berasingan supaya kit (skema, prompt) boleh membacanya tanpa memuat penulis peranti. */
export const SkemaPemerhatianConfig = z
  .object({
    kod: z
      .array(z.object({ kod: z.string().regex(/^[a-z_]+$/), huraian_en: z.string().min(1) }).strict())
      .min(2)
      .refine((k) => new Set(k.map((x) => x.kod)).size === k.length, 'kod pendua'),
    maks: z.number().int().min(1),
    had_masa_s: z.number().int().positive(),
    /** Gerbang J11: pecahan nota berlabel yang ramalannya SAMA TEPAT dengan label (set). */
    ambang_tepat: z.number().min(0).max(1),
  })
  .strict();

export type PemerhatianConfig = z.infer<typeof SkemaPemerhatianConfig>;
export const pemerhatianConfig: PemerhatianConfig = SkemaPemerhatianConfig.parse(mentah);
