// Pengerasan ralat kit (P5, PRD §7): kuota, App Check, luar talian dikelaskan; luar talian tidak memakan had kadar.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appConfig } from '../src/config';
import { terjemah, type KunciTeks } from '../src/i18n';
import { db } from '../src/kelas/db';
import type { Kelas } from '../src/kelas/skema';
import type { JawapanAwan, PenghantarAwan } from '../src/keluar/hantarAwan';
import { kelasRalatAwan } from '../src/kit/ralat';
import { tulisKit } from '../src/kit/tulisKit';

const CORAK = { kuota: ['429', 'RESOURCE_EXHAUSTED'], app_check: ['appCheck/', '403'] };

describe('kelasRalatAwan', () => {
  it.each([
    ['[429 ] Resource has been exhausted', true, 'kuota'],
    ['got status: RESOURCE_EXHAUSTED', true, 'kuota'],
    ['AppCheck: appCheck/fetch-status-error', true, 'app_check'],
    ['[403 ] Firebase App Check token is invalid', true, 'app_check'],
    ['Failed to fetch', true, 'awan_gagal'],
    ['[429 ] apa-apa', false, 'luar_talian'],
  ] as const)('%s (dalam talian %s) = %s', (mesej, talian, sebab) => {
    expect(kelasRalatAwan(mesej, talian, CORAK)).toBe(sebab);
  });

  // J31: kod HTTP memutuskan. Mesej 500 "high demand" yang kebetulan menyebut 403 bukan App Check; 401/403 sahaja App Check.
  it.each([
    [500, 'awan_gagal'],
    [503, 'awan_gagal'],
    [429, 'kuota'],
    [401, 'app_check'],
    [403, 'app_check'],
  ] as const)('HTTP %s = %s walaupun mesej menyebut 403', (http, sebab) => {
    expect(kelasRalatAwan(`[${http} ] model high demand (ref 403)`, true, CORAK, http, [401, 403], [429])).toBe(sebab);
  });

  it('J31: kod kuota dibaca dari config (http_kuota), bukan tertanam', async () => {
    const { aiConfig } = await import('../src/kit/config');
    for (const kod of aiConfig.http_kuota) expect(kelasRalatAwan('x', true, CORAK, kod)).toBe('kuota');
    expect(kelasRalatAwan('x', true, CORAK, 429, [401, 403], [])).toBe('awan_gagal');
    expect(kelasRalatAwan('x', true, CORAK, 418, [401, 403], [418])).toBe('kuota');
  });

  it('J31: setiap kod http_sibuk config ada teks sibuk BM dan EN yang menyebut kodnya', async () => {
    const { aiConfig } = await import('../src/kit/config');
    for (const kod of aiConfig.http_sibuk) {
      const k = `kit.sibuk.${kod}` as KunciTeks;
      const umum = (b: 'ms' | 'en') => terjemah(b, 'kit.sibuk' as KunciTeks, { http: kod });
      for (const b of ['ms', 'en'] as const) expect(terjemah(b, k) === k ? umum(b) : terjemah(b, k)).toContain(`HTTP ${kod}`);
    }
  });

  it('corak config lalai: kuota didahulukan; setiap sebab ada teks BM dan EN', () => {
    expect(kelasRalatAwan('429 quota', true)).toBe('kuota');
    for (const s of ['luar_talian', 'kuota', 'app_check', 'awan_gagal']) {
      const k = `kit.sebab.${s}` as KunciTeks;
      expect(terjemah('ms', k)).not.toBe(k);
      expect(terjemah('en', k)).not.toBe(k);
    }
  });
});

describe('tulisKit: kegagalan awan', () => {
  const jam = 2_000_000;
  const kelas: Kelas = {
    id: 'k1', nama: 'Ujian', subjek: 'Sains', tahap: 'Tahun 4', penggal: 'Penggal 1', topik: 'Haiwan', nada: 'mesra', bahasa: 'both',
    panjang: 'pendek', komponen: [{ kod: 'A', nama: 'Amali', min: 0, maks: 100 }], kitId: null, dicipta: 1, dikemaskini: 1,
  };
  const gagal = (mesej: string): PenghantarAwan => ({
    model: 'model-ujian',
    hantar: vi.fn<(json: string) => Promise<JawapanAwan>>(async () => {
      throw new Error(mesej);
    }),
  });

  beforeEach(async () => {
    localStorage.clear();
    await Promise.all(db.tables.map((t) => t.clear()));
    await db.kelas.add(kelas);
  });

  it('kuota: kit TEMPLAT bersebab kuota, had kadar tetap dikira (permintaan sampai ke awan)', async () => {
    const h = await tulisKit('k1', { penghantar: async () => gagal('[429 ] RESOURCE_EXHAUSTED'), jam: () => jam, dalamTalian: () => true });
    expect(h).toMatchObject({ status: 'siap', sebab: 'kuota', kit: { sumber: 'TEMPLAT' } });
    expect(localStorage.getItem(appConfig.kunci_storan.kit_terakhir)).toBe(String(jam));
  });

  it('App Check: sebab app_check', async () => {
    const h = await tulisKit('k1', { penghantar: async () => gagal('appCheck/recaptcha-error'), jam: () => jam, dalamTalian: () => true });
    expect(h).toMatchObject({ status: 'siap', sebab: 'app_check' });
  });

  it('luar talian: sebab luar_talian dan had kadar dipulihkan supaya guru boleh cuba semula serta-merta', async () => {
    localStorage.setItem(appConfig.kunci_storan.kit_terakhir, '5');
    const h = await tulisKit('k1', { penghantar: async () => gagal('Failed to fetch'), jam: () => jam, dalamTalian: () => false });
    expect(h).toMatchObject({ status: 'siap', sebab: 'luar_talian' });
    expect(localStorage.getItem(appConfig.kunci_storan.kit_terakhir)).toBe('5');
    const lagi = await tulisKit('k1', { paksa: true, penghantar: async () => gagal('Failed to fetch'), jam: () => jam + 1000, dalamTalian: () => false });
    expect(lagi.status).toBe('siap');
  });
});
