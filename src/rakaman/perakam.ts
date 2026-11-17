import { ikutNama } from '../kelas/guna';
import type { Kelas, Kit, Murid } from '../kelas/skema';
import { db } from '../kelas/db';
import { muatContoh } from '../kelas/repo';
import { huraiKit } from '../kit/skema';
import { binaKit } from '../kit/templat';
import { kiraPilihan } from '../templat/pilihan';
import { promptNota, promptSistemPemerhatian, skemaPemerhatian } from '../ulasan/pemerhatian';
import { binaPenulisPeranti, type PenulisPeranti } from '../ulasan/peranti';
import { promptMurid, promptSistem } from '../ulasan/prompt';
import { skemaPilihanUlasan } from '../ulasan/skema';
import type { Rakaman } from './skema';
import { cincang, versiPrompt } from './versi';

/**
 * Perakam J3h (D59). TIDAK dimuat oleh aplikasi: halaman `e2e/nano/rakam.html` dalam kontena Chrome (`deploy/chrome/rakam.sh`)
 * memanggilnya melalui CDP. Laluan Nano SAMA dengan baris gilir aplikasi: `promptSistem` + `skemaPilihanUlasan` + `binaPenulisPeranti`
 * (Firebase AI Logic `ONLY_ON_DEVICE`) dan `promptMurid` atas pilihan `kiraPilihan`. Kit = teks awan yang dirakam
 * (`scripts/rakam-kit.ts`) dibina `binaKit` seperti `mainRakaman`, jadi `versi_prompt` yang ditulis sama dengan yang main semula kira.
 */
export type KitRekod = Rakaman['kit'];
export type DrafRekod = Rakaman['nano']['draf'][number];
export type Kilang = (sistem: string, skema: Record<string, unknown>) => Promise<PenulisPeranti | null>;

export interface SesiRakam {
  kelas: Kelas;
  kit: Kit;
  versi_prompt: Rakaman['versi_prompt'];
  /** Murid ikut tertib baris gilir yang ada pilihan (markah lengkap); rekod prompt sudah dibina. */
  murid: { id: string; rekod: string }[];
  penulis: PenulisPeranti;
}

export async function sediakanRakam(namaContoh: string, rekodKit: KitRekod, kilang: Kilang = binaPenulisPeranti): Promise<SesiRakam> {
  const kelas = await muatContoh(namaContoh);
  const awan = huraiKit(rekodKit.teks);
  if (!awan) throw new Error(`kit rakaman tidak sah untuk ${namaContoh}`);
  const kit = binaKit(kelas, { sumber: 'IN_CLOUD', model: rekodKit.model }, awan);
  const penulis = await kilang(promptSistem(kelas, kit), skemaPilihanUlasan(kelas, kit.band));
  if (!penulis) throw new Error('penulis peranti tiada (LanguageModel atau konfigurasi Firebase)');
  const tertib: Murid[] = (await db.murid.where('kelasId').equals(kelas.id).toArray()).sort(ikutNama);
  const murid = tertib.flatMap((m) => {
    const pilihan = kiraPilihan(m, kelas, kit.band);
    return pilihan ? [{ id: m.id, rekod: promptMurid(m, kelas, kit, pilihan) }] : [];
  });
  return { kelas, kit, versi_prompt: versiPrompt(kelas, kit), murid, penulis };
}

/** Satu draf mentah (`tulis()`), dengan masa dinding. Ralat dilempar: pemanggil merekodnya dan tidak menulis draf palsu. */
export async function tulisDraf(sesi: SesiRakam, i: number): Promise<DrafRekod> {
  const m = sesi.murid[i];
  if (!m) throw new Error(`murid ke-${i} tiada`);
  const mula = performance.now();
  const teks = await sesi.penulis.tulis(m.rekod);
  return { muridId: m.id, teks, masa_ms: Math.round(performance.now() - mula) };
}

/** J11 (D64): sesi perakam pengelas nota untuk satu kelas contoh. Laluan sama dengan baris gilir (`binaPengelas`): prompt + skema pemerhatian. */
export interface SesiPemerhatian {
  kelasId: string;
  versi_prompt: string;
  murid: { id: string; nota: string }[];
  penulis: PenulisPeranti;
}

export async function sediakanPemerhatian(namaContoh: string, kilang: Kilang = binaPenulisPeranti): Promise<SesiPemerhatian> {
  const kelas = await muatContoh(namaContoh);
  const penulis = await kilang(promptSistemPemerhatian(), skemaPemerhatian());
  if (!penulis) throw new Error('penulis peranti tiada (LanguageModel atau konfigurasi Firebase)');
  const murid = (await db.murid.where('kelasId').equals(kelas.id).toArray()).sort(ikutNama).filter((m) => m.nota.trim());
  return { kelasId: kelas.id, versi_prompt: cincang(promptSistemPemerhatian()), murid: murid.map((m) => ({ id: m.id, nota: m.nota })), penulis };
}

/** Satu jawapan MENTAH pengelas untuk murid ke-i (bernota). Ralat dilempar; pemanggil merekodnya. */
export async function kelasNota(sesi: SesiPemerhatian, i: number): Promise<{ muridId: string; teks: string; masa_ms: number }> {
  const m = sesi.murid[i];
  if (!m) throw new Error(`murid ke-${i} tiada`);
  const mula = performance.now();
  const teks = await sesi.penulis.tulis(promptNota(m.nota));
  return { muridId: m.id, teks, masa_ms: Math.round(performance.now() - mula) };
}
