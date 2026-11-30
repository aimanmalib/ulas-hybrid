/**
 * Firebase Remote Config for the class kit: the Firebase AI Logic pattern "Changing model names remotely"
 * (https://firebase.google.com/docs/ai-logic/change-model-name-remotely). It is fetched ONLY when the teacher presses "Write kit",
 * after the class summary has passed the outbound gate and right before the single model call; the /judge path and a recorded run
 * never reach it. Two parameters, named in `config/ai.json` `remote_config.parameter`: the ordered cloud model list for the kit, and an
 * ADD-ONLY list of extra blocked kit phrases (it can add to `config/kit.json` `frasa_dilarang`, never remove from it).
 * Every value is validated: model names must match `remote_config.corak_model`, phrases are trimmed, lower-cased, de-duplicated and
 * capped. Disabled, offline, invalid, failed or slower than `remote_config.had_masa_ms` = the defaults in `config/ai.json`; this function
 * never throws and the kit never waits longer than that timeout. The two requests it causes (Firebase Installations and the Remote Config
 * fetch) carry no class data; the fetch guard in `src/keluar/hantarAwan.ts` writes each one to the "What leaves the device" log.
 * This is the only file that imports `firebase/remote-config` (`scripts/semak-larangan.mjs`). Comments below are in Malay.
 */
import type { FirebaseApp } from 'firebase/app';
import type { RemoteConfig, Value } from 'firebase/remote-config';
import { apFirebase } from './awan';
import { aiConfig, kitConfig } from './config';

type ConfigRc = (typeof aiConfig)['remote_config'];

/** Dari mana senarai model kit datang (dipapar pada skrin Kit). */
export type ModelDari = 'remote_config' | 'lalai';
/** Kenapa model lalai dipakai: Remote Config dimatikan, luar talian, tamat masa, gagal, parameter tiada dalam templat, atau nilai ditolak. */
export type SebabLalai = 'dimatikan' | 'luar_talian' | 'tamat_masa' | 'gagal' | 'tiada_nilai' | 'tidak_sah';

export interface ConfigKit {
  model_awan: string[];
  model_dari: ModelDari;
  /** Frasa larangan TAMBAHAN yang sah (bukan pendua `frasa_dilarang` sedia ada); kosong = tiada. */
  frasa_tambahan: string[];
  sebab?: SebabLalai;
}

/** Subset `firebase/remote-config` yang dipakai; ujian memberi palsu. */
export interface ModulRc {
  getRemoteConfig: (app: FirebaseApp) => RemoteConfig;
  fetchAndActivate: (rc: RemoteConfig) => Promise<boolean>;
  getValue: (rc: RemoteConfig, kunci: string) => Pick<Value, 'asString' | 'getSource'>;
}

export interface PilihanAmbil {
  config?: ConfigRc;
  /** Lalai: `firebase/remote-config` sebenar + apl Firebase yang SAMA dengan kit (`apFirebase`, awan.ts). */
  muat?: () => Promise<{ rc: ModulRc; app: FirebaseApp }>;
  /** Lalai `navigator.onLine`; luar talian = lalai tanpa menunggu. */
  dalamTalian?: () => boolean;
}

export function configLalai(sebab?: SebabLalai, model: readonly string[] = aiConfig.model_awan): ConfigKit {
  return { model_awan: [...model], model_dari: 'lalai', frasa_tambahan: [], ...(sebab ? { sebab } : {}) };
}

const ratakan = (s: string) => s.toLocaleLowerCase().replace(/\s+/g, ' ').trim();

/** Tatasusunan JSON → unsur; bukan tatasusunan atau JSON rosak = null. */
function tatasusunan(nilai: string): unknown[] | null {
  try {
    const d: unknown = JSON.parse(nilai);
    return Array.isArray(d) ? d : null;
  } catch {
    return null;
  }
}

/**
 * Senarai model dari nilai Remote Config: tatasusunan JSON rentetan, satu nama (corak dokumentasi `model_name`), atau nama dipisah koma.
 * SATU nama tidak sah, senarai kosong atau melebihi `model_maks` = null (seluruh senarai ditolak; model lalai dipakai).
 */
export function sahkanModel(nilai: string, c: ConfigRc = aiConfig.remote_config): string[] | null {
  const t = nilai.trim();
  const mentah = t.startsWith('[') ? tatasusunan(t) : t.split(',');
  if (!mentah || mentah.some((x) => typeof x !== 'string')) return null;
  const corak = new RegExp(c.corak_model);
  const nama = [...new Set((mentah as string[]).map((x) => x.trim()))];
  if (nama.length === 0 || nama.length > c.model_maks || nama.some((x) => !corak.test(x))) return null;
  return nama;
}

/**
 * Frasa larangan tambahan dari tatasusunan JSON rentetan: dipangkas, huruf kecil, ruang dirapatkan (bentuk yang `padanDilarang` padankan),
 * pendua dan frasa yang sudah ada dalam `sedia` dibuang, terlalu pendek (satu huruf menyekat hampir semua frasa) atau panjang dibuang,
 * dihadkan `frasa_maks`. Tambah sahaja: tiada nilai yang boleh membuang frasa `sedia`.
 */
export function sahkanFrasa(nilai: string, c: ConfigRc = aiConfig.remote_config, sedia: readonly string[] = kitConfig.frasa_dilarang): string[] {
  const mentah = tatasusunan(nilai.trim()) ?? [];
  const ada = new Set(sedia.map(ratakan));
  const hasil: string[] = [];
  for (const x of mentah) {
    if (hasil.length >= c.frasa_maks) break;
    if (typeof x !== 'string') continue;
    const f = ratakan(x);
    if (f.length < c.frasa_min_aksara || f.length > c.frasa_maks_aksara || ada.has(f)) continue;
    ada.add(f);
    hasil.push(f);
  }
  return hasil;
}

/** Nilai aktif → ConfigKit. Hanya nilai bersumber `remote` (templat yang diambil) dikira; selebihnya lalai config. */
function baca(rc: ModulRc, r: RemoteConfig, c: ConfigRc): ConfigKit {
  const m = rc.getValue(r, c.parameter.model_awan);
  const f = rc.getValue(r, c.parameter.frasa_dilarang);
  const frasa_tambahan = f.getSource() === 'remote' ? sahkanFrasa(f.asString(), c) : [];
  if (m.getSource() !== 'remote') return { ...configLalai('tiada_nilai'), frasa_tambahan };
  const model = sahkanModel(m.asString(), c);
  return model ? { model_awan: model, model_dari: 'remote_config', frasa_tambahan } : { ...configLalai('tidak_sah'), frasa_tambahan };
}

async function muatLalai(): Promise<{ rc: ModulRc; app: FirebaseApp }> {
  const [rc, app] = await Promise.all([import('firebase/remote-config'), apFirebase()]);
  return { rc, app };
}

/**
 * Ambil + aktifkan templat Remote Config (D137) dalam had `had_masa_ms` (termasuk memuat modul Firebase). Tidak pernah melempar: apa-apa
 * kegagalan = model dan frasa lalai `config/ai.json`, dengan sebab. Kerja SDK yang melepasi had dibiarkan tamat sendiri (SDK juga
 * membatalkan fetch selepas `fetchTimeoutMillis` yang sama); hasilnya tidak lagi dibaca.
 */
export async function ambilConfigKit(p: PilihanAmbil = {}): Promise<ConfigKit> {
  const c = p.config ?? aiConfig.remote_config;
  if (!c.aktif) return configLalai('dimatikan');
  const dalamTalian = p.dalamTalian ?? (() => globalThis.navigator?.onLine !== false);
  if (!dalamTalian()) return configLalai('luar_talian');
  let pemasa: ReturnType<typeof setTimeout> | undefined;
  const tamat = new Promise<ConfigKit>((selesai) => {
    pemasa = setTimeout(() => selesai(configLalai('tamat_masa')), c.had_masa_ms);
  });
  const kerja = (async () => {
    const { rc, app } = await (p.muat ?? muatLalai)();
    const r = rc.getRemoteConfig(app);
    r.settings.fetchTimeoutMillis = c.had_masa_ms;
    r.settings.minimumFetchIntervalMillis = c.selang_minimum_ms;
    r.defaultConfig = { [c.parameter.model_awan]: JSON.stringify(aiConfig.model_awan), [c.parameter.frasa_dilarang]: '[]' };
    await rc.fetchAndActivate(r);
    return baca(rc, r, c);
  })().catch(() => configLalai('gagal'));
  try {
    return await Promise.race([kerja, tamat]);
  } finally {
    clearTimeout(pemasa);
  }
}
