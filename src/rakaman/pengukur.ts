import { db } from '../kelas/db';
import { binaPenulisKitPeranti } from '../kit/peranti';
import { tulisKitPeranti, type KemajuanPeranti } from '../kit/sandaranPeranti';
import { mainRakaman } from './main';
import type { SesiRakam, DrafRekod, KitRekod } from './perakam';
import type { Rakaman } from './skema';

/**
 * Measurement helpers for J9 (`scripts/ukur-semua.sh`, D60). NOT loaded by the app: the page `e2e/nano/rakam.html` exposes them to the
 * CDP driver `e2e/nano/ukurSemua.ts` inside the Chrome container. Every number comes from the app's own code paths:
 * drafts are replayed through `mainRakaman` (current validator), template mode is `mainRakaman` with no drafts, and the device kit
 * fallback is `tulisKitPeranti` with `binaPenulisKitPeranti` (Firebase AI Logic `ONLY_ON_DEVICE`) and the config time limit.
 */
export interface HasilPengesah {
  murid: number;
  lulus: number;
  /** `sebab_en` (J19h): the English message of the validator flags, so docs/MEASUREMENTS.md can say why each draft was rejected. */
  ditolak: { muridId: string; kod: string[]; sebab_en: string[] }[];
}

const rakamanDari = (sesi: SesiRakam, kit: KitRekod, draf: DrafRekod[]): Rakaman => ({
  versi: 1, sintetik: true, kelas: sesi.kelas.id, versi_prompt: sesi.versi_prompt, kit,
  nano: { tarikh: new Date().toISOString().slice(0, 10), versi_chrome: 'ukur', model: 'ukur', bendera_chrome: [], draf },
});

/** Drafts through the CURRENT validator (same path as the recorded-run replay). Passed = review stays ON_DEVICE. */
export async function semakDraf(sesi: SesiRakam, kit: KitRekod, draf: DrafRekod[]): Promise<HasilPengesah> {
  const h = await mainRakaman(sesi.kelas.id, rakamanDari(sesi, kit, draf));
  if (h.status !== 'siap') throw new Error(`main semula: ${h.status}`);
  const ditolak = h.ulasan.filter((u) => u.sumber !== 'ON_DEVICE')
    .map((u) => ({ muridId: u.muridId, kod: u.bendera.map((b) => b.kod), sebab_en: u.bendera.filter((b) => b.tahap !== 'maklumat').map((b) => b.mesej_en) }));
  return { murid: h.ulasan.length, lulus: h.ulasan.length - ditolak.length, ditolak };
}

/** Template mode for the whole class (no model): wall time of building and saving every review. */
export async function masaTemplat(sesi: SesiRakam, kit: KitRekod): Promise<{ murid: number; masa_ms: number }> {
  const mula = performance.now();
  const h = await mainRakaman(sesi.kelas.id, rakamanDari(sesi, kit, []));
  const masa_ms = Math.round(performance.now() - mula);
  if (h.status !== 'siap') throw new Error(`templat: ${h.status}`);
  return { murid: h.ulasan.length, masa_ms };
}

/** Device kit fallback (J7) with the real built-in model and the config time limit; per-band start times from the progress callback. */
export async function masaKitPeranti(sesi: SesiRakam) {
  const penulis = await binaPenulisKitPeranti();
  if (!penulis) return { ada_penulis: false as const };
  const murid = await db.murid.where('kelasId').equals(sesi.kelas.id).toArray();
  const mula = performance.now();
  const peringkat: (KemajuanPeranti & { mula_ms: number })[] = [];
  const h = await tulisKitPeranti(sesi.kelas, murid, penulis, { kemajuan: (k) => peringkat.push({ ...k, mula_ms: Math.round(performance.now() - mula) }) });
  return { ada_penulis: true as const, siap: h.siap, jumlah: h.jumlah, henti: h.henti ?? null, masa_ms: Math.round(performance.now() - mula), peringkat };
}
