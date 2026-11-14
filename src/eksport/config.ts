import { z } from 'zod';
import mentah from '../../config/eksport.json';

/** Lajur eksport (PRD §4.1 skrin 6). `ms`/`en` hanya dikeluarkan bila bahasa kelas memakainya. */
export const LAJUR = ['nama', 'band', 'ms', 'en', 'sumber', 'disunting', 'bendera'] as const;
export type Lajur = (typeof LAJUR)[number];

export const SkemaEksportConfig = z
  .object({
    lajur: z.array(z.enum(LAJUR)).min(1),
    pemisah_csv: z.string().length(1),
    bom: z.boolean(),
    baris_baharu: z.enum(['\r\n', '\n']),
    nama_fail: z.string().includes('{kelas}'),
    /** Sel yang bermula dengan aksara ini diawali `'` supaya hamparan tidak menilainya sebagai formula (suntikan CSV). */
    awalan_formula: z.array(z.string().length(1)),
    status_mesej_ms: z.number().int().positive(),
  })
  .strict();

export type EksportConfig = z.infer<typeof SkemaEksportConfig>;
export const eksportConfig: EksportConfig = SkemaEksportConfig.parse(mentah);
