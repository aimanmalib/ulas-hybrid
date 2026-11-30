// D141: with default settings (closing line "tiada", no teacher sentence) the recorded run and template mode give exactly the comments,
// the hybrid card numbers and the exports (table, CSV, copy all, copy one) they gave before D141. The pinned fingerprints were computed
// with this same test on commit 3e610ad, the last commit before D141 (`CETAK=1 pnpm vitest run tests/d141-lalai-sama.test.ts`).
// D148 re-pinned them after one intended change: built-in and cloud phrases name each component in their own language
// (config/kit.json nama_komponen). A word-by-word comparison of the full outputs before and after D148 found only the six name swaps
// (Writing/Speaking/Reading in Malay text, Menulis/Lisan/Membaca in English text); table headers, flags, sources and the hybrid card
// were identical.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { binaJadual, keCsv, keTsv, teksSatuMurid } from '../src/eksport/jadual';
import { terjemah, type KunciTeks } from '../src/i18n';
import { db } from '../src/kelas/db';
import { muatContoh } from '../src/kelas/repo';
import { binaKit } from '../src/kit/templat';
import { simpanKit } from '../src/kit/tulisKit';
import { mainRakaman } from '../src/rakaman/main';
import { SkemaRakaman } from '../src/rakaman/skema';
import { mulaJana } from '../src/ulasan/baris';
import { ringkasHibrid } from '../src/ulasan/KadHibrid';

const PIN = {
  rakaman: { 'kelas-4-amanah': '5885389eff3e1929', 'kelas-5-bestari': '477c5dba4afaa829' },
  templat: { 'kelas-4-amanah-english': '16d58d4f3eb8e4dc', 'kelas-5-bestari': '1a2c6f23eeae5d7d' },
} as Record<string, Record<string, string>>;

const contoh = new Map(
  readdirSync('data/contoh')
    .filter((f) => f.endsWith('.json'))
    .map((f) => [JSON.parse(readFileSync(`data/contoh/${f}`, 'utf8')).kelas.id as string, f.replace(/\.json$/, '')]),
);

async function capJari(kelasId: string): Promise<string> {
  const kelas = (await db.kelas.get(kelasId))!;
  const kit = (await db.kit.get(kelas.kitId!))!;
  const murid = await db.murid.where('kelasId').equals(kelasId).toArray();
  const ulasan = (await db.ulasan.where('kelasId').equals(kelasId).toArray()).sort((a, b) => a.muridId.localeCompare(b.muridId));
  const ikutId = new Map(murid.map((m) => [m.id, m]));
  const keluaran: Record<string, unknown> = {};
  for (const bahasa of ['ms', 'en'] as const) {
    const t = (k: string, n?: Record<string, string | number>) => terjemah(bahasa, k as KunciTeks, n);
    const j = binaJadual(kelas, kit, murid, ulasan, t, bahasa);
    keluaran[bahasa] = { kepala: j.kepala, baris: j.baris, csv: keCsv(j), tsv: keTsv(j) };
  }
  const isi = {
    ulasan: ulasan.map((u) => [u.muridId, u.sumber, u.teks.ms, u.teks.en, u.bendera.map((f) => `${f.kod}:${f.tahap}`), !!u.rakaman]),
    satu: ulasan.map((u) => teksSatuMurid(kelas, u, ikutId.get(u.muridId))),
    hibrid: ringkasHibrid(kit, murid, ulasan),
    keluaran,
  };
  return createHash('sha256').update(JSON.stringify(isi)).digest('hex').slice(0, 16);
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('D141: default settings change nothing', () => {
  for (const f of readdirSync('data/rakaman').filter((x) => x.endsWith('.json')).sort()) {
    it(`recorded run ${f}: comments, hybrid card and exports equal the pre-D141 fingerprint`, async () => {
      const r = SkemaRakaman.parse(JSON.parse(readFileSync(`data/rakaman/${f}`, 'utf8')));
      await muatContoh(contoh.get(r.kelas)!);
      const h = await mainRakaman(r.kelas, r);
      expect(h.status).toBe('siap');
      const c = await capJari(r.kelas);
      if (process.env.CETAK === '1') console.log(`rakaman ${r.kelas} ${c}`);
      expect(c).toBe(PIN.rakaman![r.kelas]);
    });
  }
  for (const [kelasId, nama] of [...contoh.entries()].sort()) {
    it(`template mode ${nama}: comments and exports equal the pre-D141 fingerprint`, async () => {
      const kelas = await muatContoh(nama);
      await simpanKit(binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, `kit-${kelasId}`));
      const h = await mulaJana(kelasId, 'templat');
      expect(h.status).toBe('siap');
      const c = await capJari(kelasId);
      if (process.env.CETAK === '1') console.log(`templat ${nama} ${c}`);
      expect(c).toBe(PIN.templat![nama]);
    });
  }
});
