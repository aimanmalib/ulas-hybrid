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

  it('bentuk tunggal: n = 1 memakai <kunci>.satu bila wujud; n lain dan kunci tanpa .satu memakai teks asal', () => {
    expect(terjemah('en', 'ulasan.semula.kekal', { n: 1 })).toBe('1 comment you edited is kept and not regenerated.');
    expect(terjemah('en', 'ulasan.semula.kekal', { n: 2 })).toBe('2 comments you edited are kept and not regenerated.');
    expect(terjemah('en', 'murid.kiraan', { n: 1, had: 40 })).toBe('1 of 40 students');
    expect(terjemah('en', 'murid.kiraan_ralat', { n: 1 })).toBe('1 needs fixing');
    expect(terjemah('en', 'murid.kiraan_ralat', { n: 2 })).toBe('2 need fixing');
    expect(terjemah('en', 'ulasan.dilangkau', { n: 1 })).toBe('1 needs fixing');
    expect(terjemah('en', 'murid.kiraan_amaran', { n: 1 })).toBe('1 with a warning');
    expect(terjemah('en', 'murid.kiraan_amaran', { n: 3 })).toBe('3 with warnings');
  });

  it('setiap <kunci>.satu ada kunci asal dan pemegang tempat yang sama', () => {
    for (const kamus of [ms, en] as Record<string, string>[]) {
      for (const k of Object.keys(kamus).filter((x) => x.endsWith('.satu'))) {
        const asal = k.slice(0, -'.satu'.length);
        expect(kamus[asal], k).toBeDefined();
        expect(pemegang(kamus[k]!), k).toEqual(pemegang(kamus[asal]!));
      }
    }
  });
});
