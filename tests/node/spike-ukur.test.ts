import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { bandDari, bilPerkataan, cariKanari, kehadiranDari, median, pilihanDeterministik, promptMurid, promptSistem, ringkas, semak,
  skemaPilihan } from '../../e2e/nano/ukur.ts';
import type { Kelas, Murid, SpikeConfig } from '../../e2e/nano/ukur.ts';

// Fixture beku: bentuk config spike sebenar, nilai tetap di sini supaya ujian tidak bergantung pada nilai config yang boleh diubah.
const cfg: SpikeConfig = {
  maks_perkataan_draf: 20, pemegang_nama: '[NAME]',
  band: [{ kod: 'B1', julat: [0, 49] }, { kod: 'B2', julat: [50, 74] }, { kod: 'B3', julat: [75, 100] }],
  kehadiran_peratus_min: { baik: 90, sederhana: 75 },
  ambang: { tersedia_minit: 20, json_sah: 0.95, en_boleh_pakai: 0.7, band_selari: 0.9, notsupported_maks: 0.2, median_s: 15, maks_s: 40, kanari: 0 },
};
const kelas: Kelas = { id: 'k', nama: 'K', subjek: 'English', tahap: 'Year 4', topik: 't',
  komponen: [{ kod: 'R', nama: 'Reading', min: 0, maks: 100 }, { kod: 'W', nama: 'Writing', min: 0, maks: 50 }] };
const murid: Murid = { id: 'm1', nama: 'Kanariah binti Ujiman', markah: { R: 80, W: 40 }, kehadiran: { hadir: 50, jumlah: 60 },
  nota: 'Nota BM 991332-98-7601.', nota_en: 'Note EN.' };
const jawapan = (o: object) => ({ ok: true, teks: JSON.stringify(o), ms: 12_000 });
const sah = { band: 'B3', kekuatan: ['R'], langkah: 'W', kehadiran: 'sederhana', draf_en: '[NAME] reads well and should write longer sentences.' };

describe('ukur spike Nano', () => {
  it('band dan kehadiran dikira dari peratus komponen', () => {
    expect(bandDari(80, cfg.band)).toBe('B3');
    expect(bandDari(50, cfg.band)).toBe('B2');
    expect(() => bandDari(101, cfg.band)).toThrow();
    expect(kehadiranDari(murid, cfg)).toBe('sederhana');
  });

  it('prompt murid tidak membawa nama murid', () => {
    const p = promptMurid(murid, kelas, 'en');
    expect(p).not.toContain('Kanariah');
    expect(p).toContain('Average: 80 percent');
    expect(promptMurid(murid, kelas, 'ms')).toContain('Nota BM');
  });

  it('skema mengehadkan enum kepada band dan komponen kelas', () => {
    const s = skemaPilihan(kelas, cfg) as { properties: { band: { enum: string[] }; langkah: { enum: string[] } } };
    expect(s.properties.band.enum).toEqual(['B1', 'B2', 'B3']);
    expect(s.properties.langkah.enum).toEqual(['R', 'W']);
  });

  it('jawapan sah: band selari, dalam had, pemegang ada', () => {
    const r = semak(jawapan(sah), murid, kelas, cfg);
    expect(r).toMatchObject({ json_sah: true, band_selari: true, kehadiran_selari: true, dalam_had: true, pemegang: true, angka_asing: [] });
  });

  it('band beza satu = tidak selari tetapi dalam toleransi', () => {
    const r = semak(jawapan({ ...sah, band: 'B2' }), murid, kelas, cfg);
    expect(r.band_selari).toBe(false);
    expect(r.band_beza1).toBe(true);
  });

  it('enum asing, JSON rosak, dan ralat = tidak sah', () => {
    expect(semak(jawapan({ ...sah, langkah: 'X' }), murid, kelas, cfg).json_sah).toBe(false);
    expect(semak(jawapan({ ...sah, kekuatan: ['R', 'W', 'R'] }), murid, kelas, cfg).json_sah).toBe(false);
    expect(semak({ ok: true, teks: '{"band":', ms: 1 }, murid, kelas, cfg).json_sah).toBe(false);
    const ns = semak({ ok: false, ralat: { name: 'NotSupportedError', message: 'x' }, ms: 1 }, murid, kelas, cfg);
    expect(ns).toMatchObject({ json_sah: false, notsupported: true });
  });

  it('angka rekaan dan draf panjang dibenderakan', () => {
    const panjang = Array.from({ length: 21 }, () => 'kata').join(' ');
    expect(semak(jawapan({ ...sah, draf_en: '[NAME] scored 99 in reading.' }), murid, kelas, cfg).angka_asing).toEqual(['99']);
    expect(semak(jawapan({ ...sah, draf_en: '[NAME] scored 80 in reading.' }), murid, kelas, cfg).angka_asing).toEqual([]);
    expect(semak(jawapan({ ...sah, draf_en: panjang }), murid, kelas, cfg).dalam_had).toBe(false);
    expect(bilPerkataan('  satu  dua\ntiga ')).toBe(3);
  });

  it('ringkasan mengira kadar, median dan ralat', () => {
    const a = { ...semak(jawapan(sah), murid, kelas, cfg) };
    const b = { ...semak({ ok: false, ralat: { name: 'NotSupportedError', message: '' }, ms: 30_000 }, murid, kelas, cfg), ralat: 'NotSupportedError' };
    const r = ringkas([a, b]);
    expect(r).toMatchObject({ n: 2, json_sah: 0.5, band_selari: 1, notsupported: 0.5, median_s: 21, maks_s: 30, ralat: { NotSupportedError: 1 } });
    expect(median([3, 1, 2])).toBe(2);
  });

  it('pilihan deterministik: band purata, 2 komponen tertinggi ikut peratus julat, langkah terendah', () => {
    // R 80/100 = 0.8, W 40/50 = 0.8: seri dikekalkan ikut susunan komponen; langkah = komponen terakhir selepas susun.
    const m3: Murid = { ...murid, markah: { R: 30, W: 45 } };
    expect(pilihanDeterministik(m3, kelas, cfg)).toEqual({ band: 'B2', kekuatan: ['W', 'R'], langkah: 'R', kehadiran: 'sederhana' });
  });

  it('varian pilihan_diberi menambah pilihan ke rekod; nano_pilih tidak', () => {
    expect(promptMurid(murid, kelas, 'en', 'pilihan_diberi', cfg)).toContain('band: B3. kekuatan: R, W. langkah: W');
    expect(promptMurid(murid, kelas, 'en', 'nano_pilih', cfg)).not.toContain('kekuatan:');
    expect(promptSistem(kelas, cfg, 'pilihan_diberi')).toContain('Copy band');
    expect(promptSistem(kelas, cfg)).toContain('band that contains the average');
  });

  it('kekuatan, langkah dan kata ganti diukur', () => {
    const m3: Murid = { ...murid, markah: { R: 90, W: 10 } };
    const r = semak(jawapan({ ...sah, kekuatan: ['R'], langkah: 'W' }), m3, kelas, cfg);
    expect(r).toMatchObject({ kekuatan_selari: true, langkah_selari: true, kata_ganti: false });
    const salah = semak(jawapan({ ...sah, kekuatan: ['W'], langkah: 'R', draf_en: 'She reads well. [NAME] tries.' }), m3, kelas, cfg);
    expect(salah).toMatchObject({ kekuatan_selari: true, langkah_selari: false, kata_ganti: true });
    expect(semak(jawapan({ ...sah, draf_en: '[NAME] helps others there.' }), m3, kelas, cfg).kata_ganti).toBe(false);
  });

  it('kanari dikesan dalam URL atau badan, termasuk bentuk berkod', () => {
    const k = ['991332-98-7601', 'Kanariah binti Ujiman'];
    expect(cariKanari([{ url: 'http://localhost/' }], k)).toEqual([]);
    expect(cariKanari([{ url: 'https://x/', badan: '{"n":"Kanariah binti Ujiman"}' }], k)).toHaveLength(1);
    expect(cariKanari([{ url: `https://x/?q=${encodeURIComponent('Kanariah binti Ujiman')}` }], k)).toHaveLength(1);
  });

  it('config spike sebenar mempunyai band berterusan 0 hingga 100', () => {
    const c = JSON.parse(readFileSync('config/spike-nano.json', 'utf8')) as SpikeConfig;
    const b = c.band;
    expect(b[0]?.julat[0]).toBe(0);
    expect(b.at(-1)?.julat[1]).toBe(100);
    for (let i = 1; i < b.length; i++) expect(b[i]?.julat[0]).toBe((b[i - 1]?.julat[1] ?? 0) + 1);
  });
});
