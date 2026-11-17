// J9 (D60): measurement helpers (`src/rakaman/pengukur.ts`) count with the app's own paths. Invalid drafts never count as passed;
// template mode covers every student; without `LanguageModel` the device kit fallback reports no writer instead of a number.
import { beforeEach, describe, expect, it } from 'vitest';
import fixture from './fixtures/rakaman-3-murid.json';
import kelasCfg from '../config/kelas.json';
import { db } from '../src/kelas/db';
import { sediakanRakam, type Kilang } from '../src/rakaman/perakam';
import { masaKitPeranti, masaTemplat, semakDraf } from '../src/rakaman/pengukur';

const kilang: Kilang = async () => ({ sediakan: async () => undefined, tulis: async () => 'bukan json' });

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('J9: pengukur', () => {
  it('drafts that do not parse are counted as rejected; template mode builds one review per student', async () => {
    const sesi = await sediakanRakam(kelasCfg.contoh_ikut_bahasa.en, fixture.kit, kilang);
    const draf = sesi.murid.map((m) => ({ muridId: m.id, teks: 'bukan json', masa_ms: 1 }));
    const h = await semakDraf(sesi, fixture.kit, draf);
    expect(h).toMatchObject({ murid: sesi.murid.length, lulus: 0 });
    expect(h.ditolak).toHaveLength(sesi.murid.length);
    const t = await masaTemplat(sesi, fixture.kit);
    expect(t.murid).toBe(sesi.murid.length);
    expect(t.masa_ms).toBeGreaterThanOrEqual(0);
  });

  it('device kit fallback without LanguageModel = no writer, no timing', async () => {
    const sesi = await sediakanRakam(kelasCfg.contoh_ikut_bahasa.en, fixture.kit, kilang);
    expect(await masaKitPeranti(sesi)).toEqual({ ada_penulis: false });
  });
});
