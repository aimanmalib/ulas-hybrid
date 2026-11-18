// @vitest-environment node
// P5h: docs/BUKTI-2.2.md dijana dari fail bukti (scripts/tulis-bukti-22.ts). Fail dikomit = output penjana atas bukti dikomit; mengubah
// satu nilai input mengubah sel yang memautnya; ambang dibaca dari config, bukan kod; status "tidak lulus" muncul bila ambang dilanggar.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bacaInputBukti, janaBukti, type InputBukti } from '../../scripts/tulis-bukti-22.ts';

const akar = join(__dirname, '../..');
const salin = (i: InputBukti): InputBukti => JSON.parse(JSON.stringify(i)) as InputBukti;

describe('BUKTI-2.2.md (P5h)', () => {
  const asal = bacaInputBukti(akar);

  it('fail dikomit = output penjana atas bukti dikomit (tiada suntingan tangan)', () => {
    expect(readFileSync(join(akar, 'docs/BUKTI-2.2.md'), 'utf8')).toBe(janaBukti(asal));
  });

  it('setiap aliran dan Lighthouse ada dalam bukti dikomit', () => {
    expect(Object.keys(asal.pw ?? {}).sort()).toEqual(['chromium_import_templat', 'chromium_rakaman', 'webkit_iphone13_templat']);
    expect(asal.nano).not.toBeNull();
    // Setiap larian aliran Chrome dilapor (bukan hanya yang terbaik); larian terakhir = aliran-nano.json.
    expect(asal.nanoSemua.length).toBeGreaterThanOrEqual(3);
    expect(asal.nanoSemua.at(-1)!.fail).toBe('aliran-nano.json');
    expect(asal.lh).not.toBeNull();
    expect(asal.lhDepot).not.toBeNull();
  });

  it('nilai input mengubah sel: masa templat, bait awan, sumber ulasan Nano, median Lighthouse', () => {
    const t0 = janaBukti(asal);
    const a = salin(asal);
    a.pw!.chromium_import_templat!.saat_jana_templat_30 = 9.87;
    a.pw!.webkit_iphone13_templat!.bait_badan_ai_logic = [99999];
    a.nano!.sumber_ulasan = { 'Generated on device': 11, Template: 19 };
    const p = Object.values(a.lhDepot!.profil)[0]!;
    p.median.prestasi = 12;
    const t1 = janaBukti(a);
    expect(t1).not.toBe(t0);
    expect(t1).toContain('9.9 s');
    expect(t1).toContain('99999 bait');
    expect(t1).toContain('Generated on device 11, Template 19');
    expect(t1).toContain('prestasi 12,');
    expect(t1.match(/\*\*tidak lulus\*\*/g)!.length).toBeGreaterThan(t0.match(/\*\*tidak lulus\*\*/g)?.length ?? 0);
  });

  it('ambang dari config/ukuran.json: menaikkan had peranti mengubah status masa Nano', () => {
    const a = salin(asal);
    a.ambang.peranti_30_minit_maks = 1000;
    expect(janaBukti(a)).toContain('≤ 1000 minit');
  });

  it('J11: masa pengelas nota ditambah pada masa draf peranti; tanpa fail pengelas, ayat berkata tidak diukur', () => {
    const a = salin(asal);
    a.drafMs = [300_000, 240_000];
    a.pemerhatianMs = [30_000, 30_000];
    a.ambang.peranti_30_minit_maks = 10;
    const t = janaBukti(a);
    expect(t).toContain('2 draf + 2 panggilan pengelas nota (J11), 10.0 minit (540 s draf + 60 s pengelas)');
    expect(t).toContain('pengelas)](MEASUREMENTS.md) | ≤ 10 minit | lulus |');
    a.pemerhatianMs = [30_000, 31_000]; // 601 s: the classifier alone pushes the class over the limit
    expect(janaBukti(a)).toContain('61 s pengelas)](MEASUREMENTS.md) | ≤ 10 minit | **tidak lulus** |');
    a.pemerhatianMs = null;
    expect(janaBukti(a)).toContain('pengelas nota J11 tidak diukur dalam larian ini');
  });

  it('aliran gagal dipapar sebagai gagal, bukan disenyapkan', () => {
    const a = salin(asal);
    a.pw!.chromium_rakaman!.ralat = 'TimeoutError: ujian';
    a.nano!.ralat = 'tamat masa';
    const t = janaBukti(a);
    expect(t).toContain('**gagal**: TimeoutError: ujian');
    expect(t).toContain('**gagal**: tamat masa');
  });

  it('kadar draf peranti dan kegagalan model: sebab dipapar, ambang config, sebab tidak direkod = tidak lulus', () => {
    const a = salin(asal);
    a.ambang.draf_peranti_dipakai_peratus_min = 70;
    a.ambang.peranti_gagal_maks = 0;
    a.nanoSemua = [{ fail: 'aliran-nano.json', a: a.nano! }];
    a.nano!.jatuhan_templat = {
      ulasan: 30, draf_peranti: 19, templat: 11, draf_ditolak: 10, peranti_gagal: 1, peranti_gagal_pengecualian: 1,
      peranti_gagal_jawapan_tidak_sah: 0, sebab_tolak: { kemajuan_tanpa_data: 6, pujian_kuat: 4 }, pengecualian: { 'UnknownError: kErrorUnknown': 1 },
    };
    const t = janaBukti(a);
    expect(t).toMatch(/19 daripada 30 \(63%\); templat 11: pengesah menolak 10 \(kemajuan_tanpa_data 6, pujian_kuat 4\), model tidak menjawab 1.*\| ≥ 70% \| \*\*tidak lulus\*\* \|/);
    expect(t).toMatch(/1: pengecualian 1 \(UnknownError: kErrorUnknown 1\), jawapan tidak sah 0.*\| ≤ 0 \| \*\*tidak lulus\*\* \|/);
    a.nano!.jatuhan_templat = { ...a.nano!.jatuhan_templat, draf_peranti: 23, templat: 7, draf_ditolak: 7, peranti_gagal: 0, peranti_gagal_pengecualian: 0, pengecualian: {} };
    a.ambang.draf_peranti_dipakai_peratus_min = 75;
    const t2 = janaBukti(a);
    expect(t2).toMatch(/23 daripada 30 \(77%\).*\| ≥ 75% \| lulus \|/);
    expect(t2).toMatch(/0: pengecualian 0, jawapan tidak sah 0.*\| ≤ 0 \| lulus \|/);
    delete a.nano!.jatuhan_templat;
    expect(janaBukti(a)).toMatch(/sebab setiap templat tidak direkod.*\*\*tidak lulus\*\*/);
  });
});
