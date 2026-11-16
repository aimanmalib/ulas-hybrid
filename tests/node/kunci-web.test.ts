// @vitest-environment node
// D48: apiKey web Firebase tidak berada dalam pohon git; binaan `production` sahaja menyuntiknya dari env atau fail state/.
import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { kunciWebFirebase } from '../../vite.config.ts';

describe('kunci web Firebase (D48)', () => {
  it('config/firebase.web.json tidak menyimpan apiKey', () => {
    const f = JSON.parse(readFileSync('config/firebase.web.json', 'utf8')) as { apiKey: string };
    expect(f.apiKey).toBe('');
  });

  it('mod selain production tidak pernah menyuntik kunci', () => {
    for (const mod of ['test', 'e2e', 'development']) {
      expect(kunciWebFirebase(mod, { ULAS_FIREBASE_API_KEY: 'kunci-ujian-env' })).toBe('');
    }
  });

  it('production: env diutamakan, kemudian fail state, tiada = kosong', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ulas-kunci-'));
    try {
      const fail = join(dir, 'firebase.json');
      expect(kunciWebFirebase('production', {}, fail)).toBe('');
      writeFileSync(fail, JSON.stringify({ apiKey: 'kunci-ujian-fail' }));
      expect(kunciWebFirebase('production', {}, fail)).toBe('kunci-ujian-fail');
      expect(kunciWebFirebase('production', { ULAS_FIREBASE_API_KEY: 'kunci-ujian-env' }, fail)).toBe('kunci-ujian-env');
      writeFileSync(fail, JSON.stringify({ apiKey: 7 }));
      expect(kunciWebFirebase('production', {}, fail)).toBe('');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
