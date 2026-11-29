import { describe, expect, it } from 'vitest';
import { JADUAL_LALUAN, binaLaluan, padankan } from '../src/app/laluan';
import ms from '../src/i18n/ms.json';

describe('laluan 8 skrin PRD §4.1 + laluan juri J57', () => {
  it('lapan skrin + /judge, nama unik', () => {
    expect(JADUAL_LALUAN).toHaveLength(9);
    expect(new Set(JADUAL_LALUAN.map((l) => l.nama)).size).toBe(9);
  });

  it.each([
    ['/', 'laman', {}],
    ['/kelas/abc/murid', 'murid', { id: 'abc' }],
    ['/kelas/abc/konteks', 'konteks', { id: 'abc' }],
    ['/kelas/abc/kit', 'kit', { id: 'abc' }],
    ['/kelas/abc/ulasan/', 'ulasan', { id: 'abc' }],
    ['/kelas/a%20b/eksport?x=1', 'eksport', { id: 'a b' }],
    ['/keluar', 'keluar', {}],
    ['/had#atas', 'had', {}],
    ['/judge', 'juri', {}],
    ['/kelas/abc', 'tidak_jumpa', {}],
    ['/tiada', 'tidak_jumpa', {}],
  ])('%s -> %s', (laluan, nama, param) => {
    const p = padankan(laluan);
    expect(p.nama).toBe(nama);
    expect(p.param).toEqual(param);
  });

  it('binaLaluan pergi-balik dengan padankan', () => {
    for (const l of JADUAL_LALUAN) {
      const alamat = binaLaluan(l.nama, { id: 'k/1' });
      expect(padankan(alamat).nama).toBe(l.nama);
    }
    expect(() => binaLaluan('murid')).toThrow('parameter tiada');
  });

  it('setiap skrin selain laman ada tajuk + ringkasan i18n', () => {
    for (const nama of [...JADUAL_LALUAN.map((l) => l.nama).filter((n) => n !== 'laman'), 'tidak_jumpa']) {
      expect(ms).toHaveProperty(`${nama}.tajuk`);
      expect(ms).toHaveProperty(`${nama}.ringkasan`);
    }
  });
});
