import { kitConfig } from './config';

/** Sebab awan gagal yang guru boleh bertindak atasnya (PRD §7: kuota, luar talian, App Check). */
export type SebabGagalAwan = 'luar_talian' | 'kuota' | 'app_check' | 'awan_gagal';

/**
 * Kelaskan kegagalan awan dari mesej ralat SDK + keadaan talian pelayar. Luar talian didahulukan (mesej ralat fetch tidak boleh
 * dipercayai bila tiada rangkaian); corak kuota dan App Check dari `config/kit.json`.
 */
export function kelasRalatAwan(mesej: string, dalamTalian: boolean, corak = kitConfig.corak_ralat_awan): SebabGagalAwan {
  if (!dalamTalian) return 'luar_talian';
  const m = mesej.toLowerCase();
  const ada = (senarai: string[]) => senarai.some((c) => m.includes(c.toLowerCase()));
  if (ada(corak.kuota)) return 'kuota';
  if (ada(corak.app_check)) return 'app_check';
  return 'awan_gagal';
}
