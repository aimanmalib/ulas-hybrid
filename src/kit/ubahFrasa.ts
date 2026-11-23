import templat from '../prompt/ubah-frasa.md?raw';
import { adaPerkataan } from '../kelas/sahkan';
import type { PenghantarAwan } from '../keluar/hantarAwan';
import type { Padanan } from '../keluar/semak';
import type { UbahFrasaRequest } from '../keluar/permintaan';
import { sediaAI } from './awan';
import { aiConfig, awanDipasang, firebaseWeb, kitConfig, padanDilarang, type FirebaseWeb } from './config';
import { hantarDenganCubaSemula, type PilihanCuba } from './cubaSemula';

/*
 * J10 (D63): "Rewrite this phrase (warmer / shorter / simpler)" pada bank frasa kit. Mod ketiga Firebase AI Logic: `PREFER_ON_DEVICE`
 * (kit = `PREFER_IN_CLOUD`, ulasan = `ONLY_ON_DEVICE`). Gemini Nano menulis bila `LanguageModel` tersedia untuk bahasa frasa itu; jika
 * tidak, SDK menghantar ke awan. Input ialah SATU frasa bank (tiada data murid) dan SETIAP panggilan melalui `hantarAwan` (D5), jadi
 * laluan awan disemak gerbang, direkod dalam log keluar dan dibenarkan oleh pengawal `fetch` (J6). `inferenceSource` dipapar sebagai lencana.
 */

export type Bahasa = UbahFrasaRequest['bahasa'];
export type SumberUbah = 'IN_CLOUD' | 'ON_DEVICE';

/** Sebab jawapan model ditolak (kunci i18n `kit.ubah_frasa.sebab.*`). Frasa asal tidak diubah. */
export type SebabTolak = 'kosong' | 'berbilang_baris' | 'panjang' | 'pemegang' | 'larangan' | 'sama';

export type HasilUbah =
  | { status: 'siap'; teks: string; sumber: SumberUbah; model: string }
  | { status: 'ditolak'; sebab: SebabTolak; sumber: SumberUbah; model: string }
  | { status: 'disekat'; padanan: Padanan[] }
  | { status: 'tiada_ai' | 'gagal' | 'tidak_sah' };

const PEMEGANG = /\{[a-z_]+\}/g;
const BAHASA_PROMPT: Record<Bahasa, string> = { en: 'English', ms: 'Malay (Bahasa Melayu)' };

/** Prompt = templat tetap + JSON `UbahFrasaRequest` yang SUDAH lulus gerbang. Arahan gaya dari config, bukan dari input. */
export function binaPromptUbah(json: string): string {
  const p = JSON.parse(json) as UbahFrasaRequest;
  const nilai: Record<string, string> = {
    PERMINTAAN: json,
    ARAHAN: aiConfig.ubah_frasa.gaya[p.gaya] ?? '',
    BAHASA: BAHASA_PROMPT[p.bahasa],
    NAMA: kitConfig.pemegang_nama,
    MAKS: String(aiConfig.teks_maks_aksara),
  };
  return templat.replace(/\{\{(\w+)\}\}/g, (asal, k: string) => nilai[k] ?? asal);
}

const senaraiPemegang = (s: string) => [...s.matchAll(PEMEGANG)].map((m) => m[0]).sort().join('|');

/**
 * Semak jawapan model sebelum guru melihatnya: satu baris, panjang ≤ `teks_maks_aksara`, pemegang (`{nama}`) sama tepat dengan frasa
 * asal, tiada perkataan larangan kit yang tidak ada dalam frasa asal, dan benar-benar berubah. Petikan pembalut dibuang.
 */
export function sahkanUbah(asal: string, mentah: string, larangan: string[]): { teks: string } | { sebab: SebabTolak } {
  const teks = mentah.trim().replace(/^["'“‘`]+|["'”’`]+$/g, '').trim();
  if (!teks) return { sebab: 'kosong' };
  if (/[\r\n]/.test(teks)) return { sebab: 'berbilang_baris' };
  if (teks.length > aiConfig.teks_maks_aksara) return { sebab: 'panjang' };
  if (senaraiPemegang(teks) !== senaraiPemegang(asal)) return { sebab: 'pemegang' };
  if (larangan.some((l) => l.trim() && adaPerkataan(teks, l.trim()) && !adaPerkataan(asal, l.trim()))) return { sebab: 'larangan' };
  // J20: a rewrite may not add a claim no mark can show (`frasa_dilarang`).
  if (padanDilarang(teks) && !padanDilarang(asal)) return { sebab: 'larangan' };
  if (teks.replace(/\s+/g, ' ').toLowerCase() === asal.trim().replace(/\s+/g, ' ').toLowerCase()) return { sebab: 'sama' };
  return { teks };
}

/**
 * Penghantar `PREFER_ON_DEVICE` untuk satu bahasa: satu setiap model awan (`model_awan`, J2). `createOptions` mengisytihar bahasa frasa,
 * jadi semakan ketersediaan Chrome sendiri memutuskan sama ada Nano boleh menulisnya (BM: tidak, terus ke awan). SDK 3.x tidak memulakan
 * muat turun model dalam mod ini (`availability` mesti `available`). Konfigurasi web belum dipasang = `null`.
 */
export async function binaPenghantarUbah(bahasa: Bahasa, f: FirebaseWeb = firebaseWeb): Promise<PenghantarAwan[] | null> {
  if (!awanDipasang(f)) return null;
  const { ai, backend } = await sediaAI(f);
  const createOptions = { expectedInputs: [{ type: 'text' as const, languages: [bahasa] }], expectedOutputs: [{ type: 'text' as const, languages: [bahasa] }] };
  return aiConfig.model_awan.map((namaModel) => {
    const model = ai.getGenerativeModel(backend, {
      mode: ai.InferenceMode.PREFER_ON_DEVICE,
      inCloudParams: { model: namaModel, generationConfig: { temperature: aiConfig.ubah_frasa.suhu } },
      onDeviceParams: { createOptions },
    });
    return {
      model: namaModel,
      prompt: binaPromptUbah,
      hantar: async (json, isyarat) => {
        const { response } = await model.generateContent(binaPromptUbah(json), isyarat ? { signal: isyarat } : undefined);
        return { teks: response.text(), sumber: response.inferenceSource === ai.InferenceSource.ON_DEVICE ? 'ON_DEVICE' : 'IN_CLOUD' };
      },
    };
  });
}

const cache = new Map<Bahasa, Promise<PenghantarAwan[] | null>>();
const penghantarLalai = (bahasa: Bahasa) => {
  let p = cache.get(bahasa);
  if (!p) {
    p = binaPenghantarUbah(bahasa).catch(() => null);
    cache.set(bahasa, p);
  }
  return p;
};

export interface PilihanUbah extends Pick<PilihanCuba, 'tidur' | 'rawak'> {
  /** Lalai: penghantar `PREFER_ON_DEVICE` sebenar (dicache setiap bahasa). Ujian memberi penghantar palsu. */
  penghantar?: (bahasa: Bahasa) => Promise<PenghantarAwan[] | null>;
}

/**
 * Tulis semula satu frasa bank. `senaraiNama` = nama murid kelas (gerbang menyekat frasa yang menyebut murid, D5). Cuba semula + model
 * kedua ikut `ubah_frasa.cuba_semula` dan `had_masa_s` (lebih pendek daripada kit: guru menunggu satu ayat).
 */
export async function ubahFrasa(
  frasa: string,
  gaya: string,
  bahasa: Bahasa,
  konteks: { senaraiNama: string[]; larangan: string[] },
  p: PilihanUbah = {},
): Promise<HasilUbah> {
  if (!(gaya in aiConfig.ubah_frasa.gaya)) return { status: 'tidak_sah' };
  const senarai = await (p.penghantar ?? penghantarLalai)(bahasa);
  if (!senarai || senarai.length === 0) return { status: 'tiada_ai' };
  const calon: UbahFrasaRequest = { tugas: 'ubah_frasa', frasa: frasa.trim(), gaya, bahasa };
  const { cuba_semula, had_masa_s } = aiConfig.ubah_frasa;
  const h = await hantarDenganCubaSemula(calon, konteks.senaraiNama, senarai, {
    tidur: p.tidur,
    rawak: p.rawak,
    config: { ...aiConfig, cuba_semula, had_masa_s },
  });
  if (h.status === 'disekat') return { status: 'disekat', padanan: h.padanan };
  if (h.status === 'tidak_sah' || h.status === 'terlalu_besar') return { status: 'tidak_sah' };
  if (h.status === 'gagal') return { status: 'gagal' };
  const sumber = h.jawapan.sumber;
  const model = sumber === 'ON_DEVICE' ? aiConfig.ubah_frasa.model_peranti : h.model;
  const s = sahkanUbah(frasa, h.jawapan.teks, konteks.larangan);
  return 'teks' in s ? { status: 'siap', teks: s.teks, sumber, model } : { status: 'ditolak', sebab: s.sebab, sumber, model };
}
