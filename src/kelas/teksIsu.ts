import type { KunciTeks } from '../i18n';
import type { Isu } from './sahkan';
import type { BarisImport } from './importJadual';

type T = (k: KunciTeks, n?: Record<string, string | number>) => string;

export function teksIsu(t: T, isu: Isu): string {
  return t(`isu.${isu.kod}` as KunciTeks, {
    komponen: 'komponen' in isu ? isu.komponen : '',
    nama: 'nama' in isu ? isu.nama : '',
  });
}

export function teksRalatImport(t: T, r: BarisImport['ralat'][number]): string {
  return t(`isu.${r.kod}` as KunciTeks, { lajur: r.lajur });
}
