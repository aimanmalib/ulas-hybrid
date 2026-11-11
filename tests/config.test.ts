import { describe, expect, it } from 'vitest';
import mentah from '../config/app.json';
import mentahKelas from '../config/kelas.json';
import mentahCorak from '../config/corak.json';
import { SkemaAppConfig, SkemaCorakConfig, SkemaKelasConfig, appConfig } from '../src/config';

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


describe('config/kelas.json + corak.json', () => {
  it('sah, ketat, dan nada lalai mesti dalam senarai nada', () => {
    expect(SkemaKelasConfig.safeParse(mentahKelas).success).toBe(true);
    expect(SkemaKelasConfig.safeParse({ ...mentahKelas, lebih: 1 }).success).toBe(false);
    expect(SkemaKelasConfig.safeParse({ ...mentahKelas, kelas_baharu: { ...mentahKelas.kelas_baharu, nada: 'garang' } }).success).toBe(false);
  });

  it('setiap corak ialah RegExp sah', () => {
    const c = SkemaCorakConfig.parse(mentahCorak);
    for (const r of [c.mykad, c.telefon_my, c.emel]) expect(() => new RegExp(r)).not.toThrow();
  });
});

describe('config/keluar.json', () => {
  it('sah dan ketat', async () => {
    const { SkemaKeluarConfig } = await import('../src/config');
    const mentahKeluar = (await import('../config/keluar.json')).default;
    expect(SkemaKeluarConfig.safeParse(mentahKeluar).success).toBe(true);
    expect(SkemaKeluarConfig.safeParse({ ...mentahKeluar, lebih: 1 }).success).toBe(false);
  });
});
