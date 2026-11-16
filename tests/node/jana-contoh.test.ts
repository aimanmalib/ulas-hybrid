import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { janaKelas, prng } from '../../scripts/jana-contoh.ts';

const cfg = JSON.parse(readFileSync('config/contoh.json', 'utf8'));

describe('kelas contoh sintetik', () => {
  it('prng berbenih menghasilkan jujukan sama', () => {
    const a = prng(7); const b = prng(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('fail dalam data/contoh sama dengan output penjana (benih tetap)', () => {
    for (const k of cfg.kelas) {
      const fail = JSON.parse(readFileSync(`data/contoh/${k.fail}`, 'utf8'));
      expect(fail.murid).toEqual(janaKelas(cfg, k).murid);
      expect(fail.sintetik).toBe(true);
    }
  });

  it('setiap kelas: bilangan murid ikut config, nama unik, markah dalam julat, kanari terpasang', () => {
    for (const k of cfg.kelas) {
      const { murid } = janaKelas(cfg, k);
      expect(murid).toHaveLength(cfg.bilangan_murid);
      expect(new Set(murid.map((m) => m.nama)).size).toBe(murid.length);
      for (const m of murid) for (const c of k.kelas.komponen) {
        expect(m.markah[c.kod]).toBeGreaterThanOrEqual(c.min);
        expect(m.markah[c.kod]).toBeLessThanOrEqual(c.maks);
      }
      const teks = JSON.stringify(murid);
      for (const kn of cfg.kanari.filter((x: { kelas: string }) => x.kelas === k.kelas.id)) expect(teks).toContain(kn.nilai);
    }
    expect(cfg.kanari).toHaveLength(6);
  });

  it('kelas nota EN (J4): nota guru EN kecuali murid nota_ms_indeks yang kekal BM; kelas nota BM tidak berubah', () => {
    for (const k of cfg.kelas) {
      const { murid } = janaKelas(cfg, k);
      const notaBm = murid.map((m, i) => [i, cfg.nota.some((n: { ms: string }) => m.nota.startsWith(n.ms))] as const);
      if (k.nota_bahasa === 'en') {
        expect(k.nota_ms_indeks?.length).toBeGreaterThan(0);
        expect(notaBm.filter(([, b]) => b).map(([i]) => i)).toEqual(k.nota_ms_indeks);
        murid.forEach((m, i) => k.nota_ms_indeks.includes(i) || expect(m.nota.startsWith(m.nota_en.split(' ')[0]!)).toBe(true));
      } else {
        expect(notaBm.every(([, b]) => b)).toBe(true);
      }
    }
    expect(cfg.kelas.some((k: { nota_bahasa?: string }) => k.nota_bahasa === 'en')).toBe(true);
  });
});

