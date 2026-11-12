import { db } from '../kelas/db';
import type { LogKeluar } from '../kelas/skema';

/** Mula sesi = muat halaman. Skrin /keluar menunjukkan log sejak saat ini (PRD §4.1 skrin 7). */
export const MULA_SESI = Date.now();

export type StatusLog = 'menghantar' | 'berjaya' | 'peranti' | 'gagal' | 'disekat' | 'tidak_sah';

export async function tulisLog(rekod: Omit<LogKeluar, 'id' | 'masa' | 'medan_murid'> & { status: StatusLog }): Promise<string> {
  const id = globalThis.crypto.randomUUID();
  await db.log_keluar.add({ id, masa: Date.now(), medan_murid: 0, ...rekod });
  return id;
}

export async function kemaskiniLog(id: string, status: StatusLog): Promise<void> {
  await db.log_keluar.update(id, { status });
}

export async function logSesi(sejak = MULA_SESI): Promise<LogKeluar[]> {
  const rekod = await db.log_keluar.where('masa').aboveOrEqual(sejak).toArray();
  return rekod.sort((a, b) => b.masa - a.masa);
}
