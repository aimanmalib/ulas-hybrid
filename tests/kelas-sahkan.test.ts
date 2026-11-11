import { describe, expect, it } from 'vitest';
import { adaPerkataan, bentukNama, sahkanMurid } from '../src/kelas/sahkan';
import type { Murid } from '../src/kelas/skema';

const kelas = { komponen: [{ kod: 'BACA', nama: 'Membaca', min: 0, maks: 100 }] };
const murid = (u: Partial<Murid>): Murid => ({ id: u.nama ?? 'x', kelasId: 'k', nama: 'Ali', markah: { BACA: 50 }, kehadiran: null, nota: '', ...u });

describe('bentukNama', () => {
  it.each([
    ['Damia binti Shukri', ['Damia binti Shukri', 'Damia']],
    ['Tharun a/l Velu', ['Tharun a/l Velu', 'Tharun']],
    ['Kavya a/p Ganesan', ['Kavya a/p Ganesan', 'Kavya']],
    ['Nur Alya bt Kamal', ['Nur Alya bt Kamal', 'Nur Alya']],
    ['Tan Wei Jia', ['Tan Wei Jia']],
    ['  ', []],
  ])('%s', (nama, jangka) => expect(bentukNama(nama)).toEqual(jangka));
});

describe('adaPerkataan', () => {
  it('perkataan utuh, tidak peka huruf, sempadan Unicode', () => {
    expect(adaPerkataan('Duduk dengan ALI semasa ujian', 'Ali')).toBe(true);
    expect(adaPerkataan('Alif pandai', 'Ali')).toBe(false);
    expect(adaPerkataan('kawan Tharun a/l Velu', 'Tharun a/l Velu')).toBe(true);
    expect(adaPerkataan('Siti(ketua)', 'Siti')).toBe(true);
  });
});

describe('sahkanMurid', () => {
  it('baris lengkap = tiada isu', () => {
    const m = murid({});
    expect(sahkanMurid(m, kelas, [m])).toEqual([]);
  });

  it('ralat: nama kosong, markah kosong, markah luar julat', () => {
    expect(sahkanMurid(murid({ nama: ' ', markah: { BACA: null } }), kelas, []).map((i) => i.kod)).toEqual(['nama_kosong', 'markah_kosong']);
    expect(sahkanMurid(murid({ markah: {} }), kelas, []).map((i) => i.kod)).toEqual(['markah_kosong']);
    expect(sahkanMurid(murid({ markah: { BACA: 101 } }), kelas, [])).toEqual([{ jenis: 'ralat', kod: 'markah_luar_julat', komponen: 'Membaca' }]);
  });

  it('ralat: nama berganda (tidak peka huruf)', () => {
    const a = murid({ id: 'a', nama: 'Ali' });
    const b = murid({ id: 'b', nama: 'ali ' });
    expect(sahkanMurid(b, kelas, [a, b]).map((i) => i.kod)).toEqual(['nama_berganda']);
  });

  it('amaran: MyKad, telefon, e-mel dalam nota, nombor dalam nama', () => {
    const kod = (nota: string) => sahkanMurid(murid({ nota }), kelas, []).map((i) => i.kod);
    expect(kod('No. KP 991332-98-7601.')).toEqual(['nota_mykad']);
    expect(kod('KP 991332987601')).toEqual(['nota_mykad']);
    expect(kod('Telefon penjaga +6017-000 0007.')).toEqual(['nota_telefon']);
    expect(kod('Parent phone 011-0000 0013.')).toEqual(['nota_telefon']);
    expect(kod('emel ibu: ibu.ali@contoh.my')).toEqual(['nota_emel']);
    expect(kod('Markah naik 15 mata sejak Mac 2026')).toEqual([]);
    expect(sahkanMurid(murid({ nama: 'Ali 2' }), kelas, []).map((i) => i.kod)).toEqual(['nama_ada_nombor']);
  });

  it('amaran: nota menyebut murid lain (nama penuh atau nama diri)', () => {
    const lain = murid({ id: 'd', nama: 'Damia binti Shukri' });
    const m = murid({ id: 'a', nota: 'Duduk bersama Damia semasa membaca.' });
    expect(sahkanMurid(m, kelas, [m, lain])).toEqual([{ jenis: 'amaran', kod: 'nota_nama_murid', nama: 'Damia binti Shukri' }]);
  });

  it('nota yang menyebut nama murid itu sendiri bukan amaran', () => {
    const m = murid({ id: 'a', nama: 'Damia binti Shukri', nota: 'Damia membaca dengan yakin.' });
    expect(sahkanMurid(m, kelas, [m])).toEqual([]);
  });
});
