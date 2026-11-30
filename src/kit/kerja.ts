import { useSyncExternalStore } from 'react';
import type { PenghantarAwan } from '../keluar/hantarAwan';
import { binaPenghantarAwan } from './awan';
import { aiConfig, firebaseWeb } from './config';
import type { KemajuanAwan } from './cubaSemula';
import { binaPenulisKitPeranti, type PenulisKitPeranti } from './peranti';
import { ambilConfigKit, configLalai, type ConfigKit } from './remoteConfig';
import type { KemajuanPeranti } from './sandaranPeranti';
import { SEBAB_RAKAMAN, tulisKit, type HasilKit } from './tulisKit';

/** Keadaan kerja kit setiap kelas, hidup merentas skrin (butang di Konteks, hasil di skrin Kit). */
/**
 * `mula` = jam dinding (skrin mengira saat); `kemajuan` = cubaan awan semasa (J2), tiada sebelum permintaan pertama; `peranti` = peringkat
 * sandaran peranti (J7) dengan `mula_peranti` untuk kiraan saat terhadap had.
 */
export type KeadaanKerja =
  | { status: 'rehat' }
  | { status: 'menulis'; mula: number; kemajuan?: KemajuanAwan; peranti?: KemajuanPeranti; mula_peranti?: number }
  | { status: 'selesai'; hasil: HasilKit };

const REHAT: KeadaanKerja = { status: 'rehat' };
const keadaan = new Map<string, KeadaanKerja>();
const pendengar = new Set<() => void>();
/** `model` = senarai model kit dari Remote Config (D137); tiada = `config/ai.json` `model_awan`. Satu binaan setiap senarai. */
type Kilang = (model?: readonly string[]) => Promise<PenghantarAwan | PenghantarAwan[] | null>;
const penghantarJanji = new Map<string, Promise<PenghantarAwan[] | null>>();
let kilang: Kilang = (model = aiConfig.model_awan) => {
  const kunci = model.join('\n');
  const ada = penghantarJanji.get(kunci);
  if (ada) return ada;
  const baru = binaPenghantarAwan(firebaseWeb, [...model]);
  penghantarJanji.set(kunci, baru);
  return baru;
};
type KilangPeranti = () => Promise<PenulisKitPeranti | null>;
let kilangPeranti: KilangPeranti = () => binaPenulisKitPeranti();
/** D137: Firebase Remote Config, dipanggil oleh `tulisKit` hanya sejurus sebelum panggilan model kit. */
type KilangConfig = () => Promise<ConfigKit>;
let kilangConfig: KilangConfig = () => ambilConfigKit();
const pembatal = new Map<string, AbortController>();

function tetap(id: string, k: KeadaanKerja) {
  keadaan.set(id, k);
  pendengar.forEach((f) => f());
}

/** Mula menulis kit; panggilan kedua semasa kerja berjalan diabaikan (satu permintaan sahaja). */
export async function mulaTulisKit(kelasId: string, paksa = false): Promise<HasilKit | null> {
  if (keadaan.get(kelasId)?.status === 'menulis') return null;
  const mula = Date.now();
  const batal = new AbortController();
  pembatal.set(kelasId, batal);
  tetap(kelasId, { status: 'menulis', mula });
  let hasil: HasilKit;
  let mulaPeranti: number | undefined;
  try {
    hasil = await tulisKit(kelasId, {
      paksa,
      penghantar: kilang,
      configKit: kilangConfig,
      peranti: kilangPeranti,
      isyarat: batal.signal,
      kemajuan: (kemajuan) => tetap(kelasId, { status: 'menulis', mula, kemajuan }),
      kemajuanPeranti: (peranti) => {
        mulaPeranti ??= Date.now();
        tetap(kelasId, { status: 'menulis', mula, peranti, mula_peranti: mulaPeranti });
      },
    });
  } catch (e) {
    console.error(e);
    hasil = { status: 'ralat' };
  } finally {
    pembatal.delete(kelasId);
  }
  tetap(kelasId, { status: 'selesai', hasil });
  return hasil;
}

/**
 * Butang "Berhenti" (J7): hentikan sandaran peranti; band yang sudah siap dikekalkan, selebihnya templat. `sebab` `SEBAB_RAKAMAN` (J31):
 * guru memilih larian rakaman semasa menunggu = awan atau peranti berhenti dan TIADA kit disimpan.
 */
export function batalKit(kelasId: string, sebab?: typeof SEBAB_RAKAMAN): void {
  pembatal.get(kelasId)?.abort(sebab);
}

export function useKerjaKit(kelasId: string): KeadaanKerja {
  return useSyncExternalStore(
    (f) => {
      pendengar.add(f);
      return () => pendengar.delete(f);
    },
    () => keadaan.get(kelasId) ?? REHAT,
  );
}

/** Ujian sahaja: ganti penghantar awan (penulis peranti J7 dan Remote Config D137: lalai tiada / config fail) dan kosongkan keadaan. */
export function setKilangUjian(k: Kilang, kp: KilangPeranti = async () => null, kc: KilangConfig = async () => configLalai()): void {
  kilang = k;
  kilangPeranti = kp;
  kilangConfig = kc;
  keadaan.clear();
}
