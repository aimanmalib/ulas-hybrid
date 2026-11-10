import { describe, expect, it } from 'vitest';
import mentah from '../config/app.json';
import { SkemaAppConfig, appConfig } from '../src/config';

describe('config/app.json', () => {
  it('sah terhadap skema', () => {
    expect(SkemaAppConfig.safeParse(mentah).success).toBe(true);
    expect(appConfig.bahasa).toContain(appConfig.bahasa_lalai);
  });

  it('menolak medan tidak dikenali dan julat terbalik', () => {
    expect(SkemaAppConfig.safeParse({ ...mentah, lebih: 1 }).success).toBe(false);
    const terbalik = structuredClone(mentah);
    terbalik.panjang_ulasan.pendek = { min_perkataan: 50, maks_perkataan: 10 };
    expect(SkemaAppConfig.safeParse(terbalik).success).toBe(false);
  });
});
