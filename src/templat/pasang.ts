/**
 * Comment assembler: builds a pupil's comment from the class kit phrases and the choices the app computed from the marks
 * (band, two strengths, one next step, attendance category, observation codes). It is the template mode used on phones and
 * browsers without Gemini Nano, the source of every Malay comment, and the fallback when a device draft fails the validator.
 * Deterministic: the same class and kit give the same text. Comments below are in Malay ("templat" = template, "pasang" = assemble).
 */
import { corakConfig } from '../config';
import type { Kelas, Kit, Pilihan } from '../kelas/skema';
import { kitConfig, kitLalai } from '../kit/config';
import { ulasanConfig, type UlasanConfig } from '../ulasan/config';

type Bahasa = 'ms' | 'en';

/** Nama yang dipakai dalam ulasan ikut `kit.gaya.nama`: `pertama` = bahagian sebelum bin/binti/a/l/a/p, jika tiada = nama penuh. */
export function namaPaparan(nama: string, gaya: Kit['gaya']['nama']): string {
  const penuh = nama.trim().replace(/\s+/g, ' ');
  if (gaya === 'penuh') return penuh;
  const kata = penuh.split(' ');
  const penyambung = new Set(corakConfig.penyambung_nama.map((p) => p.toLowerCase()));
  const i = kata.findIndex((k) => penyambung.has(k.toLowerCase()));
  return i > 0 ? kata.slice(0, i).join(' ') : penuh;
}

/** Cincangan FNV-1a kecil: variasi frasa berbeza antara murid tetapi tetap bagi murid yang sama (boleh diulang, boleh diuji). */
export function cincang(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function ambil(senarai: string[], benih: string, bil: number): string[] {
  if (senarai.length === 0) return [];
  const mula = cincang(benih) % senarai.length;
  return Array.from({ length: Math.min(bil, senarai.length) }, (_, i) => senarai[(mula + i) % senarai.length]!);
}

const sambung = (ayat: string[]) =>
  ayat
    .map((a) => a.trim())
    .filter(Boolean)
    .map((a) => (/[.!?]$/.test(a) ? a : `${a}.`))
    .join(' ');

export const gantiNama = (teks: string, nama: string, pemegang = kitConfig.pemegang_nama) => teks.split(pemegang).join(nama);

/**
 * J11 (D64): ayat pemerhatian untuk kod yang Nano baca dari nota guru (≤ `susunan[panjang].pemerhatian`). Ayat kit (awan) didahulukan;
 * kit lama tanpa medan itu = ayat templat. Nama BELUM disuntik (pemanggil menggantikan pemegang).
 */
export function ayatPemerhatian(kit: Pick<Kit, 'pemerhatian'>, pilihan: Pick<Pilihan, 'pemerhatian'>, bahasa: Bahasa, panjang: Kelas['panjang'], cfg: UlasanConfig = ulasanConfig): string[] {
  return (pilihan.pemerhatian ?? [])
    .slice(0, cfg.susunan[panjang].pemerhatian)
    .map((k) => (kit.pemerhatian?.[k] ?? kitLalai.pemerhatian[k])?.[bahasa] ?? '')
    .filter(Boolean);
}

/**
 * Pemasang teks (PRD §4.5): ayat dari bank frasa kit mengikut pilihan, bilangan ayat ikut `susunan[panjang]`, nama disuntik di peranti.
 * `benih` = id murid (+ putaran bila guru menjana semula) supaya murid sekelas tidak menerima ayat yang sama.
 */
export function pasangDariKit(
  kit: Kit,
  pilihan: Pilihan,
  bahasa: Bahasa,
  o: { nama: string; panjang: Kelas['panjang']; benih: string },
  cfg: UlasanConfig = ulasanConfig,
): string {
  const f = kit.frasa[pilihan.band] ?? kit.frasa[kit.band[0]!.kod]!;
  const s = cfg.susunan[o.panjang];
  const ayat: string[] = [];
  ayat.push(...ambil(f.pembuka[bahasa], `${o.benih}|pembuka`, s.pembuka));
  // Satu titik mula untuk semua kekuatan, kemudian variasi berturutan: dua komponen tidak menerima ayat templat yang sama.
  const mulaKekuatan = cincang(`${o.benih}|kekuatan`);
  pilihan.kekuatan.slice(0, s.kekuatan).forEach((k, i) => {
    const senarai = f.kekuatan[k]?.[bahasa] ?? [];
    if (senarai.length > 0) ayat.push(senarai[(mulaKekuatan + i) % senarai.length]!);
  });
  ayat.push(...ayatPemerhatian(kit, pilihan, bahasa, o.panjang, cfg));
  ayat.push(...ambil(f.langkah[pilihan.langkah]?.[bahasa] ?? [], `${o.benih}|langkah`, s.langkah));
  if (s.kehadiran && pilihan.kehadiran) ayat.push(f.kehadiran[pilihan.kehadiran][bahasa]);
  return gantiNama(sambung(ayat), namaPaparan(o.nama, kit.gaya.nama));
}
