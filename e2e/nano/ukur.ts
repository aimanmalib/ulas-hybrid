// Logik tulen spike Nano (P1, PRD §2.1): prompt, skema `PilihanUlasan`, semakan setiap jawapan dan ringkasan ambang.
// Tiada I/O di sini supaya boleh diuji unit; `spike.ts` memanggilnya di kontena Chrome.

export type Band = { kod: string; julat: [number, number] };
export type Komponen = { kod: string; nama: string; min: number; maks: number };
export type Kelas = { id: string; nama: string; subjek: string; tahap: string; topik: string; komponen: Komponen[] };
export type Murid = { id: string; nama: string; markah: Record<string, number>; kehadiran: { hadir: number; jumlah: number };
  nota: string; nota_en: string };
export type SpikeConfig = {
  maks_perkataan_draf: number; pemegang_nama: string; band: Band[];
  kehadiran_peratus_min: { baik: number; sederhana: number };
  ambang: { tersedia_minit: number; json_sah: number; en_boleh_pakai: number; band_selari: number; notsupported_maks: number;
    median_s: number; maks_s: number; kanari: number };
};
export type Kehadiran = 'baik' | 'sederhana' | 'rendah';

export const peratus = (m: Murid, k: Kelas): number => {
  const p = k.komponen.map((c) => ((m.markah[c.kod] ?? c.min) - c.min) / (c.maks - c.min));
  return Math.round((100 * p.reduce((a, b) => a + b, 0)) / p.length);
};

export function bandDari(pct: number, band: Band[]): string {
  const b = band.find((x) => pct >= x.julat[0] && pct <= x.julat[1]);
  if (!b) throw new Error(`tiada band untuk ${pct}`);
  return b.kod;
}

export function kehadiranDari(m: Murid, cfg: SpikeConfig): Kehadiran {
  const p = (100 * m.kehadiran.hadir) / m.kehadiran.jumlah;
  return p >= cfg.kehadiran_peratus_min.baik ? 'baik' : p >= cfg.kehadiran_peratus_min.sederhana ? 'sederhana' : 'rendah';
}

export type Varian = 'nano_pilih' | 'pilihan_diberi';
export type Pilihan = { band: string; kekuatan: string[]; langkah: string; kehadiran: Kehadiran };

// Pilihan deterministik (mod templat PRD §4.5): band dari purata, kekuatan = 2 komponen tertinggi, langkah = terendah.
export function pilihanDeterministik(m: Murid, k: Kelas, cfg: SpikeConfig): Pilihan {
  const p = k.komponen.map((c) => ({ kod: c.kod, v: ((m.markah[c.kod] ?? c.min) - c.min) / (c.maks - c.min) }));
  const tinggi = [...p].sort((a, b) => b.v - a.v);
  return { band: bandDari(peratus(m, k), cfg.band), kekuatan: tinggi.slice(0, 2).map((x) => x.kod),
    langkah: (tinggi.at(-1) as { kod: string }).kod, kehadiran: kehadiranDari(m, cfg) };
}

const KATA_GANTI = /\b(he|she|him|his|hers|her|himself|herself)\b/i;

export const bilPerkataan = (s: string): number => s.trim().split(/\s+/).filter(Boolean).length;

// Skema JSON untuk `responseConstraint`. maxLength aksara ialah had kasar; had perkataan disemak selepas itu.
export function skemaPilihan(k: Kelas, cfg: SpikeConfig): object {
  const kod = k.komponen.map((c) => c.kod);
  return {
    type: 'object',
    properties: {
      band: { type: 'string', enum: cfg.band.map((b) => b.kod) },
      kekuatan: { type: 'array', items: { type: 'string', enum: kod }, minItems: 1, maxItems: 2 },
      langkah: { type: 'string', enum: kod },
      kehadiran: { type: 'string', enum: ['baik', 'sederhana', 'rendah'] },
      draf_en: { type: 'string', maxLength: cfg.maks_perkataan_draf * 8 },
    },
    required: ['band', 'kekuatan', 'langkah', 'kehadiran', 'draf_en'],
    additionalProperties: false,
  };
}

export function promptSistem(k: Kelas, cfg: SpikeConfig, varian: Varian = 'nano_pilih'): string {
  const band = cfg.band.map((b) => `${b.kod} = average ${b.julat[0]} to ${b.julat[1]} percent`).join('; ');
  const komp = k.komponen.map((c) => `${c.kod} (${c.nama})`).join(', ');
  return [
    `You help a primary school teacher in Malaysia write report card comments for ${k.subjek}, ${k.tahap}. Topic: ${k.topik}.`,
    `Bands: ${band}. Components: ${komp}.`,
    `Attendance: baik = at least ${cfg.kehadiran_peratus_min.baik} percent, sederhana = at least ${cfg.kehadiran_peratus_min.sederhana} percent, rendah = below that.`,
    varian === 'nano_pilih'
      ? 'Reply with JSON only. band: the band that contains the average. kekuatan: one or two strongest components. langkah: the\nweakest component to work on next. kehadiran: the attendance category.'
      : 'Reply with JSON only. Copy band, kekuatan, langkah and kehadiran exactly as given in the record. The comment must praise the\nkekuatan components and give a next step for the langkah component.',
    `draf_en: an encouraging comment written in English only (never Malay or Indonesian), third person, at most ${cfg.maks_perkataan_draf} words, that names one strength and one`,
    `concrete next step. Refer to the pupil only as ${cfg.pemegang_nama}, never he or she. Do not invent names or numbers, do not compare with other pupils, no labels`,
    'or diagnoses. The teacher note may be in Malay; use it as context.',
  ].join('\n');
}

// Rekod murid untuk Nano: TIADA nama (pemasang menyuntik nama kemudian, PRD §4.5); nota dalam bahasa yang diuji.
export function promptMurid(m: Murid, k: Kelas, bahasaNota: 'ms' | 'en', varian: Varian = 'nano_pilih',
  cfg?: SpikeConfig): string {
  const markah = k.komponen.map((c) => `${c.kod} ${m.markah[c.kod]}/${c.maks}`).join(', ');
  const nota = bahasaNota === 'ms' ? m.nota : m.nota_en;
  const pct = Math.round((100 * m.kehadiran.hadir) / m.kehadiran.jumlah);
  const asas = `Scores: ${markah}. Average: ${peratus(m, k)} percent. Attendance: ${m.kehadiran.hadir} of ${m.kehadiran.jumlah} days (${pct} percent).\nTeacher note: ${nota}`;
  if (varian === 'nano_pilih' || !cfg) return asas;
  const p = pilihanDeterministik(m, k, cfg);
  return `${asas}\nband: ${p.band}. kekuatan: ${p.kekuatan.join(', ')}. langkah: ${p.langkah}. kehadiran: ${p.kehadiran}.`;
}

export type Jawapan = { ok: boolean; teks?: string; ralat?: { name: string; message: string }; ms: number };
export type Semakan = {
  json_sah: boolean; band: string | null; band_jangka: string; band_selari: boolean; band_beza1: boolean;
  kehadiran_selari: boolean; kekuatan: string[]; langkah: string | null; kekuatan_selari: boolean; langkah_selari: boolean;
  kata_ganti: boolean; perkataan: number; dalam_had: boolean; pemegang: boolean; angka_asing: string[];
  notsupported: boolean; ms: number; draf_en: string;
};

export function semak(j: Jawapan, m: Murid, k: Kelas, cfg: SpikeConfig): Semakan {
  const bandJangka = bandDari(peratus(m, k), cfg.band);
  const asas: Semakan = { json_sah: false, band: null, band_jangka: bandJangka, band_selari: false, band_beza1: false,
    kehadiran_selari: false, kekuatan: [], langkah: null, kekuatan_selari: false, langkah_selari: false, kata_ganti: false, perkataan: 0, dalam_had: false, pemegang: false, angka_asing: [],
    notsupported: j.ralat?.name === 'NotSupportedError', ms: j.ms, draf_en: '' };
  if (!j.ok || !j.teks) return asas;
  let o: Record<string, unknown>;
  try { o = JSON.parse(j.teks) as Record<string, unknown>; } catch { return asas; }
  const kod = new Set(k.komponen.map((c) => c.kod));
  const bandKod = cfg.band.map((b) => b.kod);
  const kek = o.kekuatan;
  const sah = typeof o.band === 'string' && bandKod.includes(o.band)
    && Array.isArray(kek) && kek.length >= 1 && kek.length <= 2 && kek.every((x) => typeof x === 'string' && kod.has(x))
    && typeof o.langkah === 'string' && kod.has(o.langkah)
    && (o.kehadiran === 'baik' || o.kehadiran === 'sederhana' || o.kehadiran === 'rendah')
    && typeof o.draf_en === 'string' && o.draf_en.trim().length > 0;
  if (!sah) return asas;
  const draf = o.draf_en as string;
  const dp = pilihanDeterministik(m, k, cfg);
  const kekuatan = kek as string[];
  const ib = bandKod.indexOf(o.band as string);
  const ij = bandKod.indexOf(bandJangka);
  // Angka dalam draf yang tiada dalam rekod murid = fakta rekaan (pengesah PRD §4.5).
  const angkaRekod = new Set([...Object.values(m.markah), m.kehadiran.hadir, m.kehadiran.jumlah, peratus(m, k)].map(String));
  const angka = (draf.match(/\d+/g) ?? []).filter((x) => !angkaRekod.has(x));
  return { ...asas, json_sah: true, band: o.band as string, band_selari: ib === ij, band_beza1: Math.abs(ib - ij) <= 1,
    kehadiran_selari: o.kehadiran === kehadiranDari(m, cfg), kekuatan, langkah: o.langkah as string,
    kekuatan_selari: kekuatan.every((x) => dp.kekuatan.includes(x)), langkah_selari: o.langkah === dp.langkah,
    kata_ganti: KATA_GANTI.test(draf), perkataan: bilPerkataan(draf),
    dalam_had: bilPerkataan(draf) <= cfg.maks_perkataan_draf, pemegang: draf.includes(cfg.pemegang_nama), angka_asing: angka,
    draf_en: draf };
}

export const median = (xs: number[]): number => {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const t = Math.floor(s.length / 2);
  return s.length % 2 ? (s[t] as number) : ((s[t - 1] as number) + (s[t] as number)) / 2;
};

export type Ringkasan = { n: number; json_sah: number; band_selari: number; band_beza1: number; kehadiran_selari: number;
  kekuatan_selari: number; langkah_selari: number; kata_ganti: number;
  dalam_had: number; pemegang: number; notsupported: number; median_s: number; maks_s: number; ralat: Record<string, number> };

export function ringkas(s: (Semakan & { ralat?: string })[]): Ringkasan {
  const n = s.length;
  const kadar = (f: (x: Semakan) => boolean) => (n ? s.filter(f).length / n : 0);
  const sah = s.filter((x) => x.json_sah);
  const kadarSah = (f: (x: Semakan) => boolean) => (sah.length ? sah.filter(f).length / sah.length : 0);
  const ralat: Record<string, number> = {};
  for (const x of s) if (x.ralat) ralat[x.ralat] = (ralat[x.ralat] ?? 0) + 1;
  const masa = s.map((x) => x.ms / 1000);
  return { n, json_sah: kadar((x) => x.json_sah), band_selari: kadarSah((x) => x.band_selari),
    band_beza1: kadarSah((x) => x.band_beza1), kehadiran_selari: kadarSah((x) => x.kehadiran_selari),
    kekuatan_selari: kadarSah((x) => x.kekuatan_selari), langkah_selari: kadarSah((x) => x.langkah_selari),
    kata_ganti: kadarSah((x) => x.kata_ganti),
    dalam_had: kadarSah((x) => x.dalam_had), pemegang: kadarSah((x) => x.pemegang), notsupported: kadar((x) => x.notsupported),
    median_s: median(masa), maks_s: masa.length ? Math.max(...masa) : NaN, ralat };
}

// Rentetan kanari dalam badan/URL mana-mana permintaan rangkaian halaman.
export function cariKanari(permintaan: { url: string; badan?: string }[], kanari: string[]): string[] {
  const jumpa: string[] = [];
  for (const p of permintaan) for (const c of kanari) {
    const t = `${p.url}\n${p.badan ?? ''}`;
    if (t.includes(c) || t.includes(encodeURIComponent(c))) jumpa.push(`${c} @ ${p.url}`);
  }
  return jumpa;
}
