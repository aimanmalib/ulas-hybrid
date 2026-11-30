// PL-58 (kit pemenang; D142 S3 found two README line links that had drifted after a code edit): every README link to a code
// line (`file#Lnn`) is pinned to the code that line must hold. A change that shifts a line fails here, not in front of a judge.
// A new line link in the README must be added to SASARAN.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Paths are relative to the repository root, where vitest runs (same as the other tests in tests/node/).
const baca = (fail: string) => readFileSync(fail, 'utf8');

/** Link target → text that must be on that line. */
const SASARAN: Record<string, string> = {
  'src/kit/awan.ts#L43': 'initializeAppCheck(',
  'src/kit/awan.ts#L60': 'getGenerativeModel(',
  'src/kit/peranti.ts#L40': 'InferenceMode.ONLY_ON_DEVICE',
  'src/kit/ubahFrasa.ts#L74': 'getGenerativeModel(',
  'src/kit/remoteConfig.ts#L133': 'fetchAndActivate(',
  'src/keluar/hantarAwan.ts#L84': 'export async function hantarAwan(',
  'src/keluar/hantarAwan.ts#L197': 'export function pasangPengawalFetch(',
  'src/ulasan/peranti.ts#L39': 'getGenerativeModel(',
  'src/ulasan/peranti.ts#L51': 'initializeDeviceModel(',
  'src/ulasan/peranti.ts#L55': 'inferenceSource',
  'src/ulasan/KadHibrid.tsx#L26': 'export function ringkasHibrid(',
};

const pautan = [...baca('README.md').matchAll(/\]\(((?:src|scripts|config)\/[^)#\s]+#L\d+)\)/g)].map((m) => m[1]);

describe('README code-line links (PL-58)', () => {
  it('every line link in the README is listed here, and every listed link is still in the README', () => {
    expect(pautan.length).toBeGreaterThan(0);
    expect(new Set(pautan)).toEqual(new Set(Object.keys(SASARAN)));
  });

  it.each(Object.entries(SASARAN))('%s still points at %s', (sasaran, kod) => {
    const [fail, baris] = sasaran.split('#L');
    expect(baca(fail).split('\n')[Number(baris) - 1] ?? '').toContain(kod);
  });
});
