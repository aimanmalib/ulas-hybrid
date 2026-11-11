import type { Kehadiran } from './skema';

/** "57/60", "57 / 60", "95%", "95", "95,5%" → Kehadiran; kosong = null; tidak sah = 'tidak_sah'. */
export function bacaKehadiran(teks: string): Kehadiran | null | 'tidak_sah' {
  const t = teks.trim().replace(',', '.');
  if (t === '') return null;
  const nisbah = /^(\d+)\s*\/\s*(\d+)$/.exec(t);
  if (nisbah) {
    const hadir = Number(nisbah[1]);
    const jumlah = Number(nisbah[2]);
    return jumlah > 0 && hadir <= jumlah ? { hadir, jumlah } : 'tidak_sah';
  }
  const peratus = /^(\d+(?:\.\d+)?)\s*%?$/.exec(t);
  if (peratus) {
    const p = Number(peratus[1]);
    return p <= 100 ? { peratus: p } : 'tidak_sah';
  }
  return 'tidak_sah';
}

export function tulisKehadiran(k: Kehadiran | null): string {
  if (!k) return '';
  return 'peratus' in k ? `${k.peratus}%` : `${k.hadir}/${k.jumlah}`;
}

export function peratusKehadiran(k: Kehadiran): number {
  return 'peratus' in k ? k.peratus : (k.hadir / k.jumlah) * 100;
}
