import { appConfig } from '../config';
import type { Kelas, Kit, Murid, Pilihan } from '../kelas/skema';
import { kitConfig } from '../kit/config';
import { purataPeratus } from '../templat/pilihan';
import { ulasanConfig, type UlasanConfig } from './config';

/**
 * Arahan sistem Nano (PRD §4.5 `initialPrompts`; D34 varian B): aplikasi memilih, Nano menyalin pilihan dan menulis `draf_en` sahaja.
 * Tiada nama murid. Komponen diberi sebagai kod + contoh frasa EN dari kit (D40), dengan larangan menulis kod.
 */
export function promptSistem(kelas: Pick<Kelas, 'subjek' | 'tahap' | 'topik' | 'panjang' | 'komponen'>, kit: Pick<Kit, 'band' | 'larangan'>, cfg: UlasanConfig = ulasanConfig): string {
  const band = kit.band.map((b) => `${b.kod} = average ${b.julat[0]} to ${b.julat[1]} percent`).join('; ');
  const p = appConfig.panjang_ulasan[kelas.panjang];
  const k = cfg.kehadiran_peratus_min;
  return [
    `You help a school teacher in Malaysia write report card comments for ${kelas.subjek}, ${kelas.tahap}. Topic: ${kelas.topik}.`,
    `Bands: ${band}. Component codes: ${kelas.komponen.map((c) => c.kod).join(', ')}.`,
    `Attendance: baik = at least ${k.baik} percent, sederhana = at least ${k.sederhana} percent, rendah = below that, tiada = not recorded.`,
    'Reply with JSON only. Copy band, kekuatan, langkah and kehadiran exactly as given in the record. The comment must praise the',
    'kekuatan components and give a concrete next step for the langkah component. Never write the component codes; describe the skill',
    'in plain English words, using the example phrases in the record.',
    `draf_en: an encouraging comment written in English only (never Malay or Indonesian), third person, ${p.min_perkataan} to ${p.maks_perkataan} words.`,
    `Refer to the pupil only as ${cfg.pemegang_nama_draf}, never he or she. Do not invent names or numbers, do not compare with other pupils.`,
    `Never use these words: ${kit.larangan.join(', ')}. The teacher note may be in Malay; use it as context only.`,
  ].join('\n');
}

/** Rekod satu murid untuk Nano: TIADA nama (pemasang menyuntik nama di peranti). Contoh frasa EN dari kit untuk komponen terpilih. */
export function promptMurid(murid: Murid, kelas: Pick<Kelas, 'komponen'>, kit: Pick<Kit, 'frasa'>, pilihan: Pilihan, cfg: UlasanConfig = ulasanConfig): string {
  const markah = kelas.komponen.map((c) => `${c.kod} ${murid.markah[c.kod]}/${c.maks}`).join(', ');
  const h = murid.kehadiran;
  const hadir = !h ? 'not recorded' : 'peratus' in h ? `${h.peratus} percent` : `${h.hadir} of ${h.jumlah} days (${Math.round((100 * h.hadir) / h.jumlah)} percent)`;
  const f = kit.frasa[pilihan.band];
  const contoh = (jenis: 'kekuatan' | 'langkah', kod: string) => f?.[jenis][kod]?.en[0]?.split(kitConfig.pemegang_nama).join(cfg.pemegang_nama_draf) ?? '';
  return [
    `Scores: ${markah}. Average: ${purataPeratus(murid, kelas.komponen)} percent. Attendance: ${hadir}.`,
    `Teacher note: ${murid.nota.trim() || 'none'}`,
    `band: ${pilihan.band}. kekuatan: ${pilihan.kekuatan.join(', ')}. langkah: ${pilihan.langkah}. kehadiran: ${pilihan.kehadiran ?? 'tiada'}.`,
    ...pilihan.kekuatan.map((k) => `Example phrase for ${k}: ${contoh('kekuatan', k)}`),
    `Example next step for ${pilihan.langkah}: ${contoh('langkah', pilihan.langkah)}`,
  ].join('\n');
}
