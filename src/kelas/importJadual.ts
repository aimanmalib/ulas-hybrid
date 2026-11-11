import { kelasConfig } from '../config';
import { pecahJadual } from './jadual';
import { bacaKehadiran } from './kehadiran';
import type { Kehadiran, Komponen } from './skema';

export type PeranLajur = 'nama' | 'komponen' | 'kehadiran' | 'nota' | 'abai';

export interface BarisImport {
  /** Nombor baris dalam teks asal (1 = baris pertama), untuk mesej. */
  baris: number;
  nama: string;
  markah: Record<string, number | null>;
  kehadiran: Kehadiran | null;
  nota: string;
  ralat: { kod: 'markah_bukan_nombor' | 'kehadiran_tidak_sah'; lajur: string }[];
}

export interface HasilImport {
  adaTajuk: boolean;
  lajur: { tajuk: string; peran: PeranLajur; kod?: string }[];
  komponen: Komponen[];
  murid: BarisImport[];
  /** Baris melebihi had kelas (config app `had_murid_kelas`) yang dibuang. */
  dipotong: number;
}

const normal = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const nombor = (s: string) => /^-?\d+(?:[.,]\d+)?$/.test(s.trim());
const majoriti = (sel: string[], uji: (s: string) => boolean) => sel.filter(uji).length * 2 >= sel.length;
const bacaNombor = (s: string) => Number(s.trim().replace(',', '.'));
const rupaKehadiran = (s: string) => /^\d+\s*\/\s*\d+$/.test(s.trim()) || /^\d+(?:[.,]\d+)?\s*%$/.test(s.trim());

function peranDariTajuk(tajuk: string): PeranLajur | null {
  const t = normal(tajuk);
  for (const peran of ['nama', 'kehadiran', 'nota'] as const) {
    if (kelasConfig.tajuk_lajur[peran].some((a) => normal(a) === t)) return peran;
  }
  return null;
}

/** Kod komponen: huruf besar ASCII dari nama, unik dalam kelas. */
export function kodKomponen(nama: string, sedia: Iterable<string>, indeks: number): string {
  const guna = new Set(sedia);
  const asas =
    nama
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, kelasConfig.kod_komponen_maks) || `K${indeks + 1}`;
  let kod = asas;
  for (let n = 2; guna.has(kod); n++) kod = `${asas.slice(0, kelasConfig.kod_komponen_maks - String(n).length)}${n}`;
  return kod;
}

function julatUntuk(nilai: number[]): { min: number; maks: number } {
  const muat = kelasConfig.julat_markah.find((j) => nilai.every((v) => v >= j.min && v <= j.maks));
  const akhir = kelasConfig.julat_markah[kelasConfig.julat_markah.length - 1]!;
  return muat ?? { min: Math.min(akhir.min, ...nilai), maks: Math.max(akhir.maks, ...nilai) };
}

/** Teka peran setiap lajur. Ada tajuk = alias config dahulu; selebihnya ikut isi (nombor = komponen). */
function kesanPeran(tajuk: string[] | null, data: string[][], lebar: number): PeranLajur[] {
  const peran: PeranLajur[] = [];
  for (let c = 0; c < lebar; c++) {
    const sel = data.map((b) => b[c] ?? '').filter((s) => s !== '');
    const dariTajuk = tajuk ? peranDariTajuk(tajuk[c] ?? '') : null;
    if (dariTajuk && !peran.includes(dariTajuk)) peran.push(dariTajuk);
    else if (sel.length === 0) peran.push('abai');
    else if (majoriti(sel, nombor)) peran.push('komponen');
    else if (majoriti(sel, rupaKehadiran) && !peran.includes('kehadiran')) peran.push('kehadiran');
    else if (!peran.includes('nama')) peran.push('nama');
    else if (!peran.includes('nota')) peran.push('nota');
    else peran.push('abai');
  }
  return peran;
}

export function importJadual(teks: string, hadMurid: number): HasilImport {
  const semua = pecahJadual(teks);
  if (semua.length === 0) return { adaTajuk: false, lajur: [], komponen: [], murid: [], dipotong: 0 };
  const lebar = Math.max(...semua.map((b) => b.length));
  const pertama = semua[0]!;
  const adaTajuk =
    pertama.some((s) => peranDariTajuk(s) !== null) ||
    (semua.length > 1 && !pertama.some(nombor) && semua.slice(1).some((b) => b.some(nombor)));
  const tajuk = adaTajuk ? pertama : null;
  const dataPenuh = adaTajuk ? semua.slice(1) : semua;
  const data = dataPenuh.slice(0, hadMurid);
  const peran = kesanPeran(tajuk, data, lebar);

  const komponen: Komponen[] = [];
  const kodLajur = new Map<number, string>();
  peran.forEach((p, c) => {
    if (p !== 'komponen') return;
    const nama = tajuk?.[c]?.trim() || `K${komponen.length + 1}`;
    const kod = kodKomponen(nama, kodLajur.values(), komponen.length);
    kodLajur.set(c, kod);
    const nilai = data.map((b) => b[c] ?? '').filter(nombor).map(bacaNombor);
    komponen.push({ kod, nama, ...julatUntuk(nilai.length ? nilai : [0]) });
  });

  const murid = data.map((b, i): BarisImport => {
    const hasil: BarisImport = { baris: i + 1 + (adaTajuk ? 1 : 0), nama: '', markah: {}, kehadiran: null, nota: '', ralat: [] };
    peran.forEach((p, c) => {
      const sel = b[c] ?? '';
      const namaLajur = tajuk?.[c] || String(c + 1);
      if (p === 'nama') hasil.nama = sel.slice(0, kelasConfig.nama_maks_aksara);
      else if (p === 'nota') hasil.nota = sel.slice(0, kelasConfig.nota_maks_aksara);
      else if (p === 'komponen') {
        const kod = kodLajur.get(c)!;
        if (sel === '') hasil.markah[kod] = null;
        else if (nombor(sel)) hasil.markah[kod] = bacaNombor(sel);
        else {
          hasil.markah[kod] = null;
          hasil.ralat.push({ kod: 'markah_bukan_nombor', lajur: namaLajur });
        }
      } else if (p === 'kehadiran') {
        const k = bacaKehadiran(sel);
        if (k === 'tidak_sah') hasil.ralat.push({ kod: 'kehadiran_tidak_sah', lajur: namaLajur });
        else hasil.kehadiran = k;
      }
    });
    return hasil;
  });

  return {
    adaTajuk,
    lajur: peran.map((p, c) => ({ tajuk: tajuk?.[c] || String(c + 1), peran: p, kod: kodLajur.get(c) })),
    komponen,
    murid,
    dipotong: dataPenuh.length - data.length,
  };
}
