import { corakConfig } from '../config';
import type { Kelas, Murid } from './skema';

/** Ralat = baris tidak boleh dijana dengan betul. Amaran = data tempatan di tempat tidak dijangka (bukan sekatan, PRD §4.1). */
export type Isu =
  | { jenis: 'ralat'; kod: 'nama_kosong' | 'nama_berganda' }
  | { jenis: 'ralat'; kod: 'markah_kosong' | 'markah_luar_julat'; komponen: string }
  | { jenis: 'amaran'; kod: 'nama_ada_nombor' }
  | { jenis: 'amaran'; kod: 'nota_mykad' | 'nota_telefon' | 'nota_emel' }
  | { jenis: 'amaran'; kod: 'nota_nama_murid'; nama: string };

const corak = {
  nota_mykad: new RegExp(corakConfig.mykad),
  nota_telefon: new RegExp(corakConfig.telefon_my),
  nota_emel: new RegExp(corakConfig.emel),
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** Bahagian nama yang mungkin ditulis guru dalam nota: nama penuh, dan nama diri sebelum bin/binti/a/l/a/p. */
export function bentukNama(nama: string): string[] {
  const penuh = nama.trim().replace(/\s+/g, ' ');
  if (!penuh) return [];
  const kata = penuh.split(' ');
  const penyambung = new Set(corakConfig.penyambung_nama.map((p) => p.toLowerCase()));
  const i = kata.findIndex((k) => penyambung.has(k.toLowerCase()));
  return i > 0 ? [penuh, kata.slice(0, i).join(' ')] : [penuh];
}

/** Padanan perkataan utuh, tidak peka huruf (sempadan = bukan huruf/nombor Unicode). Tanpa lookbehind: Safari < 16.4 (D140). */
export function adaPerkataan(teks: string, frasa: string): boolean {
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escape(frasa)}(?![\\p{L}\\p{N}])`, 'iu').test(teks);
}

export function sahkanMurid(murid: Murid, kelas: Pick<Kelas, 'komponen'>, semua: Murid[]): Isu[] {
  const isu: Isu[] = [];
  const nama = murid.nama.trim();
  if (!nama) isu.push({ jenis: 'ralat', kod: 'nama_kosong' });
  else if (semua.some((m) => m.id !== murid.id && m.nama.trim().toLowerCase() === nama.toLowerCase()))
    isu.push({ jenis: 'ralat', kod: 'nama_berganda' });
  for (const k of kelas.komponen) {
    const v = murid.markah[k.kod];
    if (v === null || v === undefined) isu.push({ jenis: 'ralat', kod: 'markah_kosong', komponen: k.nama });
    else if (v < k.min || v > k.maks) isu.push({ jenis: 'ralat', kod: 'markah_luar_julat', komponen: k.nama });
  }
  if (/\d/.test(nama)) isu.push({ jenis: 'amaran', kod: 'nama_ada_nombor' });
  for (const kod of ['nota_mykad', 'nota_telefon', 'nota_emel'] as const) {
    if (corak[kod].test(murid.nota)) isu.push({ jenis: 'amaran', kod });
  }
  const disebut = semua.find((m) => m.id !== murid.id && bentukNama(m.nama).some((b) => b.length >= corakConfig.nama_min_aksara && adaPerkataan(murid.nota, b)));
  if (disebut) isu.push({ jenis: 'amaran', kod: 'nota_nama_murid', nama: disebut.nama.trim() });
  return isu;
}

