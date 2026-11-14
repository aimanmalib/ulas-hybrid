// Eksport (P5, PRD §4.1 skrin 6, §3 item 5): jadual, CSV (BOM UTF-8, RFC 4180, suntikan formula), TSV salin semua, salin satu, nama fail.
import { describe, expect, it } from 'vitest';
import { eksportConfig } from '../src/eksport/config';
import { binaJadual, keCsv, keTsv, namaFail, selamatFormula, teksSatuMurid, type Teks } from '../src/eksport/jadual';
import type { Kelas, Kit, Murid, Ulasan } from '../src/kelas/skema';

const t: Teks = (k, n) => (n ? `${k}:${JSON.stringify(n)}` : k);
const kelas = (bahasa: Kelas['bahasa']): Kelas => ({
  id: 'k', nama: '5 Bestari', subjek: 'Sains', tahap: 'Tahun 5', penggal: 'Penggal 1', topik: '', nada: 'mesra', bahasa,
  panjang: 'pendek', komponen: [], kitId: 'kit1', dicipta: 1, dikemaskini: 1,
});
const kit = { id: 'kit1', band: [{ kod: 'B1', label_ms: 'Cemerlang', label_en: 'Excellent', julat: [80, 100] }] } as unknown as Kit;
const murid = (id: string, nama: string): Murid => ({ id, kelasId: 'k', nama, markah: {}, kehadiran: null, nota: '' });
const ulasan = (muridId: string, u: Partial<Ulasan> = {}): Ulasan => ({
  id: `u-${muridId}`, kelasId: 'k', muridId, kitId: 'kit1', sumber: 'TEMPLAT',
  pilihan: { band: 'B1', kekuatan: [], langkah: '', kehadiran: null },
  teks: { ms: `BM ${muridId}`, en: `EN ${muridId}` }, bendera: [], disunting: false, masa_ms: 1, ...u,
});

describe('binaJadual', () => {
  const senarai = [murid('m2', 'Zara'), murid('m3', ' '), murid('m1', 'Aina')];
  const semua = [
    ulasan('m1', { sumber: 'ON_DEVICE', disunting: true, bendera: [{ kod: 'x', tahap: 'amaran', mesej_ms: 'Pendek', mesej_en: 'Short' }] }),
    ulasan('m2', { kitId: 'kit-lama' }),
  ];

  it('susunan nama (kosong di hujung), ulasan kit semasa sahaja, murid tanpa ulasan = belum', () => {
    const j = binaJadual(kelas('both'), kit, senarai, semua, t, 'en');
    expect(j.lajur).toEqual(eksportConfig.lajur);
    expect(j.muridId).toEqual(['m1', 'm2', 'm3']);
    expect(j.baris[0]).toEqual(['Aina', 'Excellent', 'BM m1', 'EN m1', 'ulasan.sumber.ON_DEVICE', 'eksport.ya', 'Short']);
    expect(j.baris[1]).toEqual(['Zara', '', '', '', 'eksport.belum', '', '']);
    expect(j.kepala[0]).toBe('eksport.lajur.nama');
  });

  it('lajur bahasa yang kelas tidak pakai digugurkan', () => {
    expect(binaJadual(kelas('ms'), kit, senarai, semua, t, 'ms').lajur).not.toContain('en');
    expect(binaJadual(kelas('en'), kit, senarai, semua, t, 'ms').lajur).not.toContain('ms');
  });
});

describe('CSV dan TSV', () => {
  const j = { lajur: [], muridId: [], kepala: ['Nama', 'Ulasan'], baris: [['Siti, "Ina"', 'Baris 1\nbaris 2'], ['=SUM(A1)', '-ok']] };

  it('BOM UTF-8, CRLF, petik bila perlu, petikan berganda, sel formula diawali petik tunggal', () => {
    const csv = keCsv(j);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toBe('﻿Nama,Ulasan\r\n"Siti, ""Ina""","Baris 1\nbaris 2"\r\n\'=SUM(A1),\'-ok\r\n');
    expect(keCsv(j, { ...eksportConfig, bom: false, baris_baharu: '\n' }).startsWith('Nama,Ulasan\n')).toBe(true);
  });

  it('selamatFormula hanya menyentuh aksara awalan config', () => {
    expect(selamatFormula('@x')).toBe("'@x");
    expect(selamatFormula('Aina = baik')).toBe('Aina = baik');
  });

  it('TSV: tab dan baris baharu dalam sel menjadi ruang', () => {
    expect(keTsv(j)).toBe('Nama\tUlasan\nSiti, "Ina"\tBaris 1 baris 2\n=SUM(A1)\t-ok');
  });
});

describe('salin satu dan nama fail', () => {
  it('teks ikut bahasa kelas, satu perenggan setiap bahasa', () => {
    const u = ulasan('m1');
    expect(teksSatuMurid({ bahasa: 'both' }, u)).toBe('BM m1\n\nEN m1');
    expect(teksSatuMurid({ bahasa: 'en' }, u)).toBe('EN m1');
  });

  it('slug ASCII + tarikh tempatan', () => {
    expect(namaFail('5 Bestari (Sains)', new Date(2026, 10, 3))).toBe('ulas-5-bestari-sains-2026-11-03.csv');
    expect(namaFail('???', new Date(2026, 0, 9))).toBe('ulas-kelas-2026-01-09.csv');
  });
});
