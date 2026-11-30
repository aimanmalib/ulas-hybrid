import { z } from 'zod';
import mentah from '../../config/penutup.json';
import type { Kelas, Murid, Ulasan } from '../kelas/skema';
import { cincang } from '../templat/pasang';
import { ulasanConfig } from './config';

type Bahasa = 'ms' | 'en';

const Senarai = z.array(z.string().trim().min(1).max(120)).min(1);
const Ayat = z
  .object({ ms: Senarai, en: Senarai })
  .strict()
  .refine((a) => a.ms.length === a.en.length, 'ms dan en mesti sama bilangan (ayat N sama makna)');

/** D141: closing lines the school may edit (`config/penutup.json`); `tiada` has no sentences. */
export const SkemaPenutupConfig = z
  .object({
    _nota: z.string(),
    boleh_diubah_sekolah: z.literal(true),
    lalai: z.literal('tiada'),
    pilihan: z.array(z.string().regex(/^[a-z_]{1,40}$/)).min(1),
    ayat: z.record(z.string(), Ayat),
  })
  .strict()
  .refine((c) => c.pilihan[0] === 'tiada', 'pilihan pertama mesti tiada')
  .refine((c) => c.pilihan.slice(1).every((p) => c.ayat[p]), 'setiap pilihan selain tiada perlu ayat');

export type PenutupConfig = z.infer<typeof SkemaPenutupConfig>;
export const penutupConfig: PenutupConfig = SkemaPenutupConfig.parse(mentah);

/**
 * Closing line of one pupil in one language, or '' (class setting absent, `tiada` or unknown). Pupils get the sentences in turn, fixed
 * per pupil (FNV-1a of the pupil id, the same hash as phrase variation), the same index in both languages so BM and EN say the same.
 */
export function ayatPenutup(kelas: Pick<Kelas, 'penutup'>, muridId: string, b: Bahasa, cfg: PenutupConfig = penutupConfig): string {
  const p = kelas.penutup ?? cfg.lalai;
  const senarai = p === 'tiada' || !cfg.pilihan.includes(p) ? undefined : cfg.ayat[p]?.[b];
  return senarai?.length ? senarai[cincang(`${muridId}|penutup`) % senarai.length]! : '';
}

/** The teacher's own sentence for this pupil in one language, trimmed and capped (`ayat_guru_maks_aksara`); '' when none. */
export function ayatGuru(murid: Pick<Murid, 'ayat_guru'> | undefined, b: Bahasa): string {
  return (murid?.ayat_guru?.[b] ?? '').trim().slice(0, ulasanConfig.ayat_guru_maks_aksara).trim();
}

const bertitik = (s: string) => (/[.!?]["'”)\]]*$/.test(s) ? s : `${s}.`);

/**
 * D141: the final text of one comment language = the stored comment (`ulasan.teks`, validated, maybe edited by the teacher) + the
 * teacher's own sentence + the class closing line. Built only for the screen and the exports; never stored in `ulasan`, never in a
 * prompt or request. Nothing to add = the stored text unchanged (default outputs stay byte for byte the same).
 * `penutup: false` leaves the closing line out (the "similar comments" notice: the closing line repeats by design).
 */
export function teksAkhir(kelas: Pick<Kelas, 'penutup'>, murid: Pick<Murid, 'id' | 'ayat_guru'> | undefined, u: Pick<Ulasan, 'teks'>, b: Bahasa, o: { penutup?: boolean } = {}): string {
  const asas = u.teks[b];
  const tambahan = [ayatGuru(murid, b), o.penutup === false || !murid ? '' : ayatPenutup(kelas, murid.id, b)].filter(Boolean);
  if (!asas.trim() || tambahan.length === 0) return asas;
  return [asas.trim(), ...tambahan].map(bertitik).join(' ');
}
