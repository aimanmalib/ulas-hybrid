/**
 * Outbound gate: the ONLY code path from Ulas to the cloud (Firebase AI Logic, `PREFER_IN_CLOUD` and `PREFER_ON_DEVICE` calls).
 * Every request is (1) parsed against a strict zod schema that has no pupil fields, (2) scanned for any pupil name in the class,
 * MyKad-style numbers, Malaysian phone numbers and email addresses, (3) size-limited and written to the "What leaves the device" log,
 * and only then (4) sent. `pasangPengawalFetch` adds a second layer: a `fetch` guard that refuses any model `generateContent`
 * request whose body is not exactly a request this gate approved. The same guard lets the Firebase Installations and Remote Config
 * requests made at "Write kit" through (D137, `src/kit/remoteConfig.ts`) and writes each one to the log with its body (tokens hidden), so
 * the teacher sees them too. Comments below are in Malay ("keluar" = outbound).
 */
import { keluarConfig } from '../config';
import type * as Log from './log';
import type { z } from 'zod';
import { SkemaKitRequest, SkemaPermintaanAwan, kiraMedanMurid, type KitRequest, type PermintaanAwan } from './permintaan';
import { semakPayload, type Padanan } from './semak';

// P5h: log keluar (Dexie) dimuat bila diperlukan, bukan dalam bundle awal; pengawal fetch dipasang dari main.tsx sebelum Firebase.
const modulLog = () => import('./log');
const tulisLog = async (...a: Parameters<typeof Log.tulisLog>) => (await modulLog()).tulisLog(...a);
const kemaskiniLog = async (...a: Parameters<typeof Log.kemaskiniLog>) => (await modulLog()).kemaskiniLog(...a);

/**
 * Pelaksana panggilan awan (P3a: dibina dalam `src/kit/` dengan model generatif Firebase AI Logic). Ia hanya menerima rentetan JSON yang
 * sudah lulus gerbang ini; tiada kod lain memanggilnya terus.
 */
export interface PenghantarAwan {
  model: string;
  /**
   * Teks TEPAT yang pelaksana letak dalam `contents` permintaan bagi JSON yang lulus (cth templat prompt kit). Pengawal `fetch` (J6)
   * hanya membenarkan permintaan model yang teksnya sama dengan ini; tiada = JSON itu sendiri.
   */
  prompt?: (json: string) => string;
  /** `isyarat` dibatalkan bila had masa cubaan tamat (J2): pelaksana memberikannya kepada `fetch` SDK. */
  hantar: (json: string, isyarat?: AbortSignal) => Promise<JawapanAwan>;
}

/** `sumber` = `inferenceSource` SDK: `PREFER_IN_CLOUD` boleh dijawab Nano bila awan tidak tersedia (D6). */
export interface JawapanAwan {
  teks: string;
  sumber: 'IN_CLOUD' | 'ON_DEVICE';
}

export type HasilKeluar =
  | { status: 'berjaya'; jawapan: JawapanAwan; json: string; bait: number }
  | { status: 'tidak_sah'; isu: string[] }
  | { status: 'disekat'; padanan: Padanan[]; json: string; bait: number }
  | { status: 'terlalu_besar'; bait: number; had: number }
  | { status: 'gagal'; ralat: string; http?: number; tamat_masa?: boolean };

export interface PilihanHantar {
  /** Had masa SATU cubaan (J2, `config/ai.json` `had_masa_s`); tiada = tiada had di sini (SDK memakai lalainya). */
  had_masa_ms?: number;
  /** J31: dibatalkan dari luar (guru memilih larian rakaman); diteruskan kepada isyarat `fetch` SDK. */
  isyarat?: AbortSignal;
}

type PratontonUmum<T> =
  | { status: 'tidak_sah'; isu: string[] }
  | { status: 'sedia' | 'disekat' | 'terlalu_besar'; payload: T; json: string; bait: number; padanan: Padanan[]; medanMurid: number };
export type Pratonton = PratontonUmum<KitRequest>;

const bait = (s: string) => new TextEncoder().encode(s).length;

/** Langkah (1) hingga (3) PRD §4.3 tanpa rangkaian: dipakai oleh panel "Semak apa yang keluar" (kit sahaja). */
export function pratonton(calon: unknown, senaraiNama: string[]): Pratonton {
  return semakCalon(SkemaKitRequest, calon, senaraiNama);
}

/** Sama dengan `pratonton` bagi setiap bentuk yang `hantarAwan` terima (kit kelas, atau satu frasa J10). */
function semakCalon<T extends PermintaanAwan>(skema: z.ZodType<T>, calon: unknown, senaraiNama: string[]): PratontonUmum<T> {
  const sah = skema.safeParse(calon);
  if (!sah.success) return { status: 'tidak_sah', isu: sah.error.issues.map((i) => `${i.path.join('.') || '$'}: ${i.code}`) };
  const json = JSON.stringify(sah.data);
  const padanan = semakPayload(sah.data, json, senaraiNama);
  const n = bait(json);
  const medanMurid = kiraMedanMurid(sah.data);
  const status = padanan.length > 0 || medanMurid > 0 ? 'disekat' : n > keluarConfig.had_bait_permintaan ? 'terlalu_besar' : 'sedia';
  return { status, payload: sah.data, json, bait: n, padanan, medanMurid };
}

/**
 * SATU-SATUNYA laluan ke awan (PRD §4.3, D5): sahkan `.strict()`, serikan, semak nama kelas + MyKad + telefon + e-mel, SEKAT bila ada
 * padanan (tiada permintaan), tulis `log_keluar` sebelum dan selepas.
 */
export async function hantarAwan(calon: unknown, senaraiNama: string[], penghantar: PenghantarAwan, pilihan: PilihanHantar = {}): Promise<HasilKeluar> {
  const p = semakCalon(SkemaPermintaanAwan, calon, senaraiNama);
  const asas = { url: keluarConfig.url_awan, model: penghantar.model };
  if (p.status === 'tidak_sah') {
    await tulisLog({ ...asas, saiz: 0, payload: '', status: 'tidak_sah' });
    return p;
  }
  if (p.status === 'disekat') {
    // Payload yang disekat TIDAK disimpan: ia mengandungi data yang tidak sepatutnya ada di mana-mana log.
    await tulisLog({ ...asas, saiz: p.bait, payload: '', status: 'disekat' });
    return { status: 'disekat', padanan: p.padanan, json: p.json, bait: p.bait };
  }
  if (p.status === 'terlalu_besar') {
    await tulisLog({ ...asas, saiz: p.bait, payload: p.json, status: 'gagal' });
    return { status: 'terlalu_besar', bait: p.bait, had: keluarConfig.had_bait_permintaan };
  }
  const id = await tulisLog({ ...asas, saiz: p.bait, payload: p.json, status: 'menghantar' });
  const lepas = izinkanTeks(penghantar.prompt ? penghantar.prompt(p.json) : p.json);
  try {
    const jawapan = await denganHadMasa((isyarat) => penghantar.hantar(p.json, isyarat), pilihan.had_masa_ms, pilihan.isyarat);
    await kemaskiniLog(id, jawapan.sumber === 'ON_DEVICE' ? 'peranti' : 'berjaya');
    return { status: 'berjaya', jawapan, json: p.json, bait: p.bait };
  } catch (e) {
    await kemaskiniLog(id, 'gagal');
    return { status: 'gagal', ...butiranRalat(e) };
  } finally {
    lepas();
  }
}

/*
 * Pengawal `fetch` (J6, D55). `ONLY_ON_DEVICE` dalam `@firebase/ai` 3.1.0 menghantar permintaan ke awan bila `LanguageModel` tiada
 * (`firebase-js-sdk#10635`), jadi mod SDK bukan jaminan. Pengawal ini membalut `fetch` global: SETIAP POST ke laluan panggilan model
 * (`config/keluar.json` `pengawal.corak_url`) mesti membawa teks yang `hantarAwan` sedang luluskan, tepat; yang lain ditolak SEBELUM
 * rangkaian dan direkod dalam log keluar (tanpa payload). Ia lapisan kedua; lapisan pertama ialah `src/ulasan/peranti.ts`.
 */

/** Teks yang sedang diluluskan (`hantarAwan` dalam penerbangan) → bilangan pemegang. */
const diluluskan = new Map<string, number>();

function izinkanTeks(teks: string): () => void {
  diluluskan.set(teks, (diluluskan.get(teks) ?? 0) + 1);
  let dilepas = false;
  return () => {
    if (dilepas) return;
    dilepas = true;
    const n = (diluluskan.get(teks) ?? 1) - 1;
    if (n > 0) diluluskan.set(teks, n);
    else diluluskan.delete(teks);
  };
}

export class RalatPengawal extends Error {
  override name = 'RalatPengawal';
  constructor() {
    super('pengawal_keluar: permintaan model tidak diluluskan hantarAwan');
  }
}

/** Semua teks dalam `contents` dan `systemInstruction`, bersambung; `null` bila ada bahagian bukan teks atau badan bukan JSON. */
export function teksBadanModel(badan: string): string | null {
  let d: unknown;
  try {
    d = JSON.parse(badan);
  } catch {
    return null;
  }
  if (typeof d !== 'object' || d === null) return null;
  const { contents, systemInstruction } = d as { contents?: unknown; systemInstruction?: unknown };
  const kandungan = [...(Array.isArray(contents) ? contents : []), ...(systemInstruction === undefined ? [] : [systemInstruction])];
  let teks = '';
  for (const c of kandungan) {
    const parts = typeof c === 'string' ? [{ text: c }] : (c as { parts?: unknown } | null)?.parts;
    if (!Array.isArray(parts)) return null;
    for (const b of parts) {
      const t = (b as { text?: unknown } | null)?.text;
      if (typeof t !== 'string' || Object.keys(b as object).length !== 1) return null;
      teks += t;
    }
  }
  return teks;
}

const corakModel = () => new RegExp(keluarConfig.pengawal.corak_url, 'i');

function urlDan(input: RequestInfo | URL, init?: RequestInit): { url: URL; kaedah: string } {
  const mentah = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const kaedah = (init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET')).toUpperCase();
  return { url: new URL(mentah, globalThis.location?.href ?? 'http://localhost/'), kaedah };
}

async function badanTeks(input: RequestInfo | URL, init?: RequestInit): Promise<string | null> {
  if (typeof init?.body === 'string') return init.body;
  if (init?.body === undefined && typeof input === 'object' && 'clone' in input) return input.clone().text();
  return null;
}

/**
 * D137: badan permintaan config Firebase untuk log: JSON dengan nilai setiap kunci yang sepadan `corak_sorok` (token pemasangan)
 * diganti `ganti_sorok`; badan tiada atau bukan JSON = '' (log memaparkan nota sahaja).
 */
export function payloadConfig(badan: string | null): string {
  if (!badan) return '';
  const { corak_sorok, ganti_sorok } = keluarConfig.config_firebase;
  const corak = new RegExp(corak_sorok, 'i');
  try {
    return JSON.stringify(JSON.parse(badan, (k: string, v: unknown) => (k && corak.test(k) ? ganti_sorok : v)));
  } catch {
    return '';
  }
}

/** Pasang pengawal pada `sasaran.fetch` (lalai `globalThis`). Idempoten; pulang fungsi untuk menanggalkannya (ujian). */
export function pasangPengawalFetch(sasaran: { fetch: typeof fetch } = globalThis): () => void {
  const asal = sasaran.fetch;
  if ((asal as { pengawalUlas?: true }).pengawalUlas) return () => undefined;
  const dibalut = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const { url, kaedah } = urlDan(input, init);
    if (kaedah === 'POST' && corakModel().test(url.pathname)) {
      const badan = await badanTeks(input, init);
      const teks = badan === null ? null : teksBadanModel(badan);
      if (teks === null || !diluluskan.has(teks)) {
        await tulisLog({
          url: url.hostname,
          model: /\/models\/([^:/]+)/.exec(url.pathname)?.[1] ?? keluarConfig.model_tiada,
          saiz: badan === null ? 0 : new TextEncoder().encode(badan).length,
          payload: '',
          status: 'pengawal',
        });
        throw new RalatPengawal();
      }
    }
    // D137: Firebase Installations / Remote Config (hanya semasa Tulis kit) dihantar terus, tetapi DIREKOD dahulu: log gagal = tiada permintaan.
    if (keluarConfig.config_firebase.hos.includes(url.hostname)) {
      const badan = await badanTeks(input, init);
      const saiz = badan === null ? 0 : bait(badan);
      await tulisLog({ url: url.hostname, model: keluarConfig.model_tiada, saiz, payload: payloadConfig(badan), status: 'config' });
    }
    return asal.call(globalThis, input, init);
  };
  sasaran.fetch = Object.assign(dibalut, { pengawalUlas: true as const });
  return () => {
    sasaran.fetch = asal;
  };
}

export type HasilUjianPengawal = { status: 'disekat' } | { status: 'terlepas'; http?: number };

/**
 * Butang "Uji pengawal" di `/keluar`: cuba POST rekod murid kanari (sintetik, `config/keluar.json`) ke titik akhir model melalui `fetch`
 * global yang sama dipakai SDK. Pengawal hidup = `disekat` tanpa rangkaian. Pengawal tiada = permintaan keluar dan hasilnya `terlepas`.
 */
export async function ujiPengawal(): Promise<HasilUjianPengawal> {
  const { ujian_url, ujian_rekod } = keluarConfig.pengawal;
  const badan = JSON.stringify({ contents: [{ role: 'user', parts: [{ text: ujian_rekod }] }] });
  try {
    const r = await globalThis.fetch(ujian_url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: badan });
    return { status: 'terlepas', http: r.status };
  } catch (e) {
    return e instanceof RalatPengawal ? { status: 'disekat' } : { status: 'terlepas' };
  }
}

const TAMAT_MASA = 'TimeoutError';

/** Had masa dikuatkuasakan di sini (bukan hanya dalam SDK) supaya sandaran peranti SDK yang tidak membaca isyarat juga dihadkan. */
async function denganHadMasa<T>(kerja: (isyarat: AbortSignal) => Promise<T>, ms?: number, luar?: AbortSignal): Promise<T> {
  const pengawal = new AbortController();
  if (ms === undefined && !luar) return kerja(pengawal.signal);
  let pemasa: ReturnType<typeof setTimeout> | undefined;
  let lepasLuar = () => {};
  const tamat = new Promise<never>((_, tolak) => {
    if (ms !== undefined)
      pemasa = setTimeout(() => {
        const e = new DOMException(`had masa ${ms} ms tamat`, TAMAT_MASA);
        pengawal.abort(e);
        tolak(e);
      }, ms);
    if (luar) {
      const batal = () => {
        const e = new DOMException('dibatalkan', 'AbortError');
        pengawal.abort(e);
        tolak(e);
      };
      if (luar.aborted) batal();
      else {
        luar.addEventListener('abort', batal, { once: true });
        lepasLuar = () => luar.removeEventListener('abort', batal);
      }
    }
  });
  try {
    return await Promise.race([kerja(pengawal.signal), tamat]);
  } finally {
    clearTimeout(pemasa);
    lepasLuar();
  }
}

/** Kod HTTP dari `AIError.customErrorData.status` SDK; tamat masa = had kita atau `fetch` SDK yang dibatalkan kerana masa. */
function butiranRalat(e: unknown): { ralat: string; http?: number; tamat_masa?: boolean } {
  const ralat = e instanceof Error ? e.message : String(e);
  const kod = (e as { customErrorData?: { status?: unknown } } | null)?.customErrorData?.status;
  const nama = (e as { name?: unknown } | null)?.name;
  const tamat_masa = nama === TAMAT_MASA || (nama === 'AbortError' && /timeout/i.test(ralat));
  return { ralat, ...(typeof kod === 'number' ? { http: kod } : {}), ...(tamat_masa ? { tamat_masa } : {}) };
}
