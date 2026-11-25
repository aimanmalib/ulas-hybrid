import { hantarAwan, type HasilKeluar, type PenghantarAwan } from '../keluar/hantarAwan';
import { aiConfig } from './config';

/** Kemajuan yang skrin kit papar semasa menulis (J2): "cubaan n daripada m" + model yang sedang dicuba. */
export interface KemajuanAwan {
  cubaan: number;
  jumlah: number;
  model: string;
  /** J31: kod HTTP cubaan sebelumnya yang gagal (cubaan ini mencuba semula selepasnya); tiada pada cubaan pertama atau tanpa kod. */
  http_lalu?: number;
}

export interface PilihanCuba {
  /** Lalai `setTimeout`; ujian memberi fungsi segera. */
  tidur?: (ms: number) => Promise<void>;
  /** Lalai `Math.random` (jitter). */
  rawak?: () => number;
  kemajuan?: (k: KemajuanAwan) => void;
  /** Luar talian = tiada cubaan lagi (permintaan tidak akan sampai). */
  dalamTalian?: () => boolean;
  config?: Pick<typeof aiConfig, 'cuba_semula' | 'had_masa_s' | 'undur' | 'http_cuba_semula' | 'corak_ralat_rangkaian'> &
    Partial<Pick<typeof aiConfig, 'http_kuota' | 'corak_kuota_harian'>>;
  /** Lalai `Date.now`; ujian memberi jam palsu. */
  jam?: () => number;
  /** J31: guru memilih larian rakaman semasa menunggu = tiada cubaan lagi; cubaan dalam penerbangan dibatalkan. */
  isyarat?: AbortSignal;
}

export type HasilCuba = HasilKeluar & { model: string; cubaan: number };

const tidurLalai = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Undur eksponen terhad dengan jitter simetri: `min(maks, asas × 2^k) × (1 ± jitter)`, k = 0 untuk cuba semula pertama. */
export function masaUndur(k: number, undur: (typeof aiConfig)['undur'], rawak: () => number = Math.random): number {
  const pusat = Math.min(undur.maks_ms, undur.asas_ms * 2 ** k);
  return Math.max(0, Math.round(pusat * (1 + undur.jitter * (2 * rawak() - 1))));
}

/** Kegagalan sementara = kod HTTP dalam senarai config, tamat masa, atau ralat `fetch` tanpa kod HTTP yang sepadan corak rangkaian. */
export function bolehCubaSemula(h: Extract<HasilKeluar, { status: 'gagal' }>, c: NonNullable<PilihanCuba['config']> = aiConfig): boolean {
  if (h.http !== undefined) return c.http_cuba_semula.includes(h.http);
  if (h.tamat_masa) return true;
  const m = h.ralat.toLowerCase();
  return c.corak_ralat_rangkaian.some((p) => m.includes(p.toLowerCase()));
}

/**
 * J32: the model's DAILY free quota is spent (HTTP code in `http_kuota` and the error body matches `corak_kuota_harian`, e.g. the
 * quota id "...PerDay..."). Retrying the same model cannot succeed until the quota resets, so the caller moves to the next model.
 */
export function kuotaHarianHabis(h: Extract<HasilKeluar, { status: 'gagal' }>, c: NonNullable<PilihanCuba['config']> = aiConfig): boolean {
  const kod = c.http_kuota ?? aiConfig.http_kuota;
  const corak = c.corak_kuota_harian ?? aiConfig.corak_kuota_harian;
  if (h.http === undefined || !kod.includes(h.http)) return false;
  const m = h.ralat.toLowerCase();
  return corak.some((p) => m.includes(p.toLowerCase()));
}

/** J31: jumlah tunggu paling lama bagi SEMUA cubaan termasuk undur = `(1 + cuba_semula) × model × had_masa_s`. */
export function bajetTungguMs(c: Pick<typeof aiConfig, 'cuba_semula' | 'had_masa_s'>, model: number): number {
  return (1 + c.cuba_semula) * model * c.had_masa_s * 1000;
}

/**
 * Awan tahan lasak (J2): setiap model dicuba `1 + cuba_semula` kali, kemudian model seterusnya. SETIAP cubaan melalui `hantarAwan`
 * (gerbang + satu entri log keluar setiap cubaan, D5). Disekat / tidak sah / terlalu besar / kegagalan kekal (cth 400, 403) = berhenti
 * serta-merta, tiada cubaan lain. J31: undur dan had masa setiap cubaan dipotong supaya jumlah tunggu tidak melepasi `bajetTungguMs`
 * (guru menunggu paling lama satu nombor yang diketahui, bukan beberapa minit pada waktu sibuk). J32: kuota harian habis = model seterusnya.
 */
export async function hantarDenganCubaSemula(
  calon: unknown,
  senaraiNama: string[],
  senarai: PenghantarAwan[],
  p: PilihanCuba = {},
): Promise<HasilCuba> {
  const c = p.config ?? aiConfig;
  const tidur = p.tidur ?? tidurLalai;
  const jam = p.jam ?? Date.now;
  const setiap = c.cuba_semula + 1;
  const jumlah = senarai.length * setiap;
  const tamat = jam() + bajetTungguMs(c, senarai.length);
  const baki = () => Math.max(0, tamat - jam());
  let cubaan = 0;
  let akhir: HasilCuba | undefined;
  let httpLalu: number | undefined;
  for (const penghantar of senarai) {
    for (let k = 0; k < setiap; k++) {
      if (akhir && (p.isyarat?.aborted || baki() <= 0)) return akhir;
      if (cubaan > 0 && k > 0) await tidur(Math.min(masaUndur(k - 1, c.undur, p.rawak), baki()));
      if (akhir && (p.isyarat?.aborted || baki() <= 0)) return akhir;
      cubaan += 1;
      p.kemajuan?.({ cubaan, jumlah, model: penghantar.model, ...(httpLalu !== undefined ? { http_lalu: httpLalu } : {}) });
      const had = Math.min(c.had_masa_s * 1000, baki());
      const h = await hantarAwan(calon, senaraiNama, penghantar, { had_masa_ms: had, ...(p.isyarat ? { isyarat: p.isyarat } : {}) });
      akhir = { ...h, model: penghantar.model, cubaan };
      if (h.status !== 'gagal' || !bolehCubaSemula(h, c)) return akhir;
      if (p.dalamTalian && !p.dalamTalian()) return akhir;
      httpLalu = h.http;
      // J32: daily quota spent = no second try and no backoff on this model; go straight to the next model.
      if (kuotaHarianHabis(h, c)) break;
    }
  }
  if (!akhir) throw new Error('hantarDenganCubaSemula: senarai penghantar kosong');
  return akhir;
}
