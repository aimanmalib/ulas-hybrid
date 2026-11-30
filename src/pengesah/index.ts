/**
 * Validator: code checks every on-device draft before the teacher sees it. The app computes the band from the marks; a draft
 * whose band is more than one band away is rejected and the computed band always wins. Each draft is also checked for Malay or
 * non-Latin words in English text, gendered pronouns, strong praise in the two lowest bands, when no component mark reaches the
 * upper half of the bands, or for a very low class average,
 * absolute claims such as "native speaker" or "perfect" in any band, kit patterns a mark cannot show (`frasa_dilarang` in `config/kit.json`), component codes, banned words from the kit, another pupil's name, numbers that are not in the record, attendance wording that
 * contradicts the record, words copied from a non-English teacher note, progress claims with no data, and the same opener for
 * too many pupils in a row. Thresholds and word lists are in `config/pengesah.json`; every reason has Malay and English text.
 * A rejected draft is replaced by the kit text and the reason is shown. Comments below are in Malay ("pengesah" = validator).
 */
import { appConfig, corakConfig } from '../config';
import { terjemah, type KunciTeks } from '../i18n';
import { adaPerkataan, bentukNama } from '../kelas/sahkan';
import { kitConfig, padanDilarang } from '../kit/config';
import type { Bendera, KategoriKehadiran, Kelas, Kit, Murid, Pilihan } from '../kelas/skema';
import { bandDari, kategoriKehadiran } from '../templat/pilihan';
import { ulasanConfig } from '../ulasan/config';
import { pengesahConfig, type PengesahConfig } from './config';

/** Konteks satu murid untuk pengesah. `namaLain` = nama murid lain dalam kelas (bukan murid ini). */
export interface KonteksSemak {
  kelas: Pick<Kelas, 'komponen' | 'panjang' | 'bahasa' | 'tahap' | 'penggal'>;
  kit: Pick<Kit, 'band' | 'larangan' | 'frasaTambahan'>;
  murid: Pick<Murid, 'nama' | 'markah' | 'kehadiran' | 'nota'>;
  namaLain: string[];
  purata: number;
  /** J5d: frasa pembuka teks EN murid sebelum ini dalam tertib nama (terdekat di hujung); tiada = tiada semakan larian. */
  pembukaSebelum?: string[];
}

export type SebabDraf =
  | 'kosong'
  | 'bahasa_campur'
  | 'aksara_bukan_latin'
  | 'kata_ganti'
  | 'pujian_kuat'
  | 'dakwaan_mutlak'
  | 'frasa_dilarang'
  | 'kod_komponen'
  | 'larangan'
  | 'nama_lain'
  | 'angka_asing'
  | 'pilihan_tidak_disalin'
  | 'kehadiran_tidak_disalin'
  | 'kehadiran_bercanggah'
  | 'band_jauh'
  | 'nota_bukan_en'
  | 'kemajuan_tanpa_data'
  | 'pujian_purata_rendah'
  | 'pembuka_berulang'
  | 'tanpa_nama';

/** Bendera dengan mesej BM dan EN dari fail bahasa (CLAUDE.md: teks hanya dalam ms.json + en.json). */
type Nilai = Record<string, string | number>;
export function bendera(kod: string, tahap: Bendera['tahap'], nilai?: Nilai | ((b: 'ms' | 'en') => Nilai)): Bendera {
  const kunci = `pengesah.${kod}` as KunciTeks;
  const n = (b: 'ms' | 'en') => (typeof nilai === 'function' ? nilai(b) : nilai);
  return { kod, tahap, mesej_ms: terjemah('ms', kunci, n('ms')), mesej_en: terjemah('en', kunci, n('en')) };
}

const kiraPerkataan = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function cariPerkataan(teks: string, senarai: readonly string[]): string | null {
  return senarai.find((p) => adaPerkataan(teks, p)) ?? null;
}

/** Nama murid lain yang disebut (nama penuh atau nama diri), atau null. Bentuk yang sama dengan nama murid ini diabaikan. */
export function namaLainDisebut(teks: string, k: Pick<KonteksSemak, 'murid' | 'namaLain'>): string | null {
  const sendiri = new Set(bentukNama(k.murid.nama).map((b) => b.toLowerCase()));
  for (const nama of k.namaLain) {
    const bentuk = bentukNama(nama).filter((b) => b.length >= corakConfig.nama_min_aksara && !sendiri.has(b.toLowerCase()));
    if (bentuk.some((b) => adaPerkataan(teks, b))) return nama.trim();
  }
  return null;
}

/** Angka dalam teks yang tiada dalam rekod murid atau konteks kelas (D34: Nano kadang-kadang mereka angka). Angka dalam kod (TP4) tidak dikira. */
export function angkaAsing(teks: string, k: KonteksSemak): string[] {
  const dibenar = new Set<number>([k.purata]);
  for (const c of k.kelas.komponen) {
    dibenar.add(c.min).add(c.maks);
    const m = k.murid.markah[c.kod];
    if (typeof m === 'number') dibenar.add(m);
  }
  const h = k.murid.kehadiran;
  if (h && 'peratus' in h) dibenar.add(Math.round(h.peratus)).add(h.peratus);
  if (h && 'hadir' in h) dibenar.add(h.hadir).add(h.jumlah).add(Math.round((100 * h.hadir) / h.jumlah));
  for (const s of [k.kelas.tahap, k.kelas.penggal, k.murid.nota]) for (const n of s.match(/\d+(?:\.\d+)?/g) ?? []) dibenar.add(Number(n));
  // Tanpa lookbehind (Safari sebelum 16.4 gagal memuat skrip yang memakainya, D140): awalan ditangkap, nombor = kumpulan 2.
  const jumpa = [...teks.matchAll(/(^|[^\p{L}\d.])(\d+(?:\.\d+)?)(?![\p{L}\d])/gu)].map((m) => m[2] ?? '');
  return [...new Set(jumpa.filter((n) => !dibenar.has(Number(n))))];
}

/** Frasa kehadiran dalam teks yang tidak sepadan dengan kategori murid (null = tiada rekod: semua frasa bercanggah), atau null. */
export function frasaKehadiranBercanggah(teks: string, kategori: KategoriKehadiran | null, cfg: PengesahConfig = pengesahConfig): string | null {
  for (const [kat, senarai] of Object.entries(cfg.frasa_kehadiran)) {
    if (kat === kategori) continue;
    const f = cariPerkataan(teks, senarai);
    if (f) return f;
  }
  return null;
}

/** J19: true when an English text mentions attendance at all (a word from `kata_kehadiran` or any attendance phrase). */
export const sebutKehadiran = (teks: string, cfg: PengesahConfig = pengesahConfig): boolean =>
  cariPerkataan(teks, [...cfg.kata_kehadiran, ...Object.values(cfg.frasa_kehadiran).flat()]) !== null;

/**
 * J5a: perkataan nota guru yang bukan English. Senarai datang dari nota murid itu sendiri (bukan kamus): nota yang mengandungi penanda
 * BM (`nota_penanda_bm` atau `perkataan_bm`) menyumbang setiap perkataannya yang cukup panjang. Nota English = senarai kosong.
 */
export function perkataanNotaBukanEn(nota: string, cfg: PengesahConfig = pengesahConfig): string[] {
  const kata = nota.toLocaleLowerCase().match(/\p{L}+/gu) ?? [];
  const penanda = new Set([...cfg.nota_penanda_bm, ...cfg.perkataan_bm].map((x) => x.toLocaleLowerCase()));
  if (!kata.some((k) => penanda.has(k))) return [];
  return [...new Set(kata.filter((k) => k.length >= cfg.nota_min_aksara))];
}

/**
 * J26: strong praise ("excels", "strong") also needs at least one component mark in the upper half of the kit bands. A pupil whose
 * best component sits in the lower half (Speaking 53/100 is TP3 of six bands) gets no strong praise even when the average band is
 * not one of the two lowest. The half comes from the kit band list, so no new threshold is added.
 */
export function komponenTerbaikBawah(k: { kelas: Pick<Kelas, 'komponen'>; kit: Pick<Kit, 'band'>; murid: Pick<Murid, 'markah'> }): boolean {
  const band = k.kit.band;
  const indeks = k.kelas.komponen.flatMap((c) => {
    const v = k.murid.markah[c.kod];
    return typeof v === 'number' && c.maks > 0 ? [band.findIndex((b) => b.kod === bandDari(Math.round((100 * v) / c.maks), band))] : [];
  });
  return band.length > 0 && indeks.length > 0 && Math.max(...indeks) < Math.floor(band.length / 2);
}

/** J5b: dakwaan kemajuan yang tidak berasas: teks menyebutnya tetapi nota guru tidak (tiada data penggal lepas dalam rekod). */
export const kemajuanTanpaData = (teks: string, nota: string, cfg: PengesahConfig = pengesahConfig): string | null =>
  cariPerkataan(nota, cfg.frasa_kemajuan) ? null : cariPerkataan(teks, cfg.frasa_kemajuan);

/** J5d: frasa pembuka teks (perkataan pertama, nama diganti `#`, huruf kecil) untuk mengesan murid berturut yang bermula sama. */
export function frasaPembuka(teks: string, nama: string, cfg: PengesahConfig = pengesahConfig): string {
  const t = nama ? teks.split(nama).join(' # ') : teks;
  return (t.toLocaleLowerCase().match(/[\p{L}\p{N}#']+/gu) ?? []).slice(0, cfg.pembuka_perkataan).join(' ');
}

/** J5d: true bila `pembuka_berturut_maks` murid terdekat sebelum ini semuanya bermula dengan frasa yang sama. */
export function pembukaBerulang(pembuka: string, sebelum: string[] | undefined, cfg: PengesahConfig = pengesahConfig): boolean {
  const n = cfg.pembuka_berturut_maks;
  return !!pembuka && !!sebelum && sebelum.length >= n && sebelum.slice(-n).every((s) => s === pembuka);
}

/**
 * Semak draf EN Nano (PRD §4.5, D34). Senarai kosong = draf boleh dipakai; jika tidak, teks EN diambil dari bank frasa kit.
 * Draf masih memakai pemegang nama (Nano tidak pernah melihat nama), jadi semakan nama lain dibuat atas draf mentah.
 */
export function semakDraf(draf: string, bandKod: string, k: KonteksSemak, cfg: PengesahConfig = pengesahConfig): SebabDraf[] {
  const t = draf.trim();
  if (!t) return ['kosong'];
  const sebab: SebabDraf[] = [];
  if (cariPerkataan(t, cfg.perkataan_bm)) sebab.push('bahasa_campur');
  if (new RegExp(`[^\\P{L}\\p{Script=${cfg.skrip_huruf}}]`, 'u').test(t)) sebab.push('aksara_bukan_latin');
  if (cariPerkataan(t, cfg.kata_ganti)) sebab.push('kata_ganti');
  const iBand = k.kit.band.findIndex((b) => b.kod === bandKod);
  if (((iBand >= 0 && iBand < cfg.band_rendah_bilangan) || komponenTerbaikBawah(k)) && cariPerkataan(t, cfg.pujian_kuat)) sebab.push('pujian_kuat');
  if (cariPerkataan(t, cfg.dakwaan_mutlak)) sebab.push('dakwaan_mutlak');
  // J20: the same kit patterns (behaviour, motor skills, events, school roles, peers) that no mark can show.
  // D137: plus the kit's add-only extra patterns from Remote Config (absent = config only).
  if (padanDilarang(t, k.kit.frasaTambahan?.length ? [...kitConfig.frasa_dilarang, ...k.kit.frasaTambahan] : undefined)) sebab.push('frasa_dilarang');
  if (k.kelas.komponen.some((c) => new RegExp(`(?:^|[^\\p{L}\\p{N}])${c.kod.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u').test(t)))
    sebab.push('kod_komponen');
  if (cariPerkataan(t, k.kit.larangan)) sebab.push('larangan');
  if (namaLainDisebut(t, k)) sebab.push('nama_lain');
  if (angkaAsing(t, k).length > 0) sebab.push('angka_asing');
  if (frasaKehadiranBercanggah(t, kategoriKehadiran(k.murid), cfg)) sebab.push('kehadiran_bercanggah');
  if (cariPerkataan(t, perkataanNotaBukanEn(k.murid.nota, cfg))) sebab.push('nota_bukan_en');
  if (kemajuanTanpaData(t, k.murid.nota, cfg)) sebab.push('kemajuan_tanpa_data');
  if (k.purata < cfg.pujian_purata_maks && cariPerkataan(t, [...cfg.pujian_kuat, ...cfg.pujian_umum])) sebab.push('pujian_purata_rendah');
  if (pembukaBerulang(frasaPembuka(t, ulasanConfig.pemegang_nama_draf, cfg), k.pembukaSebelum, cfg)) sebab.push('pembuka_berulang');
  return sebab;
}

/**
 * Semak salinan pilihan Nano lawan pilihan dikira aplikasi (D34: aplikasi memilih, Nano menyalin). Band berbeza dalam toleransi =
 * amaran; lebih = ralat. Band markah SENTIASA dipakai (tindih). Komponen tidak disalin, atau kehadiran berbeza daripada julat config
 * (PRD §4.5), = draf tidak boleh dipercayai dan ditolak.
 */
export function semakSalinan(salinan: Pilihan, dikira: Pilihan, band: Kit['band'], cfg: PengesahConfig = pengesahConfig): { bendera: Bendera[]; tolak: SebabDraf[] } {
  const i = (kod: string) => band.findIndex((b) => b.kod === kod);
  const beza = Math.abs(i(salinan.band) - i(dikira.band));
  const hasil: { bendera: Bendera[]; tolak: SebabDraf[] } = { bendera: [], tolak: [] };
  if (beza > cfg.band_toleransi) {
    hasil.bendera.push(bendera('band_jauh', 'ralat', { nano: salinan.band, markah: dikira.band }));
    hasil.tolak.push('band_jauh');
  } else if (beza > 0) hasil.bendera.push(bendera('band_beza', 'amaran', { nano: salinan.band, markah: dikira.band }));
  const sama = (a: string[], b: string[]) => a.length === b.length && a.every((x, j) => x === b[j]);
  if (!sama(salinan.kekuatan, dikira.kekuatan) || salinan.langkah !== dikira.langkah) hasil.tolak.push('pilihan_tidak_disalin');
  if (salinan.kehadiran !== dikira.kehadiran) hasil.tolak.push('kehadiran_tidak_disalin');
  return hasil;
}

/** Semak teks akhir satu bahasa (dari Nano, kit, atau suntingan guru): kosong, larangan, nama murid lain, panjang. */
export function semakTeks(teks: string, bahasa: 'ms' | 'en', k: KonteksSemak, cfg: PengesahConfig = pengesahConfig): Bendera[] {
  const b: Bendera[] = [];
  const nilai = { bahasa: bahasa.toUpperCase() };
  if (!teks.trim()) return [bendera('teks_kosong', 'ralat', nilai)];
  const larangan = cariPerkataan(teks, k.kit.larangan);
  if (larangan) b.push(bendera('larangan', 'ralat', { ...nilai, perkataan: larangan }));
  const lain = namaLainDisebut(teks, k);
  if (lain) b.push(bendera('nama_lain', 'ralat', { ...nilai, nama: lain }));
  const j = appConfig.panjang_ulasan[k.kelas.panjang];
  const n = kiraPerkataan(teks);
  const min = Math.floor(j.min_perkataan * (1 - cfg.panjang_toleransi));
  const maks = Math.ceil(j.maks_perkataan * (1 + cfg.panjang_toleransi));
  if (n < min || n > maks) b.push(bendera('panjang', 'amaran', { ...nilai, n, min: j.min_perkataan, maks: j.maks_perkataan }));
  return b;
}

/** Bahasa yang guru minta untuk kelas ini (PRD §4.1 skrin 3). */
export const bahasaKelas = (b: Kelas['bahasa']): ('ms' | 'en')[] => (b === 'both' ? ['ms', 'en'] : [b]);
