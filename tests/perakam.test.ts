// J3h (D59): perakam draf Nano (`src/rakaman/perakam.ts`) memakai laluan prompt aplikasi yang sama dengan baris gilir, dan
// `versi_prompt` yang ditulisnya SAMA dengan yang `mainRakaman` kira semasa main semula (jika tidak, setiap rakaman segar akan
// berlabel "prompt lebih awal"). Penulis peranti dipalsukan; Nano sebenar = deploy/chrome/rakam.sh.
import { beforeEach, describe, expect, it } from 'vitest';
import fixture from './fixtures/rakaman-3-murid.json';
import kelasCfg from '../config/kelas.json';
import { db } from '../src/kelas/db';
import { mainRakaman } from '../src/rakaman/main';
import { sediakanRakam, tulisDraf, type Kilang } from '../src/rakaman/perakam';
import { SkemaRakaman } from '../src/rakaman/skema';
import { kiraPilihan } from '../src/templat/pilihan';
import { promptSistem } from '../src/ulasan/prompt';

const namaContoh = kelasCfg.contoh_ikut_bahasa.en;
const rekodKit = fixture.kit;

function kilangPalsu(dipanggil: { sistem: string; skema: Record<string, unknown> }[], rekod: string[]): Kilang {
  return async (sistem, skema) => {
    dipanggil.push({ sistem, skema });
    return { sediakan: async () => undefined, tulis: async (r) => (rekod.push(r), `{"draf":${rekod.length}}`) };
  };
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('J3h: perakam draf Nano', () => {
  it('prompt sistem dari kit rakaman; murid tertib baris gilir yang ada pilihan; versi_prompt = yang main semula kira', async () => {
    const dipanggil: { sistem: string; skema: Record<string, unknown> }[] = [];
    const rekod: string[] = [];
    const sesi = await sediakanRakam(namaContoh, rekodKit, kilangPalsu(dipanggil, rekod));
    expect(dipanggil).toHaveLength(1);
    expect(dipanggil[0]!.sistem).toBe(promptSistem(sesi.kelas, sesi.kit));
    expect(sesi.kit.sumber).toBe('IN_CLOUD');
    expect(sesi.kit.model).toBe(rekodKit.model);
    const semua = await db.murid.where('kelasId').equals(sesi.kelas.id).toArray();
    expect(sesi.murid).toHaveLength(semua.filter((m) => kiraPilihan(m, sesi.kelas, sesi.kit.band)).length);
    expect(sesi.murid.length).toBeGreaterThan(0);

    const d = await tulisDraf(sesi, 0);
    expect(d).toMatchObject({ muridId: sesi.murid[0]!.id, teks: '{"draf":1}' });
    expect(rekod[0]).toBe(sesi.murid[0]!.rekod);
    await expect(tulisDraf(sesi, sesi.murid.length)).rejects.toThrow();

    const r = SkemaRakaman.parse({ ...fixture, kelas: sesi.kelas.id, versi_prompt: sesi.versi_prompt, nano: { ...fixture.nano, draf: [d] } });
    const main = await mainRakaman(sesi.kelas.id, r);
    expect(main).toMatchObject({ status: 'siap', prompt_sama: true });
  });

  it('kit rakaman rosak atau penulis peranti tiada = lempar, tiada sesi separuh', async () => {
    await expect(sediakanRakam(namaContoh, { ...rekodKit, teks: 'bukan json' }, kilangPalsu([], []))).rejects.toThrow(/kit rakaman/);
    await expect(sediakanRakam(namaContoh, rekodKit, async () => null)).rejects.toThrow(/penulis peranti/);
  });
});
