// @vitest-environment node
// D48, D49: apiKey web Firebase dan site key App Check tidak berada dalam pohon git; binaan `production` sahaja
// menyuntiknya dari env atau fail state/ yang diabaikan git.
import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { kunciBinaanFirebase } from '../../vite.config.ts';

// Bentuk kunci yang pengimbas rahsia kenal: kunci API Google (AIza...) dan site key reCAPTCHA (6L... 40 aksara).
const bentukKunci = [/AIza[0-9A-Za-z_-]{20,}/, /\b6L[0-9A-Za-z_-]{38}\b/];

describe('kunci web Firebase (D48, D49)', () => {
  it('config/firebase.web.json tidak menyimpan apiKey atau site key', () => {
    const mentah = readFileSync('config/firebase.web.json', 'utf8');
    const f = JSON.parse(mentah) as { apiKey: string; app_check: { site_key: string } };
    expect(f.apiKey).toBe('');
    expect(f.app_check.site_key).toBe('');
    for (const r of bentukKunci) expect(mentah).not.toMatch(r);
  });

  it('mod selain production tidak pernah menyuntik kunci', () => {
    const env = { ULAS_FIREBASE_API_KEY: 'kunci-ujian-env', ULAS_APPCHECK_SITE_KEY: 'site-ujian-env' };
    for (const mod of ['test', 'e2e', 'development']) {
      expect(kunciBinaanFirebase(mod, env)).toEqual({ apiKey: '', siteKey: '' });
    }
  });

  it('production: env diutamakan, kemudian fail state, kedua-dua kosong = binaan templat', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ulas-kunci-'));
    try {
      const fail = join(dir, 'firebase.json');
      expect(kunciBinaanFirebase('production', {}, fail)).toEqual({ apiKey: '', siteKey: '' });
      writeFileSync(fail, JSON.stringify({ apiKey: 'kunci-ujian-fail', recaptchaSiteKey: 'site-ujian-fail' }));
      expect(kunciBinaanFirebase('production', {}, fail)).toEqual({ apiKey: 'kunci-ujian-fail', siteKey: 'site-ujian-fail' });
      const env = { ULAS_FIREBASE_API_KEY: 'kunci-ujian-env', ULAS_APPCHECK_SITE_KEY: 'site-ujian-env' };
      expect(kunciBinaanFirebase('production', env, fail)).toEqual({ apiKey: 'kunci-ujian-env', siteKey: 'site-ujian-env' });
      writeFileSync(fail, JSON.stringify({ apiKey: 7, recaptchaSiteKey: 8 }));
      expect(kunciBinaanFirebase('production', {}, fail)).toEqual({ apiKey: '', siteKey: '' });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('production: apiKey tanpa site key App Check = binaan gagal (awan tanpa App Check = 401 senyap)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ulas-kunci-'));
    try {
      const fail = join(dir, 'firebase.json');
      writeFileSync(fail, JSON.stringify({ apiKey: 'kunci-ujian-fail' }));
      expect(() => kunciBinaanFirebase('production', {}, fail)).toThrow(/site key App Check kosong/);
      expect(() => kunciBinaanFirebase('production', { ULAS_FIREBASE_API_KEY: 'k' }, join(dir, 'tiada.json'))).toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
