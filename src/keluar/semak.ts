import { corakConfig } from '../config';
import { adaPerkataan, bentukNama } from '../kelas/sahkan';

export type JenisPadanan = 'nama' | 'mykad' | 'telefon' | 'emel';
/** `medan` = laluan dalam payload (cth `topik`, `komponen[1].nama`); `$` = rentetan JSON penuh. */
export interface Padanan {
  jenis: JenisPadanan;
  medan: string;
  nilai: string;
}

const REGEX: Record<Exclude<JenisPadanan, 'nama'>, string> = {
  mykad: corakConfig.mykad,
  telefon: corakConfig.telefon_my,
  emel: corakConfig.emel,
};

/** Bentuk nama yang disekat: nama penuh + nama diri sebelum bin/binti/a/l/a/p, unik, cukup panjang. */
export function namaDisekat(senaraiNama: string[]): string[] {
  const set = new Set<string>();
  for (const n of senaraiNama) for (const b of bentukNama(n)) if (b.length >= corakConfig.nama_min_aksara) set.add(b);
  return [...set];
}

/** Semak satu rentetan: nama kelas (perkataan utuh, tidak peka huruf), MyKad, telefon Malaysia, e-mel. */
export function semakTeks(teks: string, nama: string[], medan: string): Padanan[] {
  const hasil: Padanan[] = [];
  // Bentuk lebih pendek yang terkandung dalam bentuk lain yang juga sepadan (nama diri dalam nama penuh) = satu sebutan sahaja.
  const kena = nama.filter((b) => adaPerkataan(teks, b));
  for (const b of kena)
    if (!kena.some((lain) => lain !== b && lain.length > b.length && adaPerkataan(lain, b))) hasil.push({ jenis: 'nama', medan, nilai: b });
  for (const [jenis, corak] of Object.entries(REGEX) as [Exclude<JenisPadanan, 'nama'>, string][]) {
    for (const m of teks.matchAll(new RegExp(corak, 'gu'))) hasil.push({ jenis, medan, nilai: m[0] });
  }
  return hasil;
}

function daun(nilai: unknown, laluan: string, keluar: [string, string][]): void {
  if (typeof nilai === 'string' || typeof nilai === 'number') keluar.push([laluan || '$', String(nilai)]);
  else if (Array.isArray(nilai)) nilai.forEach((v, i) => daun(v, `${laluan}[${i}]`, keluar));
  else if (nilai && typeof nilai === 'object')
    for (const [k, v] of Object.entries(nilai)) daun(v, laluan ? `${laluan}.${k}` : k, keluar);
}

/**
 * Semak payload: setiap nilai (dengan laluan supaya guru tahu DI MANA), kemudian rentetan JSON akhir yang benar-benar dihantar
 * (padanan yang merentas medan atau terlepas dari semakan medan dilaporkan sebagai `$`).
 */
export function semakPayload(payload: unknown, json: string, senaraiNama: string[]): Padanan[] {
  const nama = namaDisekat(senaraiNama);
  const medan: [string, string][] = [];
  daun(payload, '', medan);
  const hasil = medan.flatMap(([l, v]) => semakTeks(v, nama, l));
  for (const p of semakTeks(json, nama, '$')) {
    if (!hasil.some((h) => h.jenis === p.jenis && h.nilai.toLowerCase() === p.nilai.toLowerCase())) hasil.push(p);
  }
  return hasil;
}
