import { hantarAwan, type HasilKeluar, type PenghantarAwan } from '../keluar/hantarAwan';
import { aiConfig } from './config';

/** Kemajuan yang skrin kit papar semasa menulis (J2): "cubaan n daripada m" + model yang sedang dicuba. */
export interface KemajuanAwan {
  cubaan: number;
  jumlah: number;
  model: string;
}

export interface PilihanCuba {
  /** Lalai `setTimeout`; ujian memberi fungsi segera. */
  tidur?: (ms: number) => Promise<void>;
  /** Lalai `Math.random` (jitter). */
  rawak?: () => number;
  kemajuan?: (k: KemajuanAwan) => void;
  /** Luar talian = tiada cubaan lagi (permintaan tidak akan sampai). */
  dalamTalian?: () => boolean;
  config?: Pick<typeof aiConfig, 'cuba_semula' | 'had_masa_s' | 'undur' | 'http_cuba_semula' | 'corak_ralat_rangkaian'>;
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
 * Awan tahan lasak (J2): setiap model dicuba `1 + cuba_semula` kali, kemudian model seterusnya. SETIAP cubaan melalui `hantarAwan`
 * (gerbang + satu entri log keluar setiap cubaan, D5). Disekat / tidak sah / terlalu besar / kegagalan kekal (cth 400, 403) = berhenti
 * serta-merta, tiada cubaan lain.
 */
export async function hantarDenganCubaSemula(
  calon: unknown,
  senaraiNama: string[],
  senarai: PenghantarAwan[],
  p: PilihanCuba = {},
): Promise<HasilCuba> {
  const c = p.config ?? aiConfig;
  const tidur = p.tidur ?? tidurLalai;
  const setiap = c.cuba_semula + 1;
  const jumlah = senarai.length * setiap;
  let cubaan = 0;
  let akhir: HasilCuba | undefined;
  for (const penghantar of senarai) {
    for (let k = 0; k < setiap; k++) {
      if (cubaan > 0 && k > 0) await tidur(masaUndur(k - 1, c.undur, p.rawak));
      cubaan += 1;
      p.kemajuan?.({ cubaan, jumlah, model: penghantar.model });
      const h = await hantarAwan(calon, senaraiNama, penghantar, { had_masa_ms: c.had_masa_s * 1000 });
      akhir = { ...h, model: penghantar.model, cubaan };
      if (h.status !== 'gagal' || !bolehCubaSemula(h, c)) return akhir;
      if (p.dalamTalian && !p.dalamTalian()) return akhir;
    }
  }
  if (!akhir) throw new Error('hantarDenganCubaSemula: senarai penghantar kosong');
  return akhir;
}
