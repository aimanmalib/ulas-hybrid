// @vitest-environment node
// J31h (D88): the real-Chrome cloud measurement names each attempt's window from config and summarises per window (hasil.json).
import { describe, expect, it } from 'vitest';
import { ringkas, tetingkapPada } from '../../scripts/ukur-awan-chrome.ts';

const tetingkap = { puncak: [17, 19] as [number, number], luar: [4, 12] as [number, number] };
const baris = (masa: string, t: string, sumber: string, saat: number | null, bait = 7000) =>
  ({ masa, tetingkap: t, http: [], sumber_kit: sumber, saat, bait_hantar: bait });

describe('ukur awan Chrome (J31h)', () => {
  it('window comes from the configured UTC hours, end hour excluded', () => {
    expect(tetingkapPada(new Date('2026-11-25T17:00:00Z'), tetingkap)).toBe('puncak');
    expect(tetingkapPada(new Date('2026-11-25T18:59:59Z'), tetingkap)).toBe('puncak');
    expect(tetingkapPada(new Date('2026-11-25T19:00:00Z'), tetingkap)).toBeNull();
    expect(tetingkapPada(new Date('2026-11-25T04:00:00Z'), tetingkap)).toBe('luar');
    expect(tetingkapPada(new Date('2026-11-25T12:00:00Z'), tetingkap)).toBeNull();
  });

  it('counts only IN_CLOUD kits as successes; median seconds over successes; version A with one window, C with two', () => {
    const satu = [
      baris('2026-11-25T05:00:00Z', 'luar', 'IN_CLOUD', 30),
      baris('2026-11-25T05:04:00Z', 'luar', 'TEMPLAT', 120),
      baris('2026-11-25T05:08:00Z', 'luar', 'IN_CLOUD', 50, 7400),
    ];
    const a = ringkas(satu);
    expect(a.versi).toBe('A');
    expect(a.kejayaan).toBe(2);
    expect(a.median_s).toBe(40);
    expect(a.tetingkap.luar).toMatchObject({ n: 3, kejayaan: 2, median_s: 40, median_bait_hantar: 7000 });
    const c = ringkas([...satu, baris('2026-11-25T17:10:00Z', 'puncak', 'ON_DEVICE', 200)]);
    expect(c.versi).toBe('C');
    expect(c.tetingkap.puncak).toMatchObject({ n: 1, kejayaan: 0, median_s: null });
  });
});
