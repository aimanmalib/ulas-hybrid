/**
 * On-device model status for the badge and the setup panel: `available`, `downloadable`, `downloading` (with progress) or
 * `unavailable` with a reason (phone, not Chrome, hardware). `LanguageModel.availability()` is read directly for status only;
 * generation and the model download always go through Firebase AI Logic (`src/ulasan/peranti.ts`).
 * Comments below are in Malay ("model" = model, "status" = status).
 */
import { useSyncExternalStore } from 'react';
import { firebaseAsas } from '../kit/config';
import { ulasanConfig } from '../ulasan/config';

/**
 * Status model peranti (PRD §4.7). `availability()` dibaca terus dari API Chrome untuk status SAHAJA (PRD membenarkannya);
 * menjana dan memuat turun tetap melalui SDK (`src/ulasan/peranti.ts`).
 */
export type StatusModel =
  | { status: 'menyemak' }
  | { status: 'available' }
  | { status: 'downloadable' }
  | { status: 'downloading'; pecahan: number | null }
  | { status: 'unavailable'; sebab: SebabTiada };

export type SebabTiada = 'telefon' | 'bukan_chrome' | 'perkakasan';

interface ApiLanguageModel {
  availability(o: unknown): Promise<string>;
}

interface PersekitaranModel {
  LanguageModel?: ApiLanguageModel;
  navigator?: { userAgent?: string; userAgentData?: { mobile?: boolean } };
}

/** Telefon dan tablet = mod templat tanpa butang muat turun (PRD §4.7). */
export function telefon(nav: PersekitaranModel['navigator']): boolean {
  if (nav?.userAgentData?.mobile !== undefined) return nav.userAgentData.mobile;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(nav?.userAgent ?? '');
}

export async function bacaStatusModel(env: PersekitaranModel = globalThis as PersekitaranModel): Promise<StatusModel> {
  if (telefon(env.navigator)) return { status: 'unavailable', sebab: 'telefon' };
  if (!env.LanguageModel) return { status: 'unavailable', sebab: 'bukan_chrome' };
  const bahasa = ulasanConfig.bahasa_peranti;
  let a: string;
  try {
    a = await env.LanguageModel.availability({
      expectedInputs: [{ type: 'text', languages: bahasa }],
      expectedOutputs: [{ type: 'text', languages: bahasa }],
    });
  } catch {
    return { status: 'unavailable', sebab: 'perkakasan' };
  }
  if (a === 'available') return { status: 'available' };
  if (a === 'downloadable') return { status: 'downloadable' };
  if (a === 'downloading') return { status: 'downloading', pecahan: null };
  return { status: 'unavailable', sebab: 'perkakasan' };
}

let semasa: StatusModel = { status: 'menyemak' };
let disemak = false;
const pendengar = new Set<() => void>();

export function tetapStatusModel(s: StatusModel): void {
  semasa = s;
  pendengar.forEach((f) => f());
}

export async function segarStatusModel(env?: PersekitaranModel): Promise<StatusModel> {
  disemak = true;
  const s = await bacaStatusModel(env);
  // Muat turun yang sedang dipantau (kemajuan dari SDK) tidak ditindih oleh bacaan status kasar.
  if (!(semasa.status === 'downloading' && s.status === 'downloading')) tetapStatusModel(s);
  return semasa;
}

export function useStatusModel(): StatusModel {
  if (!disemak) void segarStatusModel();
  return useSyncExternalStore(
    (f) => {
      pendengar.add(f);
      return () => pendengar.delete(f);
    },
    () => semasa,
  );
}

/** Ujian sahaja. */
export function setSemulaStatusModel(): void {
  semasa = { status: 'menyemak' };
  disemak = false;
}

/** Model peranti boleh dipakai (atau dimuat turun) dan konfigurasi Firebase asas ada. Dikongsi Laman (StatusNano) dan skrin Ulasan;
 * di sini, bukan dalam SkrinUlasan, supaya laman utama tidak memuat skrin Ulasan (P5h, pecahan bundle). */
export function perantiBoleh(m: StatusModel): boolean {
  return firebaseAsas() && (m.status === 'available' || m.status === 'downloadable' || m.status === 'downloading');
}
