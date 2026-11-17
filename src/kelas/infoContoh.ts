import { z } from 'zod';

// P5h (PRD §2.2 Lighthouse): laman utama hanya perlukan id kelas contoh, bilangan murid dan sama ada rakaman wujud. Bacaan RINGAN di
// sini (tanpa Dexie, tanpa skema penuh setiap murid/draf); pengesahan penuh kekal bila kelas dimuat (`muatContoh`) dan bila rakaman
// dimainkan (`cariRakaman`, fail rosak = tiada panel rakaman).
const failContoh = import.meta.glob<unknown>('../../data/contoh/*.json', { import: 'default' });
const failRakaman = import.meta.glob<unknown>('../../data/rakaman/*.json', { import: 'default' });

const RingkasContoh = z.object({ sintetik: z.literal(true), kelas: z.object({ id: z.string().min(1) }), murid: z.array(z.unknown()) });
const RingkasRakaman = z.object({ kelas: z.string().min(1), nano: z.object({ draf: z.array(z.unknown()).min(1) }) });

/** Ringkasan kelas contoh untuk laman utama (bilangan murid dari fail, bukan nombor tertanam), tanpa menulis ke IndexedDB. */
export async function infoContoh(
  nama: string,
  fail: Record<string, () => Promise<unknown>> = failContoh,
  rakaman: Record<string, () => Promise<unknown>> = failRakaman,
): Promise<{ kelasId: string; bilangan: number; rakaman: boolean }> {
  const muat = Object.entries(fail).find(([l]) => l.endsWith(`/${nama}.json`))?.[1];
  if (!muat) throw new Error(`kelas contoh tiada: ${nama}`);
  const c = RingkasContoh.parse(await muat());
  let ada = false;
  for (const m of Object.values(rakaman)) {
    const r = RingkasRakaman.safeParse(await m());
    if (r.success && r.data.kelas === c.kelas.id) ada = true;
  }
  return { kelasId: c.kelas.id, bilangan: c.murid.length, rakaman: ada };
}
