import { z } from 'zod';
import mentah from '../config/app.json';

const Julat = z
  .object({ min_perkataan: z.number().int().positive(), maks_perkataan: z.number().int().positive() })
  .strict()
  .refine((j) => j.min_perkataan < j.maks_perkataan, 'min_perkataan mesti < maks_perkataan');

export const SkemaAppConfig = z
  .object({
    nama_produk: z.string().min(1),
    bahasa_lalai: z.enum(['ms', 'en']),
    bahasa: z.array(z.enum(['ms', 'en'])).min(1),
    tema: z.array(z.enum(['auto', 'terang', 'gelap'])).min(1),
    had_murid_kelas: z.number().int().positive(),
    had_kadar_kit_saat: z.number().int().positive(),
    panjang_ulasan: z.object({ pendek: Julat, sederhana: Julat, panjang: Julat }).strict(),
    kunci_storan: z.object({ bahasa: z.string().min(1), tema: z.string().min(1) }).strict(),
  })
  .strict();

export type AppConfig = z.infer<typeof SkemaAppConfig>;
export type Bahasa = AppConfig['bahasa'][number];
export type Tema = AppConfig['tema'][number];

export const appConfig: AppConfig = SkemaAppConfig.parse(mentah);
