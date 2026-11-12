import { appConfig } from '../config';
import type { Kelas, Kit, Pilihan } from '../kelas/skema';
import { ulasanConfig, type UlasanConfig } from './config';

export interface JawapanPeranti {
  salinan: Pilihan;
  draf_en: string;
}

const KEHADIRAN = ['baik', 'sederhana', 'rendah'] as const;

/**
 * Skema `PilihanUlasan` untuk `responseConstraint` (PRD §4.5): enum band dan kod komponen kelas ini, `draf_en` dengan had aksara kasar
 * (had perkataan disemak pengesah). Kehadiran tidak direkod = medan itu boleh `tiada`.
 */
export function skemaPilihanUlasan(kelas: Pick<Kelas, 'komponen' | 'panjang'>, band: Kit['band'], cfg: UlasanConfig = ulasanConfig): Record<string, unknown> {
  const kod = kelas.komponen.map((c) => c.kod);
  const maks = appConfig.panjang_ulasan[kelas.panjang].maks_perkataan;
  return {
    type: 'object',
    properties: {
      band: { type: 'string', enum: band.map((b) => b.kod) },
      kekuatan: { type: 'array', items: { type: 'string', enum: kod }, minItems: 1, maxItems: cfg.kekuatan_maks },
      langkah: { type: 'string', enum: kod },
      kehadiran: { type: 'string', enum: [...KEHADIRAN, 'tiada'] },
      draf_en: { type: 'string', maxLength: maks * cfg.aksara_setiap_perkataan_draf },
    },
    required: ['band', 'kekuatan', 'langkah', 'kehadiran', 'draf_en'],
    additionalProperties: false,
  };
}

/** Hurai jawapan Nano; bentuk salah atau nilai di luar enum = null (murid itu jatuh ke teks kit, bukan ralat senyap). */
export function huraiJawapan(teks: string, kelas: Pick<Kelas, 'komponen'>, band: Kit['band']): JawapanPeranti | null {
  let o: unknown;
  try {
    o = JSON.parse(teks.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
  } catch {
    return null;
  }
  if (!o || typeof o !== 'object') return null;
  const j = o as Record<string, unknown>;
  const kod = new Set(kelas.komponen.map((c) => c.kod));
  const kek = j.kekuatan;
  const kehadiran = j.kehadiran;
  if (
    typeof j.band !== 'string' ||
    !band.some((b) => b.kod === j.band) ||
    !Array.isArray(kek) ||
    kek.length < 1 ||
    !kek.every((x) => typeof x === 'string' && kod.has(x)) ||
    typeof j.langkah !== 'string' ||
    !kod.has(j.langkah) ||
    !(kehadiran === 'tiada' || KEHADIRAN.includes(kehadiran as (typeof KEHADIRAN)[number])) ||
    typeof j.draf_en !== 'string'
  )
    return null;
  return {
    salinan: {
      band: j.band,
      kekuatan: kek as string[],
      langkah: j.langkah,
      kehadiran: kehadiran === 'tiada' ? null : (kehadiran as Pilihan['kehadiran']),
    },
    draf_en: j.draf_en,
  };
}
