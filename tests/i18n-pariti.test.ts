import { describe, expect, it } from 'vitest';
import ms from '../src/i18n/ms.json';
import en from '../src/i18n/en.json';
import { terjemah } from '../src/i18n';

const pemegang = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('pariti i18n ms/en', () => {
  it('kunci sama dalam urutan sama', () => {
    expect(Object.keys(en)).toEqual(Object.keys(ms));
  });

  it('tiada teks kosong', () => {
    for (const [bahasa, kamus] of Object.entries({ ms, en })) {
      for (const [k, v] of Object.entries(kamus)) expect(v.trim(), `${bahasa}:${k}`).not.toBe('');
    }
  });

  it('pemegang tempat {x} sama dalam kedua-dua bahasa', () => {
    for (const k of Object.keys(ms) as (keyof typeof ms)[]) expect(pemegang(en[k]), k).toEqual(pemegang(ms[k]));
  });

  it('tiada tanda seru atau sengkang panjang (gaya teks rumah)', () => {
    for (const v of [...Object.values(ms), ...Object.values(en)]) expect(v).not.toMatch(/[!—]/);
  });
});

describe('terjemah', () => {
  it('menggantikan pemegang tempat dan membiarkan yang tiada nilai', () => {
    expect(terjemah('en', 'tidak_jumpa.ringkasan', { laluan: '/x' })).toBe('The address /x is not part of this app.');
    expect(terjemah('ms', 'tidak_jumpa.ringkasan')).toContain('{laluan}');
  });
});
