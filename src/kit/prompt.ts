import templat from '../prompt/kit.md?raw';
import { pemerhatianConfig } from '../ulasan/configPemerhatian';
import { aiConfig, kitConfig } from './config';

/** Templat mentah (J3: cap jari versi prompt dalam rakaman). */
export const templatPromptKit: string = templat;

/**
 * Prompt kit = templat tetap `src/prompt/kit.md` + JSON `KitRequest` yang SUDAH lulus gerbang keluar (D5). Tiada data lain masuk
 * ke prompt: band dan had datang dari config, bukan dari rekod murid.
 */
export function binaPrompt(jsonKelas: string): string {
  const band = kitConfig.band.map((b) => `- ${b.kod}: ${b.label_en}, average ${b.julat[0]} to ${b.julat[1]} percent`).join('\n');
  const nilai: Record<string, string> = {
    KELAS: jsonKelas,
    BAND: band,
    VARIASI_MIN: String(aiConfig.variasi.min),
    VARIASI_MAKS: String(aiConfig.variasi.maks),
    NAMA: kitConfig.pemegang_nama,
    PEMERHATIAN: pemerhatianConfig.kod.map((k) => `- ${k.kod}: the student ${k.huraian_en}`).join('\n'),
  };
  return templat.replace(/\{\{(\w+)\}\}/g, (asal, k: string) => nilai[k] ?? asal);
}
