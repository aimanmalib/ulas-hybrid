// R57 (juri J57, D124): the free Gemini tier took 21 to 24 s per kit in our own j32 runs (and longer for the juri), so a 25 s
// limit per attempt cut live kits off. Each attempt now gets at least twice the slowest kit we measured, the J31 wait promise
// still holds, and the FAQ no longer promises retries.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import en from '../src/i18n/en.json';
import ms from '../src/i18n/ms.json';
import { aiConfig } from '../src/kit/config';
import { bajetTungguMs } from '../src/kit/cubaSemula';

const j32 = readFileSync('docs/bukti/j32/cuba.jsonl', 'utf8')
  .split('\n')
  .filter((l) => l.trim() !== '')
  .map((l) => JSON.parse(l) as { sumber_kit: string; tempoh_s: number; http: Record<string, (number | null)[]> });
// Only kits answered by a single attempt: there `tempoh_s` is the time of one request. A run with a timed-out first attempt
// (`[null, 200]`) measures the old 25 s cut-off plus the retry, not the model.
const satuCubaan = (r: (typeof j32)[number]) => Object.values(r.http).flat().length === 1;
const kitAwan = j32.filter((r) => r.sumber_kit === 'IN_CLOUD' && satuCubaan(r)).map((r) => r.tempoh_s);

describe('R57: cloud time limit fits the measured free tier', () => {
  it('j32 has measured cloud kits to compare against', () => {
    expect(kitAwan.length).toBeGreaterThan(0);
  });

  it('each attempt gets at least twice the slowest measured cloud kit', () => {
    expect(aiConfig.had_masa_s).toBeGreaterThanOrEqual(2 * Math.max(...kitAwan));
  });

  it('the total wait over all models still keeps the J31 promise', () => {
    expect(bajetTungguMs(aiConfig, aiConfig.model_awan.length)).toBeLessThanOrEqual(aiConfig.bajet_tunggu_awan_maks_s * 1000);
  });
});

describe('R57: FAQ text matches the behaviour', () => {
  it('laman.soal.3 says what happens when the cloud fails, without retries', () => {
    expect(en['laman.soal.3.teks']).not.toMatch(/retr/i);
    expect(ms['laman.soal.3.teks']).not.toMatch(/mencuba semula/i);
    expect(en['laman.soal.3.teks']).toMatch(/second model/);
    expect(ms['laman.soal.3.teks']).toMatch(/model kedua/);
  });

  it('no UI text promises retries', () => {
    for (const teks of Object.values(en)) expect(teks).not.toMatch(/\bretries\b/i);
  });
});
