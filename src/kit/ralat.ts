import { aiConfig, kitConfig } from './config';

/** Sebab awan gagal yang guru boleh bertindak atasnya (PRD §7: kuota, luar talian, App Check). */
export type SebabGagalAwan = 'luar_talian' | 'kuota' | 'app_check' | 'awan_gagal';

/**
 * Kelaskan kegagalan awan dari mesej ralat SDK + keadaan talian pelayar. Luar talian didahulukan (mesej ralat fetch tidak boleh
 * dipercayai bila tiada rangkaian). J31: ada kod HTTP = kod itu memutuskan (App Check HANYA bagi `http_app_check`, `http_kuota` = kuota, lain =
 * awan gagal, walaupun mesejnya menyebut "403"); tiada kod = corak kuota dan App Check dari `config/kit.json`.
 */
export function kelasRalatAwan(
  mesej: string,
  dalamTalian: boolean,
  corak = kitConfig.corak_ralat_awan,
  http?: number,
  kodAppCheck: number[] = aiConfig.http_app_check,
  kodKuota: number[] = aiConfig.http_kuota,
): SebabGagalAwan {
  if (!dalamTalian) return 'luar_talian';
  if (http !== undefined) return kodAppCheck.includes(http) ? 'app_check' : kodKuota.includes(http) ? 'kuota' : 'awan_gagal';
  const m = mesej.toLowerCase();
  const ada = (senarai: string[]) => senarai.some((c) => m.includes(c.toLowerCase()));
  if (ada(corak.kuota)) return 'kuota';
  if (ada(corak.app_check)) return 'app_check';
  return 'awan_gagal';
}
