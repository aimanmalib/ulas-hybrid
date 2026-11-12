import type { Kelas, KategoriKehadiran, Kit, Murid, Pilihan } from '../kelas/skema';
import { peratusKehadiran } from '../kelas/kehadiran';
import { ulasanConfig, type UlasanConfig } from '../ulasan/config';

type Komp = Kelas['komponen'][number];

/** Markah dinormalkan 0 hingga 1 setiap komponen; null bila mana-mana markah kosong atau luar julat (baris ralat, P2a). */
function normal(murid: Murid, komponen: Komp[]): { kod: string; v: number }[] | null {
  const hasil: { kod: string; v: number }[] = [];
  for (const k of komponen) {
    const m = murid.markah[k.kod];
    if (m === null || m === undefined || m < k.min || m > k.maks) return null;
    hasil.push({ kod: k.kod, v: (m - k.min) / (k.maks - k.min) });
  }
  return hasil.length > 0 ? hasil : null;
}

/** Purata peratus markah murid (dibundarkan), sama dengan spike P1 (D34). */
export function purataPeratus(murid: Murid, komponen: Komp[]): number | null {
  const n = normal(murid, komponen);
  return n ? Math.round((100 * n.reduce((a, b) => a + b.v, 0)) / n.length) : null;
}

export function bandDari(peratus: number, band: Kit['band']): string {
  const b = band.find((x) => peratus >= x.julat[0] && peratus <= x.julat[1]);
  // Julat config meliputi 0 hingga 100; nilai di luar (julat tersuai) jatuh ke band terdekat.
  if (b) return b.kod;
  return peratus < band[0]!.julat[0] ? band[0]!.kod : band.at(-1)!.kod;
}

export function kategoriKehadiran(murid: Pick<Murid, 'kehadiran'>, cfg: UlasanConfig = ulasanConfig): KategoriKehadiran | null {
  if (!murid.kehadiran) return null;
  const p = peratusKehadiran(murid.kehadiran);
  return p >= cfg.kehadiran_peratus_min.baik ? 'baik' : p >= cfg.kehadiran_peratus_min.sederhana ? 'sederhana' : 'rendah';
}

/**
 * Pilihan deterministik (PRD §4.5 mod templat; D34 juga untuk laluan peranti): band dari purata markah, kekuatan = komponen tertinggi
 * (paling banyak `kekuatan_maks`, tidak termasuk komponen langkah bila ada lebih dari satu), langkah = komponen terendah. Seri = urutan
 * komponen kelas. Markah tidak lengkap = null (murid itu perlu dibetulkan dahulu).
 */
export function kiraPilihan(murid: Murid, kelas: Pick<Kelas, 'komponen'>, band: Kit['band'], cfg: UlasanConfig = ulasanConfig): Pilihan | null {
  const n = normal(murid, kelas.komponen);
  const peratus = purataPeratus(murid, kelas.komponen);
  if (!n || peratus === null) return null;
  const tertib = [...n].sort((a, b) => b.v - a.v);
  const langkah = tertib.at(-1)!.kod;
  const calon = tertib.length > 1 ? tertib.slice(0, -1) : tertib;
  return {
    band: bandDari(peratus, band),
    kekuatan: calon.slice(0, cfg.kekuatan_maks).map((x) => x.kod),
    langkah,
    kehadiran: kategoriKehadiran(murid, cfg),
  };
}
