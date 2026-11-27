// J32u (D106): peak-window rows in the J32u format (scripts/j32u.ts). Fixture rows are frozen copies of the raw harness shape.
import { describe, expect, it } from 'vitest';
import { hadHarian, ringkasJ32, tukar, type Mentah } from '../../scripts/j32u.ts';

const mentah = (o: Partial<Mentah>): Mentah => ({
  masa: '2026-11-27T17:30:00.000Z', tetingkap: 'puncak', http: [], model_setiap: [], badan: [], saat: 40, sumber_kit: 'TEMPLAT',
  app_check_http: [200], nama_murid_dalam_badan: 0, kanari_dalam_badan: 0, ...o,
});

describe('J32u rows', () => {
  it('groups HTTP statuses per model and names the model that answered', () => {
    const b = tukar(mentah({ http: [500, null, 200], model_setiap: ['a-lite', 'a-lite', 'b-flash'], sumber_kit: 'IN_CLOUD' }));
    expect(b.http).toEqual({ 'a-lite': [500, null], 'b-flash': [200] });
    expect(b.model_menjawab).toBe('b-flash');
    expect(b.tempoh_s).toBe(40);
    expect(Object.keys(b).some((k) => k.toLowerCase().startsWith('token'))).toBe(false);
  });
  it('no 200 = model_menjawab null', () => {
    expect(tukar(mentah({ http: [500, 429], model_setiap: ['a', 'b'] })).model_menjawab).toBeNull();
  });
  it('reads a daily limit only when the stored message names it', () => {
    expect(hadHarian(['Quota exceeded for metric: x_free_tier_requests, limit: 20, model: gemini-3.8-flash'])).toEqual([{ model: 'gemini-3.8-flash', limit: 20 }]);
    expect(hadHarian(['You exceeded your current quota, please check your plan and billing details.'])).toEqual([]);
  });
  it('summarises per date and window', () => {
    const r = ringkasJ32([
      tukar(mentah({ http: [200], model_setiap: ['a'], sumber_kit: 'IN_CLOUD' })),
      tukar(mentah({ masa: '2026-11-27T17:34:00.000Z', http: [500, 429], model_setiap: ['a', 'b'] })),
    ]);
    const t = r.tetingkap['2026-11-27 puncak']!;
    expect([t.n, t.k, t.median_s]).toEqual([2, 1, 40]);
    expect(t.model_menjawab).toEqual({ a: 1 });
    expect(t.http).toEqual({ a: { 200: 1, 500: 1 }, b: { 429: 1 } });
  });
});
