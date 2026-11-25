import { useSyncExternalStore } from 'react';
import type { PenghantarAwan } from '../keluar/hantarAwan';
import { binaPenghantarAwan } from './awan';
import type { KemajuanAwan } from './cubaSemula';
import { binaPenulisKitPeranti, type PenulisKitPeranti } from './peranti';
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
type Kilang = () => Promise<PenghantarAwan | PenghantarAwan[] | null>;
let penghantarJanji: Promise<PenghantarAwan[] | null> | null = null;
let kilang: Kilang = () => (penghantarJanji ??= binaPenghantarAwan());
type KilangPeranti = () => Promise<PenulisKitPeranti | null>;
let kilangPeranti: KilangPeranti = () => binaPenulisKitPeranti();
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

/** Ujian sahaja: ganti penghantar awan (dan penulis peranti J7; lalai tiada) dan kosongkan keadaan. */
export function setKilangUjian(k: Kilang, kp: KilangPeranti = async () => null): void {
  kilang = k;
  kilangPeranti = kp;
  keadaan.clear();
}
