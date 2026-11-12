import { useSyncExternalStore } from 'react';
import type { PenghantarAwan } from '../keluar/hantarAwan';
import { binaPenghantarAwan } from './awan';
import { tulisKit, type HasilKit } from './tulisKit';

/** Keadaan kerja kit setiap kelas, hidup merentas skrin (butang di Konteks, hasil di skrin Kit). */
export type KeadaanKerja = { status: 'rehat' } | { status: 'menulis' } | { status: 'selesai'; hasil: HasilKit };

const REHAT: KeadaanKerja = { status: 'rehat' };
const keadaan = new Map<string, KeadaanKerja>();
const pendengar = new Set<() => void>();
let penghantarJanji: Promise<PenghantarAwan | null> | null = null;
let kilang: () => Promise<PenghantarAwan | null> = () => (penghantarJanji ??= binaPenghantarAwan());

function tetap(id: string, k: KeadaanKerja) {
  keadaan.set(id, k);
  pendengar.forEach((f) => f());
}

/** Mula menulis kit; panggilan kedua semasa kerja berjalan diabaikan (satu permintaan sahaja). */
export async function mulaTulisKit(kelasId: string, paksa = false): Promise<HasilKit | null> {
  if (keadaan.get(kelasId)?.status === 'menulis') return null;
  tetap(kelasId, { status: 'menulis' });
  let hasil: HasilKit;
  try {
    hasil = await tulisKit(kelasId, { paksa, penghantar: kilang });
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
export function setKilangUjian(k: () => Promise<PenghantarAwan | null>): void {
  kilang = k;
  keadaan.clear();
}
