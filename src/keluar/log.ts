import { db } from '../kelas/db';
import type { LogKeluar } from '../kelas/skema';

/** `config` (D137) = Firebase Installations / Remote Config request at "Write kit": passed through by the guard, no class data. */
export type StatusLog = 'menghantar' | 'berjaya' | 'peranti' | 'gagal' | 'disekat' | 'tidak_sah' | 'pengawal' | 'config';

export async function tulisLog(rekod: Omit<LogKeluar, 'id' | 'masa' | 'medan_murid'> & { status: StatusLog }): Promise<string> {
  const id = globalThis.crypto.randomUUID();
  await db.log_keluar.add({ id, masa: Date.now(), medan_murid: 0, ...rekod });
  return id;
}

export async function kemaskiniLog(id: string, status: StatusLog): Promise<void> {
  await db.log_keluar.update(id, { status });
}

/**
 * Semua entri log, terbaru dahulu (J4): log kekal dalam IndexedDB merentas muat semula supaya guru (dan juri) boleh menyemak
 * apa yang keluar selepas menutup tab. Guru mengosongkannya sendiri dengan `kosongkanLog`.
 */
export async function senaraiLog(): Promise<LogKeluar[]> {
  return db.log_keluar.orderBy('masa').reverse().toArray();
}

export async function kosongkanLog(): Promise<void> {
  await db.log_keluar.clear();
}
