import { adaPerkataan } from '../kelas/sahkan';
import type { Kelas, Kit, Sumber } from '../kelas/skema';
import { pengesahConfig } from '../pengesah/config';
import { pemerhatianConfig } from '../ulasan/configPemerhatian';
import { aiConfig, kitConfig, kitLalai } from './config';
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

function selTemplat(jenis: 'kekuatan' | 'langkah', band: string, komponen: string): Dwi<string[]> {
  const aras = kitLalai.band_rendah.includes(band) ? 'rendah' : 'tinggi';
  const sel = kitLalai[jenis][aras];
  return { ms: ganti(sel.ms, komponen), en: ganti(sel.en, komponen) };
}

/**
 * Sel awan dipakai bila ada sekurang-kurangnya satu frasa dalam KEDUA-DUA bahasa; jika tidak, sel templat (kit sentiasa lengkap).
 * `bmTemplat` (sandaran peranti J7, Nano tiada BM): frasa EN model + BM templat.
 */
function pilih(awan: Dwi<string[]> | undefined, templat: Dwi<string[]>, larang: string[], bmTemplat = false): Dwi<string[]> {
  if (awan) {
    const ms = potong(awan.ms, larang);
    const en = potong(awan.en, larang);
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
function pemerhatianKit(awan: KitAwan['pemerhatian'], larang: string[], bmTemplat: boolean): NonNullable<Kit['pemerhatian']> {
  return Object.fromEntries(
    pemerhatianConfig.kod.map(({ kod }) => {
      const a = bmTemplat ? undefined : awan?.find((p) => p.kod === kod);
      const sah = a && a.ms.trim() && a.en.trim() && !kenaLarang(a.ms, larang) && !kenaLarang(a.en, larang);
      return [kod, sah ? { ms: a.ms.trim(), en: a.en.trim() } : kitLalai.pemerhatian[kod]!];
    }),
  );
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
  for (const b of kitConfig.band) {
    const a = awan?.frasa.find((f) => f.band === b.kod);
    const pembuka = kitLalai.pembuka[b.kod] ?? kitLalai.pembuka[kitConfig.band[0]!.kod]!;
    const larang = laranganFrasa(b);
    const sel = (jenis: 'kekuatan' | 'langkah') =>
      Object.fromEntries(kelas.komponen.map((k) => [k.kod, pilih(cariSel(a?.[jenis], k), selTemplat(jenis, b.kod, k.nama), larang, bmTemplat)]));
    const hadir = a?.kehadiran;
    frasa[b.kod] = {
      pembuka: pilih(a?.pembuka, pembuka, larang, bmTemplat),
      kekuatan: sel('kekuatan'),
      langkah: sel('langkah'),
      kehadiran: hadir && !Object.values(hadir).some((d) => kenaLarang(d.ms, larang) || kenaLarang(d.en, larang)) ? hadir : kitLalai.kehadiran,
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
    pemerhatian: pemerhatianKit(awan?.pemerhatian, [...pengesahConfig.frasa_kemajuan, ...larangan], bmTemplat),
    larangan,
    gaya: kitLalai.gaya,
  };
}
