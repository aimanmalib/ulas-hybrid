import { useSyncExternalStore } from 'react';
import type { PenghantarAwan } from '../keluar/hantarAwan';
import { binaPenghantarAwan } from './awan';
import type { KemajuanAwan } from './cubaSemula';
import { tulisKit, type HasilKit } from './tulisKit';

/** Keadaan kerja kit setiap kelas, hidup merentas skrin (butang di Konteks, hasil di skrin Kit). */
/** `mula` = jam dinding (skrin mengira saat); `kemajuan` = cubaan semasa (J2), tiada sebelum permintaan pertama. */
export type KeadaanKerja = { status: 'rehat' } | { status: 'menulis'; mula: number; kemajuan?: KemajuanAwan } | { status: 'selesai'; hasil: HasilKit };

const REHAT: KeadaanKerja = { status: 'rehat' };
const keadaan = new Map<string, KeadaanKerja>();
const pendengar = new Set<() => void>();
type Kilang = () => Promise<PenghantarAwan | PenghantarAwan[] | null>;
let penghantarJanji: Promise<PenghantarAwan[] | null> | null = null;
let kilang: Kilang = () => (penghantarJanji ??= binaPenghantarAwan());

function tetap(id: string, k: KeadaanKerja) {
  keadaan.set(id, k);
  pendengar.forEach((f) => f());
}

/** Mula menulis kit; panggilan kedua semasa kerja berjalan diabaikan (satu permintaan sahaja). */
export async function mulaTulisKit(kelasId: string, paksa = false): Promise<HasilKit | null> {
  if (keadaan.get(kelasId)?.status === 'menulis') return null;
  const mula = Date.now();
  tetap(kelasId, { status: 'menulis', mula });
  let hasil: HasilKit;
  try {
    hasil = await tulisKit(kelasId, { paksa, penghantar: kilang, kemajuan: (kemajuan) => tetap(kelasId, { status: 'menulis', mula, kemajuan }) });
  } catch (e) {
    console.error(e);
    hasil = { status: 'ralat' };
  }
  tetap(kelasId, { status: 'selesai', hasil });
  return hasil;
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

/** Ujian sahaja: ganti penghantar awan dan kosongkan keadaan. */
export function setKilangUjian(k: Kilang): void {
  kilang = k;
  keadaan.clear();
}
