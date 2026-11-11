import { describe, expect, it } from 'vitest';
import { pecahJadual } from '../src/kelas/jadual';
import { bacaKehadiran, tulisKehadiran } from '../src/kelas/kehadiran';
import { importJadual, kodKomponen } from '../src/kelas/importJadual';
import { kelasConfig } from '../src/config';

const TSV = ['Nama\tMembaca\tMenulis\tKehadiran\tNota', 'Ali bin Abu\t78\t65\t57/60\tRajin', 'Tan Wei Jia\t90\t88\t98%\t'].join('\n');

describe('pecahJadual', () => {
  it('TSV dari Excel: tab, CRLF, baris kosong diabaikan', () => {
    expect(pecahJadual('a\tb\r\n1\t2\r\n\r\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('CSV dengan BOM, petikan, koma dalam petikan, petikan berganda, baris baharu dalam petikan', () => {
    const csv = '﻿Nama,Nota\n"Lee, Mei","Kata ""baik""\nbaris dua"\n';
    expect(pecahJadual(csv)).toEqual([
      ['Nama', 'Nota'],
      ['Lee, Mei', 'Kata "baik"\nbaris dua'],
    ]);
  });

  it('CSV koma bertitik (Excel tetapan Eropah)', () => {
    expect(pecahJadual('Nama;Markah\nAli;7,5')).toEqual([
      ['Nama', 'Markah'],
      ['Ali', '7,5'],
    ]);
  });
});

describe('kehadiran', () => {
  it.each([
    ['57/60', { hadir: 57, jumlah: 60 }],
    ['57 / 60', { hadir: 57, jumlah: 60 }],
    ['95%', { peratus: 95 }],
    ['95,5', { peratus: 95.5 }],
    ['', null],
    ['61/60', 'tidak_sah'],
    ['5/0', 'tidak_sah'],
    ['120%', 'tidak_sah'],
    ['baik', 'tidak_sah'],
  ])('%s', (teks, jangka) => {
    expect(bacaKehadiran(teks)).toEqual(jangka);
  });

  it('tulis semula boleh dibaca semula', () => {
    for (const k of [{ hadir: 3, jumlah: 4 }, { peratus: 80 }]) expect(bacaKehadiran(tulisKehadiran(k))).toEqual(k);
  });
});

describe('importJadual', () => {
  it('tajuk dikenali: peran lajur, komponen, julat, markah, kehadiran, nota', () => {
    const h = importJadual(TSV, 45);
    expect(h.adaTajuk).toBe(true);
    expect(h.lajur.map((l) => l.peran)).toEqual(['nama', 'komponen', 'komponen', 'kehadiran', 'nota']);
    expect(h.komponen).toEqual([
      { kod: 'MEMBACA', nama: 'Membaca', min: 0, maks: 100 },
      { kod: 'MENULIS', nama: 'Menulis', min: 0, maks: 100 },
    ]);
    expect(h.murid[0]).toMatchObject({ baris: 2, nama: 'Ali bin Abu', markah: { MEMBACA: 78, MENULIS: 65 }, kehadiran: { hadir: 57, jumlah: 60 }, nota: 'Rajin', ralat: [] });
    expect(h.murid[1]?.kehadiran).toEqual({ peratus: 98 });
  });

  it('tahap penguasaan 1 hingga 6 = julat pertama config', () => {
    const h = importJadual('Name,TP Lisan\nA,3\nB,6\nC,1', 45);
    expect(h.komponen[0]).toMatchObject({ min: kelasConfig.julat_markah[0]!.min, maks: kelasConfig.julat_markah[0]!.maks });
  });

  it('tanpa tajuk: nama dari teks, nombor = komponen bernombor', () => {
    const h = importJadual('Ali\t70\t80\nBala\t60\t50', 45);
    expect(h.adaTajuk).toBe(false);
    expect(h.murid).toHaveLength(2);
    expect(h.komponen.map((k) => k.kod)).toEqual(['K1', 'K2']);
    expect(h.murid[1]).toMatchObject({ baris: 2, nama: 'Bala', markah: { K1: 60, K2: 50 } });
  });

  it('sel bukan nombor dalam lajur markah = ralat baris, markah null; sel kosong = null tanpa ralat', () => {
    const h = importJadual('Nama\tSains\nA\t70\nB\tABS\nC\t', 45);
    expect(h.murid[1]).toMatchObject({ markah: { SAINS: null }, ralat: [{ kod: 'markah_bukan_nombor', lajur: 'Sains' }] });
    expect(h.murid[2]).toMatchObject({ markah: { SAINS: null }, ralat: [] });
  });

  it('kehadiran tidak sah = ralat baris', () => {
    const h = importJadual('Nama\tKehadiran\nA\tbaik', 45);
    expect(h.murid[0]?.ralat).toEqual([{ kod: 'kehadiran_tidak_sah', lajur: 'Kehadiran' }]);
  });

  it('melebihi had kelas: baris dipotong dan dikira', () => {
    const baris = Array.from({ length: 7 }, (_, i) => `M${i}\t${i}`);
    const h = importJadual(['Nama\tX', ...baris].join('\n'), 5);
    expect(h.murid).toHaveLength(5);
    expect(h.dipotong).toBe(2);
  });

  it('teks kosong = tiada murid', () => {
    expect(importJadual('  \n ', 45).murid).toEqual([]);
  });
});

describe('kodKomponen', () => {
  it('huruf besar ASCII, tanpa diakritik, unik, dipotong ikut config', () => {
    expect(kodKomponen('Lisan & Bertutur', [], 0)).toBe('LISANBERTUTUR'.slice(0, kelasConfig.kod_komponen_maks));
    expect(kodKomponen('Café', [], 0)).toBe('CAFE');
    expect(kodKomponen('Sains', ['SAINS'], 1)).toBe('SAINS2');
    expect(kodKomponen('数学', [], 2)).toBe('K3');
  });
});
