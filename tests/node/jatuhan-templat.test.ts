// @vitest-environment node
// P5h semakan: setiap ulasan templat dalam aliran Chrome + model terbina dikelaskan ikut sebab (pengesah menolak, pengecualian model,
// jawapan tidak sah), dari bendera ulasan dan amaran konsol aplikasi (scripts/jatuhan-templat.ts).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { kelaskanJatuhan, PENANDA_PENGECUALIAN, type UlasanDb } from '../../scripts/jatuhan-templat.ts';

const en = JSON.parse(readFileSync(join(__dirname, '../../src/i18n/en.json'), 'utf8')) as Record<string, string>;
const sebabEn = Object.fromEntries(Object.entries(en).filter(([k]) => k.startsWith('pengesah.sebab.')).map(([k, v]) => [k.slice(15), v]));
const tolak = (...s: string[]) => ({ kod: 'draf_ditolak', mesej_en: en['pengesah.draf_ditolak']!.replace('{sebab}', s.map((x) => sebabEn[x]).join(', ')) });
const u = (i: number, sumber: string, ...bendera: UlasanDb['bendera']): UlasanDb => ({ muridId: `m${i}`, sumber, bendera });

describe('kelaskanJatuhan', () => {
  it('memisahkan penolakan pengesah (dengan sebab), pengecualian model dan jawapan tidak sah', () => {
    const ulasan = [
      u(1, 'ON_DEVICE'),
      u(2, 'ON_DEVICE', { kod: 'panjang', mesej_en: 'x' }),
      u(3, 'TEMPLAT', tolak('kemajuan_tanpa_data')),
      u(4, 'TEMPLAT', tolak('kemajuan_tanpa_data', 'pujian_kuat')),
      u(5, 'TEMPLAT', { kod: 'peranti_gagal', mesej_en: en['pengesah.peranti_gagal']! }),
      u(6, 'TEMPLAT', { kod: 'peranti_gagal', mesej_en: en['pengesah.peranti_gagal']! }),
    ];
    const amaran = [{ teks: `${PENANDA_PENGECUALIAN}; ulasan templat dipakai UnknownError: kErrorUnknown\n    at x` }, { teks: 'amaran lain' }];
    expect(kelaskanJatuhan(ulasan, amaran, sebabEn)).toEqual({
      ulasan: 6, draf_peranti: 2, templat: 4, draf_ditolak: 2, peranti_gagal: 2, peranti_gagal_pengecualian: 1, peranti_gagal_jawapan_tidak_sah: 1,
      sebab_tolak: { kemajuan_tanpa_data: 2, pujian_kuat: 1 }, pengecualian: { 'UnknownError: kErrorUnknown': 1 },
    });
  });

  it('penanda amaran sama dengan teks console.warn dalam src/ulasan/baris.ts', () => {
    expect(readFileSync(join(__dirname, '../../src/ulasan/baris.ts'), 'utf8')).toContain(`console.warn('${PENANDA_PENGECUALIAN};`);
  });

  it('sebab tolak yang tidak dikenal tidak hilang', () => {
    const j = kelaskanJatuhan([u(1, 'TEMPLAT', { kod: 'draf_ditolak', mesej_en: 'something else' })], [], sebabEn);
    expect(j.sebab_tolak).toEqual({ tidak_dikenal: 1 });
  });
});
