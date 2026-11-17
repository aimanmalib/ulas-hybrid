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

  it('aliran gagal dipapar sebagai gagal, bukan disenyapkan', () => {
    const a = salin(asal);
    a.pw!.chromium_rakaman!.ralat = 'TimeoutError: ujian';
    a.nano!.ralat = 'tamat masa';
    const t = janaBukti(a);
    expect(t).toContain('**gagal**: TimeoutError: ujian');
    expect(t).toContain('**gagal**: tamat masa');
  });
});
