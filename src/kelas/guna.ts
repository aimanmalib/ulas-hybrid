import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { db } from './db';
import type { Kelas, Murid } from './skema';

export type Muatan<T> = { status: 'memuat' } | { status: 'sedia'; nilai: T };

/** Langgan kueri Dexie secara langsung; komponen dilukis semula bila jadual berubah. */
export function useKueri<T>(kueri: () => Promise<T>, kebergantungan: unknown[]): Muatan<T> {
  const [muatan, setMuatan] = useState<Muatan<T>>({ status: 'memuat' });
  useEffect(() => {
    const langganan = liveQuery(kueri).subscribe({
      next: (nilai) => setMuatan({ status: 'sedia', nilai }),
      error: (e: unknown) => console.error(e),
    });
    return () => langganan.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, kebergantungan);
  return muatan;
}

/** Tertib paparan murid: ikut nama (BM), baris tanpa nama di hujung. */
export const ikutNama = (a: Murid, b: Murid) =>
  (a.nama.trim() === '' ? 1 : 0) - (b.nama.trim() === '' ? 1 : 0) || a.nama.localeCompare(b.nama, 'ms');

export function useKelas(id: string): Muatan<{ kelas: Kelas | undefined; murid: Murid[] }> {
  return useKueri(async () => {
    const kelas = await db.kelas.get(id);
    const murid = await db.murid.where('kelasId').equals(id).toArray();
    return { kelas, murid: murid.sort(ikutNama) };
  }, [id]);
}
