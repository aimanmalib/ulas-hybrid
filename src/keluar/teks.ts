import type { KunciTeks } from '../i18n';
import type { Padanan } from './semak';

/** Label medan aras atas payload (`komponen[1].nama` → kunci `keluar.medan.komponen`). */
export function kunciMedan(laluan: string): KunciTeks {
  const atas = laluan === '$' ? '$' : (laluan.split(/[.[]/)[0] ?? '$');
  return (atas === '$' ? 'keluar.medan.json' : `keluar.medan.${atas}`) as KunciTeks;
}

export const kunciJenis = (p: Padanan) => `keluar.jenis.${p.jenis}` as KunciTeks;
