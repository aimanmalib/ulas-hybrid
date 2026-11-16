import type { Kelas, Kit, Sumber } from '../kelas/skema';
import { aiConfig, kitConfig, kitLalai } from './config';
import type { KitAwan } from './skema';

type Dwi<T> = { ms: T; en: T };
type BandKit = Kit['frasa'][string];

const potong = (s: string[]) => s.map((x) => x.trim()).filter(Boolean).slice(0, aiConfig.variasi.maks);
const ganti = (s: string[], komponen: string) => s.map((x) => x.split(kitConfig.pemegang_komponen).join(komponen));

function selTemplat(jenis: 'kekuatan' | 'langkah', band: string, komponen: string): Dwi<string[]> {
  const aras = kitLalai.band_rendah.includes(band) ? 'rendah' : 'tinggi';
  const sel = kitLalai[jenis][aras];
  return { ms: ganti(sel.ms, komponen), en: ganti(sel.en, komponen) };
}

/** Sel awan dipakai bila ada sekurang-kurangnya satu frasa dalam KEDUA-DUA bahasa; jika tidak, sel templat (kit sentiasa lengkap). */
function pilih(awan: Dwi<string[]> | undefined, templat: Dwi<string[]>): Dwi<string[]> {
  if (awan) {
    const ms = potong(awan.ms);
    const en = potong(awan.en);
    if (ms.length > 0 && en.length > 0) return { ms, en };
  }
  return templat;
}

const kunci = (s: string) => s.trim().toLocaleLowerCase();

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
export function binaKit(kelas: Pick<Kelas, 'id' | 'komponen'>, asal: Asal, awan?: KitAwan, id: string = globalThis.crypto.randomUUID()): Kit {
  const frasa: Record<string, BandKit> = {};
  for (const b of kitConfig.band) {
    const a = awan?.frasa.find((f) => f.band === b.kod);
    const pembuka = kitLalai.pembuka[b.kod] ?? kitLalai.pembuka[kitConfig.band[0]!.kod]!;
    const sel = (jenis: 'kekuatan' | 'langkah') =>
      Object.fromEntries(kelas.komponen.map((k) => [k.kod, pilih(cariSel(a?.[jenis], k), selTemplat(jenis, b.kod, k.nama))]));
    frasa[b.kod] = {
      pembuka: pilih(a?.pembuka, pembuka),
      kekuatan: sel('kekuatan'),
      langkah: sel('langkah'),
      kehadiran: a?.kehadiran ?? kitLalai.kehadiran,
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
    larangan,
    gaya: kitLalai.gaya,
  };
}
