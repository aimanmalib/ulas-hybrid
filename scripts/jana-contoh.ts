// Menjana kelas contoh sintetik (PRD §4.6, D12) dengan benih tetap. Nama dibina dari senarai nama biasa secara rawak;
// tiada orang sebenar. Fail yang sama = set ujian P1 + data sesi guru. Jalankan: `node scripts/jana-contoh.ts`.
// Tetapan (benih, bilangan, komponen, kanari) dibaca dari config/contoh.json; skrip tidak menyimpan nilai.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

type Komponen = { kod: string; nama: string; min: number; maks: number };
type KelasConfig = {
  fail: string;
  benih: number;
  /** Bahasa nota guru (`nota`); lalai `ms`. Kelas EN (J4) = nota EN, kecuali murid `nota_ms_indeks` (selepas susun nama) kekal BM. */
  nota_bahasa?: 'ms' | 'en';
  nota_ms_indeks?: number[];
  kelas: { id: string; nama: string; subjek: string; tahap: string; penggal: string; topik: string; nada: string;
    bahasa: 'ms' | 'en' | 'both'; panjang: string; komponen: Komponen[] };
};
type Kanari = { kelas: string; indeks: number; medan: 'nama' | 'nota' | 'nota_en'; nilai: string };
type ContohConfig = {
  bilangan_murid: number;
  hari_persekolahan: number;
  nama: Record<string, string[]>;
  nota: { tahap: 'tinggi' | 'sederhana' | 'rendah'; ms: string; en: string }[];
  kanari: Kanari[];
  kelas: KelasConfig[];
};

export type Murid = {
  id: string; kelasId: string; nama: string; markah: Record<string, number>;
  kehadiran: { hadir: number; jumlah: number }; nota: string; nota_en: string;
};

// mulberry32: PRNG kecil berbenih; output sama pada setiap mesin.
export function prng(benih: number): () => number {
  let a = benih >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pilih = <T>(r: () => number, xs: T[]): T => xs[Math.floor(r() * xs.length)] as T;

function namaSintetik(r: () => number, n: Record<string, string[]>): string {
  const k = r();
  const g = (s: string) => n[s] ?? [];
  if (k < 0.5) {
    const lelaki = r() < 0.5;
    return `${pilih(r, g(lelaki ? 'melayu_lelaki' : 'melayu_perempuan'))} ${lelaki ? 'bin' : 'binti'} ${pilih(r, g('melayu_bapa'))}`;
  }
  if (k < 0.75) return `${pilih(r, g('cina_keluarga'))} ${pilih(r, g('cina_diri'))} ${pilih(r, g('cina_diri'))}`;
  if (k < 0.92) {
    const lelaki = r() < 0.5;
    return `${pilih(r, g(lelaki ? 'india_lelaki' : 'india_perempuan'))} ${lelaki ? 'a/l' : 'a/p'} ${pilih(r, g('india_bapa'))}`;
  }
  return `${pilih(r, g('lain_diri'))} ${pilih(r, g('lain_keluarga'))}`;
}

export function janaKelas(cfg: ContohConfig, k: KelasConfig): { kelas: KelasConfig['kelas']; murid: Murid[] } {
  const r = prng(k.benih);
  const dipakai = new Set<string>();
  const murid: Murid[] = [];
  for (let i = 0; i < cfg.bilangan_murid; i++) {
    let nama = namaSintetik(r, cfg.nama);
    while (dipakai.has(nama)) nama = namaSintetik(r, cfg.nama);
    dipakai.add(nama);
    // Keupayaan 0..1 tersebar supaya setiap band markah ada wakil; komponen berbeza ±15 mata.
    const upaya = 0.1 + (0.88 * (i + r())) / cfg.bilangan_murid;
    const markah: Record<string, number> = {};
    for (const c of k.kelas.komponen) {
      const asas = c.min + upaya * (c.maks - c.min);
      const v = Math.round(asas + (r() - 0.5) * 0.3 * (c.maks - c.min));
      markah[c.kod] = Math.max(c.min, Math.min(c.maks, v));
    }
    const jumlah = cfg.hari_persekolahan;
    const hadir = Math.round(jumlah * (r() < 0.15 ? 0.6 + r() * 0.15 : 0.8 + r() * 0.2));
    const tahap = upaya > 0.7 ? 'tinggi' : upaya > 0.4 ? 'sederhana' : 'rendah';
    const nota = pilih(r, cfg.nota.filter((x) => x.tahap === tahap));
    murid.push({ id: `${k.kelas.id}-m${String(i + 1).padStart(2, '0')}`, kelasId: k.kelas.id, nama, markah,
      kehadiran: { hadir, jumlah }, nota: nota.ms, nota_en: nota.en });
  }
  // Susun ikut nama (seperti senarai kelas sebenar) supaya band tidak berurutan.
  murid.sort((a, b) => a.nama.localeCompare(b.nama));
  if (k.nota_bahasa === 'en') {
    const kekalMs = new Set(k.nota_ms_indeks ?? []);
    murid.forEach((m, i) => {
      if (!kekalMs.has(i)) m.nota = m.nota_en;
    });
  }
  for (const c of cfg.kanari.filter((x) => x.kelas === k.kelas.id)) {
    const m = murid[c.indeks];
    if (!m) throw new Error(`kanari ${c.nilai}: indeks ${c.indeks} tiada`);
    if (c.medan === 'nama') m.nama = c.nilai;
    else if (c.medan === 'nota') m.nota = `${m.nota} ${c.nilai}`;
    else m.nota_en = `${m.nota_en} ${c.nilai}`;
  }
  return { kelas: k.kelas, murid };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const akar = join(fileURLToPath(import.meta.url), '..', '..');
  const cfg = JSON.parse(readFileSync(join(akar, 'config/contoh.json'), 'utf8')) as ContohConfig;
  for (const k of cfg.kelas) {
    const hasil = janaKelas(cfg, k);
    const kanari = cfg.kanari.filter((x) => x.kelas === k.kelas.id).map((x) => x.nilai);
    const fail = join(akar, 'data/contoh', k.fail);
    writeFileSync(fail, `${JSON.stringify({ sintetik: true, benih: k.benih, kanari, ...hasil }, null, 2)}\n`);
    console.log(`${k.fail}: ${hasil.murid.length} murid, ${kanari.length} kanari`);
  }
}
