import { z } from 'zod';
import mentah from '../../config/pemerhatian.json';

const SenaraiKecil = z.array(z.string().min(1).refine((x) => x === x.toLowerCase(), 'huruf kecil'));

/** J11 (D64): senarai kod pemerhatian tetap (`config/pemerhatian.json`). Fail berasingan supaya kit (skema, prompt) boleh membacanya tanpa memuat penulis peranti. */
export const SkemaPemerhatianConfig = z
  .object({
    kod: z
      .array(
        z
          .object({
            kod: z.string().regex(/^[a-z_]+$/),
            huraian_en: z.string().min(1),
            /** J19: words or phrases (lower case) one of which the note must contain, not negated, before the code is used. */
            bukti_en: SenaraiKecil.min(1),
            bukti_ms: SenaraiKecil.min(1),
            /** J19: a phrase here, not negated, rules the code out (e.g. "complete" for homework_incomplete). */
            penafian: SenaraiKecil.optional(),
          })
          .strict(),
      )
      .min(2)
      .refine((k) => new Set(k.map((x) => x.kod)).size === k.length, 'kod pendua'),
    /** J19: a word from this list within `jarak_nafi` words before an evidence phrase cancels it ("kurang yakin", "not confident"). */
    kata_nafi: SenaraiKecil.min(1),
    jarak_nafi: z.number().int().min(1),
    maks: z.number().int().min(1),
    had_masa_s: z.number().int().positive(),
    /** Gerbang J11: pecahan nota berlabel yang ramalannya SAMA TEPAT dengan label (set). */
    ambang_tepat: z.number().min(0).max(1),
  })
  .strict();

export type PemerhatianConfig = z.infer<typeof SkemaPemerhatianConfig>;
export const pemerhatianConfig: PemerhatianConfig = SkemaPemerhatianConfig.parse(mentah);
