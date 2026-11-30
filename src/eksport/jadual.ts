import type { Kelas, Kit, Murid, Ulasan } from '../kelas/skema';
import { bahasaKelas } from '../pengesah';
import { labelSumberUlasan } from '../rakaman/label';
import { teksAkhir } from '../ulasan/akhir';
import { eksportConfig, type EksportConfig, type Lajur } from './config';

/** Penterjemah yang skrin beri (`t` i18n), supaya modul ini tulen dan boleh diuji tanpa React. */
export type Teks = (kunci: string, nilai?: Record<string, string | number>) => string;

export interface JadualEksport {
  lajur: Lajur[];
  kepala: string[];
  baris: string[][];
  /** `id` murid bagi setiap baris, susunan sama. */
  muridId: string[];
}

const ikutNama = (a: Murid, b: Murid) =>
  (a.nama.trim() === '' ? 1 : 0) - (b.nama.trim() === '' ? 1 : 0) || a.nama.localeCompare(b.nama, 'ms');

/**
 * Satu baris setiap murid (PRD §4.1 skrin 6), susunan nama. Hanya ulasan bagi kit semasa; murid tanpa ulasan tetap disenaraikan dengan
 * status "belum dijana" supaya guru nampak jurang sebelum mencetak. Lajur bahasa yang kelas tidak pakai digugurkan.
 */
export function binaJadual(
  kelas: Kelas,
  kit: Kit | undefined,
  murid: Murid[],
  ulasan: Ulasan[],
  t: Teks,
  bahasaUi: 'ms' | 'en',
  cfg: EksportConfig = eksportConfig,
): JadualEksport {
  const bahasa = bahasaKelas(kelas.bahasa);
  const lajur = cfg.lajur.filter((l) => (l === 'ms' || l === 'en' ? bahasa.includes(l) : true));
  const ikutMurid = new Map(ulasan.filter((u) => kit && u.kitId === kit.id).map((u) => [u.muridId, u]));
  const sel = (l: Lajur, m: Murid, u: Ulasan | undefined): string => {
    if (l === 'nama') return m.nama.trim();
    if (!u) return l === 'sumber' ? t('eksport.belum') : '';
    // D141: comment + the teacher's own sentence + the class closing line (unchanged text when neither is set).
    if (l === 'ms' || l === 'en') return teksAkhir(kelas, m, u, l);
    if (l === 'band') {
      const b = kit?.band.find((x) => x.kod === u.pilihan.band);
      return b ? (bahasaUi === 'ms' ? b.label_ms : b.label_en) : u.pilihan.band;
    }
    if (l === 'sumber') return labelSumberUlasan(u, t, bahasaUi);
    if (l === 'disunting') return u.disunting ? t('eksport.ya') : '';
    return u.bendera.map((f) => (bahasaUi === 'ms' ? f.mesej_ms : f.mesej_en)).join('; ');
  };
  const susun = [...murid].sort(ikutNama);
  return {
    lajur,
    kepala: lajur.map((l) => t(`eksport.lajur.${l}`)),
    baris: susun.map((m) => lajur.map((l) => sel(l, m, ikutMurid.get(m.id)))),
    muridId: susun.map((m) => m.id),
  };
}

/** Sel yang hamparan boleh baca sebagai formula diawali `'` (OWASP suntikan CSV). */
export function selamatFormula(s: string, cfg: EksportConfig = eksportConfig): string {
  return cfg.awalan_formula.some((a) => s.startsWith(a)) ? `'${s}` : s;
}

/** CSV RFC 4180: petik bila perlu, petikan berganda, baris baharu config, BOM UTF-8 supaya Excel membaca BM/EN dengan betul. */
export function keCsv(j: JadualEksport, cfg: EksportConfig = eksportConfig): string {
  const petik = (s: string) => {
    const v = selamatFormula(s, cfg);
    return /["\r\n]/.test(v) || v.includes(cfg.pemisah_csv) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  const isi = [j.kepala, ...j.baris].map((r) => r.map(petik).join(cfg.pemisah_csv)).join(cfg.baris_baharu) + cfg.baris_baharu;
  return (cfg.bom ? '﻿' : '') + isi;
}

/** Salin semua: TSV (tampal terus ke Excel/Sheets); tab dan baris baharu dalam sel menjadi ruang. */
export function keTsv(j: JadualEksport): string {
  const bersih = (s: string) => s.replace(/[\t\r\n]+/g, ' ').trim();
  return [j.kepala, ...j.baris].map((r) => r.map(bersih).join('\t')).join('\n');
}

/** Salin satu murid: ulasan dalam bahasa kelas, satu perenggan setiap bahasa (D141: dengan ayat guru + ayat penutup, `teksAkhir`). */
export function teksSatuMurid(kelas: Pick<Kelas, 'bahasa' | 'penutup'>, u: Pick<Ulasan, 'teks'>, murid?: Pick<Murid, 'id' | 'ayat_guru'>): string {
  return bahasaKelas(kelas.bahasa)
    .map((b) => teksAkhir(kelas, murid, u, b).trim())
    .filter(Boolean)
    .join('\n\n');
}

/** Nama fail CSV dari config: nama kelas dijadikan slug ASCII, tarikh tempatan YYYY-MM-DD. */
export function namaFail(namaKelas: string, tarikh: Date, cfg: EksportConfig = eksportConfig): string {
  const slug =
    namaKelas
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-') || 'kelas';
  const p = (n: number) => String(n).padStart(2, '0');
  const t = `${tarikh.getFullYear()}-${p(tarikh.getMonth() + 1)}-${p(tarikh.getDate())}`;
  return cfg.nama_fail.replace('{kelas}', slug).replace('{tarikh}', t);
}
