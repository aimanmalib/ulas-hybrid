import { adaPerkataan } from '../kelas/sahkan';
import type { Kelas, Kit, Sumber } from '../kelas/skema';
import { pengesahConfig } from '../pengesah/config';
import { pemerhatianConfig } from '../ulasan/configPemerhatian';
import { aiConfig, kitConfig, kitLalai, padanDilarang } from './config';
import type { ModelDari } from './remoteConfig';
import type { KitAwan } from './skema';

type Dwi<T> = { ms: T; en: T };
type BandKit = Kit['frasa'][string];

const kenaLarang = (x: string, larang: string[]) => larang.some((p) => adaPerkataan(x, p));

/** J5b: frasa awan yang memakai perkataan `larang` dibuang sebelum dipilih (sel kosong jatuh ke templat). */
const potong = (s: string[], larang: string[]) =>
  s
    .map((x) => x.trim())
    .filter((x) => x && !kenaLarang(x, larang))
    .slice(0, aiConfig.variasi.maks);

/**
 * J5b: perkataan yang tidak boleh ada dalam frasa awan satu band. Dakwaan kemajuan sentiasa (tiada data penggal lepas); pujian bila band
 * bermula di bawah `pujian_purata_maks` (murid dengan purata serendah itu boleh menerima frasa band ini).
 */
export function laranganFrasa(band: { julat: [number, number] }): string[] {
  const c = pengesahConfig;
  return band.julat[0] < c.pujian_purata_maks ? [...c.frasa_kemajuan, ...c.pujian_kuat, ...c.pujian_umum] : c.frasa_kemajuan;
}
const ganti = (s: string[], komponen: string) => s.map((x) => x.split(kitConfig.pemegang_komponen).join(komponen));

/** D148: the component name in the phrase's own language (`config/kit.json` `nama_komponen`); a name not listed stays as written. */
export function namaKomponen(nama: string, bahasa: 'ms' | 'en'): string {
  return kitConfig.nama_komponen[bahasa][nama.trim().toLowerCase()] ?? nama;
}

/**
 * D148: a cloud phrase that names the component in the other language (Gemini wrote "For the Menulis component" in English) gets
 * the name in the phrase's own language. Whole words, any case; no lookbehind (Safari before 16.4, PL-61).
 */
function namaDalamBahasa(d: Dwi<string[]>, nama: string): Dwi<string[]> {
  const tukar = (s: string[], bahasa: 'ms' | 'en') => {
    const n = namaKomponen(nama, bahasa);
    if (n === nama) return s;
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${nama.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^\\p{L}\\p{N}])`, 'giu');
    return s.map((x) => x.replace(re, (_m, awal: string) => `${awal}${n}`));
  };
  return { ms: tukar(d.ms, 'ms'), en: tukar(d.en, 'en') };
}

function selTemplat(jenis: 'kekuatan' | 'langkah', band: string, komponen: string): Dwi<string[]> {
  const aras = kitLalai.band_rendah.includes(band) ? 'rendah' : 'tinggi';
  const sel = kitLalai[jenis][aras];
  return { ms: ganti(sel.ms, namaKomponen(komponen, 'ms')), en: ganti(sel.en, namaKomponen(komponen, 'en')) };
}

/** J20: counts model phrases replaced because they matched `frasa_dilarang` (shown on the kit screen). */
interface Kiraan {
  n: number;
}

/**
 * J20: a model phrase that says something a mark cannot show (`frasa_dilarang`) is replaced by the template phrase at the same position
 * of the same band and cell, and counted. Duplicates created by the swap are dropped.
 */
function gantiDilarang(s: string[], templat: string[], kira: Kiraan, dilarang: readonly string[]): string[] {
  const hasil = s.map((x, i) => {
    if (!padanDilarang(x, dilarang)) return x;
    kira.n++;
    return templat.length > 0 ? templat[i % templat.length]! : '';
  });
  return [...new Set(hasil)];
}

/**
 * Sel awan dipakai bila ada sekurang-kurangnya satu frasa dalam KEDUA-DUA bahasa; jika tidak, sel templat (kit sentiasa lengkap).
 * `bmTemplat` (sandaran peranti J7, Nano tiada BM): frasa EN model + BM templat.
 */
function pilih(
  awan: Dwi<string[]> | undefined,
  templat: Dwi<string[]>,
  larang: string[],
  kira: Kiraan,
  dilarang: readonly string[],
  bmTemplat = false,
): Dwi<string[]> {
  if (awan) {
    const ms = bmTemplat ? [] : potong(gantiDilarang(awan.ms, templat.ms, kira, dilarang), larang);
    const en = potong(gantiDilarang(awan.en, templat.en, kira, dilarang), larang);
    if (bmTemplat && en.length > 0) return { ms: templat.ms, en };
    if (ms.length > 0 && en.length > 0) return { ms, en };
  }
  return templat;
}

const kunci = (s: string) => s.trim().toLocaleLowerCase();

/**
 * J11 (D64): ayat setiap kod pemerhatian. Ayat awan dipakai bila kedua-dua bahasa ada dan tiada dakwaan kemajuan atau perkataan larangan
 * (ayat ini boleh jatuh ke murid band mana-mana); jika tidak, ayat templat. `bmTemplat` (sandaran peranti J7) = templat sahaja.
 */
function pemerhatianKit(
  awan: KitAwan['pemerhatian'],
  larang: string[],
  bmTemplat: boolean,
  kira: Kiraan,
  senaraiDilarang: readonly string[],
): NonNullable<Kit['pemerhatian']> {
  return Object.fromEntries(
    pemerhatianConfig.kod.map(({ kod }) => {
      const a = bmTemplat ? undefined : awan?.find((p) => p.kod === kod);
      const dilarang = a ? [a.ms, a.en].filter((x) => padanDilarang(x, senaraiDilarang)).length : 0;
      kira.n += dilarang;
      const sah = a && !dilarang && a.ms.trim() && a.en.trim() && !kenaLarang(a.ms, larang) && !kenaLarang(a.en, larang);
      return [kod, sah ? { ms: a.ms.trim(), en: a.en.trim() } : kitLalai.pemerhatian[kod]!];
    }),
  );
}

/**
 * Ayat kehadiran awan dipakai bila tiada perkataan larangan dalam mana-mana kategori; jika tidak, semua dari templat. J20: kategori yang
 * memakai `frasa_dilarang` diganti ayat templat kategori itu sahaja, dan dikira.
 */
function kehadiranKit(
  hadir: KitAwan['frasa'][number]['kehadiran'] | undefined,
  larang: string[],
  kira: Kiraan,
  dilarang: readonly string[],
): BandKit['kehadiran'] {
  if (!hadir || Object.values(hadir).some((d) => kenaLarang(d.ms, larang) || kenaLarang(d.en, larang))) return kitLalai.kehadiran;
  const kat = ['baik', 'sederhana', 'rendah'] as const;
  return Object.fromEntries(
    kat.map((k) => {
      const n = [hadir[k].ms, hadir[k].en].filter((x) => padanDilarang(x, dilarang)).length;
      kira.n += n;
      return [k, n ? kitLalai.kehadiran[k] : hadir[k]];
    }),
  ) as BandKit['kehadiran'];
}

/** Sel awan untuk satu komponen: padanan kod tepat didahulukan, kemudian kod atau nama tanpa kira huruf/ruang (model menulis nama, D47). */
function cariSel<S extends { komponen: string }>(sel: S[] | undefined, k: { kod: string; nama: string }): S | undefined {
  if (!sel) return undefined;
  const sasaran = new Set([kunci(k.kod), kunci(k.nama)]);
  return sel.find((s) => s.komponen === k.kod) ?? sel.find((s) => sasaran.has(kunci(s.komponen)));
}

export interface Asal {
  sumber: Sumber;
  model: string;
  /** D137: model kit dari Firebase Remote Config atau `config/ai.json` (hanya kit awan yang ditulis selepas Remote Config dicuba). */
  modelDari?: ModelDari;
  /** D137: frasa larangan TAMBAHAN dari Remote Config (tambah sahaja; `frasa_dilarang` config sentiasa dipakai). */
  frasaTambahan?: readonly string[];
}

/**
 * Bina kit simpanan (PRD §4.2) untuk kelas ini. `awan` tiada = kit TEMPLAT penuh (PRD §4.4 sandaran terakhir). Band dan label
 * sentiasa dari `config/kit.json`; band atau komponen yang awan tidak tulis diisi templat; band atau komponen asing diabaikan.
 */
export function binaKit(
  kelas: Pick<Kelas, 'id' | 'komponen'>,
  asal: Asal,
  awan?: KitAwan,
  id: string = globalThis.crypto.randomUUID(),
  bmTemplat = false,
): Kit {
  const frasa: Record<string, BandKit> = {};
  const kira: Kiraan = { n: 0 };
  const tambahan = [...(asal.frasaTambahan ?? [])];
  const dilarang = tambahan.length > 0 ? [...kitConfig.frasa_dilarang, ...tambahan] : kitConfig.frasa_dilarang;
  // J40: next steps of these bands always come from the built-in kit (activities beyond the age kept slipping past the pattern list).
  const terbina = kitConfig.band.map((b) => b.kod).filter((x) => kitConfig.langkah_templat_band.includes(x));
  for (const b of kitConfig.band) {
    const a = awan?.frasa.find((f) => f.band === b.kod);
    const pembuka = kitLalai.pembuka[b.kod] ?? kitLalai.pembuka[kitConfig.band[0]!.kod]!;
    const larang = laranganFrasa(b);
    const sel = (jenis: 'kekuatan' | 'langkah') =>
      Object.fromEntries(
        kelas.komponen.map((k) => {
          const templat = selTemplat(jenis, b.kod, k.nama);
          if (jenis === 'langkah' && terbina.includes(b.kod)) return [k.kod, templat];
          return [k.kod, namaDalamBahasa(pilih(cariSel(a?.[jenis], k), templat, larang, kira, dilarang, bmTemplat), k.nama)];
        }),
      );
    frasa[b.kod] = {
      pembuka: pilih(a?.pembuka, pembuka, larang, kira, dilarang, bmTemplat),
      kekuatan: sel('kekuatan'),
      langkah: sel('langkah'),
      kehadiran: kehadiranKit(a?.kehadiran, larang, kira, dilarang),
    };
  }
  const larangan = [...new Set([...kitLalai.larangan, ...(awan?.larangan ?? []).map((x) => x.trim()).filter(Boolean)])];
  return {
    id,
    kelasId: kelas.id,
    sumber: asal.sumber,
    model: asal.model,
    dicipta: Date.now(),
    band: kitConfig.band.map(({ kod, label_ms, label_en, julat }) => ({ kod, label_ms, label_en, julat })),
    frasa,
    pemerhatian: pemerhatianKit(awan?.pemerhatian, [...pengesahConfig.frasa_kemajuan, ...larangan], bmTemplat, kira, dilarang),
    larangan,
    gaya: kitLalai.gaya,
    ...(kira.n > 0 ? { diganti: kira.n } : {}),
    ...(awan && terbina.length > 0 ? { langkahTerbina: terbina } : {}),
    ...(asal.modelDari ? { modelDari: asal.modelDari } : {}),
    ...(tambahan.length > 0 ? { frasaTambahan: tambahan } : {}),
  };
}
