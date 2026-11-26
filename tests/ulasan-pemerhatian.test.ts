import { describe, expect, it } from 'vitest';
import set from './fixtures/nota-berlabel.json';
import {
  huraiPemerhatian,
  ketepatan,
  kodPemerhatian,
  pemerhatianConfig,
  promptNota,
  promptSistemPemerhatian,
  skemaPemerhatian,
} from '../src/ulasan/pemerhatian';

const kod = kodPemerhatian();

describe('J11 pemerhatian: skema dan hurai', () => {
  it('responseConstraint = enum kod config, 0 hingga maks', () => {
    const s = skemaPemerhatian() as { properties: { pemerhatian: { items: { enum: string[] }; minItems: number; maxItems: number } } };
    expect(s.properties.pemerhatian.items.enum).toEqual(kod);
    expect(s.properties.pemerhatian.minItems).toBe(0);
    expect(s.properties.pemerhatian.maxItems).toBe(pemerhatianConfig.maks);
  });

  it('hurai: kod sah, pendua dibuang, dipotong pada maks; luar senarai atau bentuk salah = null', () => {
    expect(huraiPemerhatian(JSON.stringify({ pemerhatian: [kod[0], kod[0], kod[1]] }))).toEqual([kod[0], kod[1]]);
    expect(huraiPemerhatian('```json\n{"pemerhatian": []}\n```')).toEqual([]);
    expect(huraiPemerhatian(JSON.stringify({ pemerhatian: kod }))?.length).toBe(pemerhatianConfig.maks);
    expect(huraiPemerhatian(JSON.stringify({ pemerhatian: ['bukan_kod'] }))).toBeNull();
    expect(huraiPemerhatian('{"pemerhatian": "confident"}')).toBeNull();
    expect(huraiPemerhatian('bukan json')).toBeNull();
  });

  it('prompt sistem menyenaraikan setiap kod; prompt nota hanya nota (tiada nama atau markah)', () => {
    const p = promptSistemPemerhatian();
    for (const k of kod) expect(p).toContain(`- ${k}:`);
    expect(promptNota('  Malu bertanya. ')).toBe('Teacher note: Malu bertanya.');
  });
});

describe('J11 set berlabel', () => {
  it('nota sintetik, BM dan EN, label dalam senarai kod dan <= maks, ada nota tanpa pemerhatian', () => {
    expect(set.sintetik).toBe(true);
    // J11: 60 nota; J38 (D104): + 24 (12 bagi setiap kod writes_well dan short_sentences).
    expect(set.nota).toHaveLength(84);
    expect(new Set(set.nota.map((n) => n.id)).size).toBe(set.nota.length);
    for (const n of set.nota) {
      expect(['ms', 'en']).toContain(n.bahasa);
      expect(n.label.length).toBeLessThanOrEqual(pemerhatianConfig.maks);
      for (const l of n.label) expect(kod).toContain(l);
    }
    expect(set.nota.some((n) => n.label.length === 0)).toBe(true);
    // Setiap kod muncul dalam kedua-dua bahasa: gerbang menilai setiap pemerhatian, bukan beberapa yang mudah.
    for (const k of kod) for (const b of ['ms', 'en']) expect(set.nota.some((n) => n.bahasa === b && n.label.includes(k))).toBe(true);
    // J38: setiap kod baharu >= 10 nota berlabel (PELAN J38).
    for (const k of ['writes_well', 'short_sentences']) {
      expect(kod).toContain(k);
      expect(set.nota.filter((n) => n.label.includes(k)).length, k).toBeGreaterThanOrEqual(10);
    }
  });
});

describe('J11 ketepatan', () => {
  it('tepat = set sama; tertib tidak penting; null = salah; tiada_palsu mengira ramalan tanpa kod lebihan', () => {
    const r = ketepatan([
      { label: ['a', 'b'], ramalan: ['b', 'a'] },
      { label: [], ramalan: [] },
      { label: ['a'], ramalan: [] },
      { label: ['a'], ramalan: ['a', 'c'] },
      { label: ['a'], ramalan: null },
    ]);
    expect(r).toEqual({ n: 5, tepat: 2, tiada_palsu: 3, pecahan: 0.4 });
    expect(ketepatan([]).pecahan).toBe(0);
  });
});

describe('J11 teks UI', () => {
  it('setiap kod config ada label BM dan EN (kod baharu dalam config tanpa label = merah)', async () => {
    const ms = (await import('../src/i18n/ms.json')).default as Record<string, string>;
    const en = (await import('../src/i18n/en.json')).default as Record<string, string>;
    for (const k of kod) for (const t of [ms, en]) expect(t[`pemerhatian.kod.${k}`], k).toBeTruthy();
  });
});
