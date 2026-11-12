import { keluarConfig } from '../config';
import { kemaskiniLog, tulisLog } from './log';
import { SkemaKitRequest, kiraMedanMurid, type KitRequest } from './permintaan';
import { semakPayload, type Padanan } from './semak';

/**
 * Pelaksana panggilan awan (P3a: dibina dalam `src/kit/` dengan model generatif Firebase AI Logic). Ia hanya menerima rentetan JSON yang
 * sudah lulus gerbang ini; tiada kod lain memanggilnya terus.
 */
export interface PenghantarAwan {
  model: string;
  hantar: (json: string) => Promise<JawapanAwan>;
}

/** `sumber` = `inferenceSource` SDK: `PREFER_IN_CLOUD` boleh dijawab Nano bila awan tidak tersedia (D6). */
export interface JawapanAwan {
  teks: string;
  sumber: 'IN_CLOUD' | 'ON_DEVICE';
}

export type HasilKeluar =
  | { status: 'berjaya'; jawapan: JawapanAwan; json: string; bait: number }
  | { status: 'tidak_sah'; isu: string[] }
  | { status: 'disekat'; padanan: Padanan[]; json: string; bait: number }
  | { status: 'terlalu_besar'; bait: number; had: number }
  | { status: 'gagal'; ralat: string };

export type Pratonton =
  | { status: 'tidak_sah'; isu: string[] }
  | { status: 'sedia' | 'disekat' | 'terlalu_besar'; payload: KitRequest; json: string; bait: number; padanan: Padanan[]; medanMurid: number };

const bait = (s: string) => new TextEncoder().encode(s).length;

/** Langkah (1) hingga (3) PRD §4.3 tanpa rangkaian: dipakai oleh panel "Semak apa yang keluar" dan oleh `hantarAwan`. */
export function pratonton(calon: unknown, senaraiNama: string[]): Pratonton {
  const sah = SkemaKitRequest.safeParse(calon);
  if (!sah.success) return { status: 'tidak_sah', isu: sah.error.issues.map((i) => `${i.path.join('.') || '$'}: ${i.code}`) };
  const json = JSON.stringify(sah.data);
  const padanan = semakPayload(sah.data, json, senaraiNama);
  const n = bait(json);
  const medanMurid = kiraMedanMurid(sah.data);
  const status = padanan.length > 0 || medanMurid > 0 ? 'disekat' : n > keluarConfig.had_bait_permintaan ? 'terlalu_besar' : 'sedia';
  return { status, payload: sah.data, json, bait: n, padanan, medanMurid };
}

/**
 * SATU-SATUNYA laluan ke awan (PRD §4.3, D5): sahkan `.strict()`, serikan, semak nama kelas + MyKad + telefon + e-mel, SEKAT bila ada
 * padanan (tiada permintaan), tulis `log_keluar` sebelum dan selepas.
 */
export async function hantarAwan(calon: unknown, senaraiNama: string[], penghantar: PenghantarAwan): Promise<HasilKeluar> {
  const p = pratonton(calon, senaraiNama);
  const asas = { url: keluarConfig.url_awan, model: penghantar.model };
  if (p.status === 'tidak_sah') {
    await tulisLog({ ...asas, saiz: 0, payload: '', status: 'tidak_sah' });
    return p;
  }
  if (p.status === 'disekat') {
    // Payload yang disekat TIDAK disimpan: ia mengandungi data yang tidak sepatutnya ada di mana-mana log.
    await tulisLog({ ...asas, saiz: p.bait, payload: '', status: 'disekat' });
    return { status: 'disekat', padanan: p.padanan, json: p.json, bait: p.bait };
  }
  if (p.status === 'terlalu_besar') {
    await tulisLog({ ...asas, saiz: p.bait, payload: p.json, status: 'gagal' });
    return { status: 'terlalu_besar', bait: p.bait, had: keluarConfig.had_bait_permintaan };
  }
  const id = await tulisLog({ ...asas, saiz: p.bait, payload: p.json, status: 'menghantar' });
  try {
    const jawapan = await penghantar.hantar(p.json);
    await kemaskiniLog(id, jawapan.sumber === 'ON_DEVICE' ? 'peranti' : 'berjaya');
    return { status: 'berjaya', jawapan, json: p.json, bait: p.bait };
  } catch (e) {
    await kemaskiniLog(id, 'gagal');
    return { status: 'gagal', ralat: e instanceof Error ? e.message : String(e) };
  }
}
