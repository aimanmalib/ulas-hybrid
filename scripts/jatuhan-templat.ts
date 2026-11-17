// P5h semakan: kelaskan setiap ulasan yang jatuh ke templat dalam aliran Chrome + model terbina (e2e/nano/aliran.ts) mengikut SEBABNYA,
// dari rekod ulasan dalam IndexedDB pelayar (sumber + kod bendera) dan amaran konsol aplikasi:
// - `draf_ditolak`: model peranti menjawab, pengesah menolak draf (sebab = teks EN `pengesah.sebab.*` dalam mesej bendera);
// - `peranti_gagal` + pengecualian: `tulis()` melempar (cth `UnknownError`), baris.ts mencetak amaran `draf peranti gagal`;
// - `peranti_gagal` tanpa pengecualian: model menjawab tetapi `huraiJawapan` menolak bentuknya (JSON rosak atau medan tidak sah).
// Fungsi tulen supaya ujian boleh menguncinya tanpa pelayar.

export type UlasanDb = { muridId: string; sumber: string; bendera: { kod: string; mesej_en: string }[] };
export type Jatuhan = {
  ulasan: number;
  draf_peranti: number;
  templat: number;
  draf_ditolak: number;
  peranti_gagal: number;
  peranti_gagal_pengecualian: number;
  peranti_gagal_jawapan_tidak_sah: number;
  sebab_tolak: Record<string, number>;
  pengecualian: Record<string, number>;
};

/** Penanda amaran baris.ts bila `tulis()` melempar untuk satu murid. */
export const PENANDA_PENGECUALIAN = 'draf peranti gagal';

export function kelaskanJatuhan(ulasan: UlasanDb[], amaran: { teks: string }[], sebabEn: Record<string, string>): Jatuhan {
  const templat = ulasan.filter((u) => u.sumber !== 'ON_DEVICE');
  const ada = (u: UlasanDb, kod: string) => u.bendera.find((b) => b.kod === kod);
  const ditolak = templat.map((u) => ada(u, 'draf_ditolak')).filter((b): b is UlasanDb['bendera'][number] => !!b);
  const sebab_tolak: Record<string, number> = {};
  for (const b of ditolak) {
    const kena = Object.entries(sebabEn).filter(([, teks]) => b.mesej_en.includes(teks)).map(([k]) => k);
    for (const k of kena.length ? kena : ['tidak_dikenal']) sebab_tolak[k] = (sebab_tolak[k] ?? 0) + 1;
  }
  const pengecualian: Record<string, number> = {};
  for (const a of amaran.filter((x) => x.teks.includes(PENANDA_PENGECUALIAN))) {
    const nama = a.teks.slice(a.teks.indexOf(PENANDA_PENGECUALIAN)).replace(/^[^;]*;[^A-Za-z]*ulasan templat dipakai\s*/, '').split('\n')[0]!.trim() || 'tidak_dikenal';
    pengecualian[nama] = (pengecualian[nama] ?? 0) + 1;
  }
  const peranti_gagal = templat.filter((u) => ada(u, 'peranti_gagal')).length;
  const nPengecualian = Object.values(pengecualian).reduce((x, y) => x + y, 0);
  return {
    ulasan: ulasan.length,
    draf_peranti: ulasan.length - templat.length,
    templat: templat.length,
    draf_ditolak: ditolak.length,
    peranti_gagal,
    peranti_gagal_pengecualian: nPengecualian,
    peranti_gagal_jawapan_tidak_sah: Math.max(0, peranti_gagal - nPengecualian),
    sebab_tolak,
    pengecualian,
  };
}
