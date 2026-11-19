/**
 * Pupil comments on the device: Firebase AI Logic `getGenerativeModel` with `InferenceMode.ONLY_ON_DEVICE`, `initialPrompts`,
 * a `responseConstraint` JSON schema, and `initializeDeviceModel()` behind a button. In `@firebase/ai` 3.1.0 this mode still
 * calls the cloud when the browser has no `LanguageModel` (firebase-js-sdk issue 10635), so this file adds its own guard: the
 * writer is not built without `LanguageModel`, and any answer whose `inferenceSource` is not `ON_DEVICE` is rejected.
 * Comments below are in Malay ("ulasan" = comment, "peranti" = device).
 */
import { apFirebase } from '../kit/awan';
import { firebaseAsas, firebaseWeb, type FirebaseWeb } from '../kit/config';
import { ulasanConfig } from './config';

/** Penulis ulasan di peranti: satu panggilan setiap murid; teks = JSON `PilihanUlasan` mentah. */
export interface PenulisPeranti {
  /** `initializeDeviceModel()` selepas butang (PRD §4.5, §4.7): muat turun model dengan kemajuan 0 hingga 1. */
  sediakan(kemajuan: (pecahan: number) => void): Promise<void>;
  tulis(rekod: string): Promise<string>;
}

/**
 * `LanguageModel` (Prompt API Chrome) wujud dalam konteks ini (J6). Objek yang dibaca = objek yang SDK baca (`window` jika ada, jika
 * tidak `globalThis`; `chromeAdapterFactory` 3.1.0), supaya pengawal dan SDK tidak pernah berbeza pendapat.
 */
export const adaModelPeranti = (): boolean =>
  typeof ((typeof window === 'undefined' ? globalThis : window) as { LanguageModel?: unknown }).LanguageModel !== 'undefined';

/**
 * Gemini Nano melalui Firebase AI Logic `ONLY_ON_DEVICE` (PRD §4.5, D3, D4). SDK sendiri BUKAN jaminan: dalam `@firebase/ai` 3.1.0,
 * tanpa `LanguageModel` SDK tidak membina penyesuai Chrome dan `callCloudOrDevice` menghantar permintaan ke AWAN
 * (`firebase-js-sdk#10635`). Pengawal J6 (D55): penulis tidak dibina tanpa `LanguageModel`, setiap `tulis` menyemaknya semula, dan
 * jawapan yang `inferenceSource`-nya bukan `ON_DEVICE` ditolak. Pengawal `fetch` (`pasangPengawalFetch` dalam `src/keluar/hantarAwan.ts`) lapisan kedua.
 * SDK membina sesi baharu (dengan `initialPrompts`) setiap panggilan, jadi konteks satu murid tidak dibawa ke murid lain.
 * Konfigurasi web belum dipasang = null (SDK mewajibkan apiKey/projectId/appId walaupun tiada rangkaian; mod templat dipakai, D40).
 */
export async function binaPenulisPeranti(sistem: string, skema: Record<string, unknown>, f: FirebaseWeb = firebaseWeb): Promise<PenulisPeranti | null> {
  if (!firebaseAsas(f)) return null;
  if (!adaModelPeranti()) return null;
  const [app, ai] = await Promise.all([apFirebase(f), import('firebase/ai')]);
  const bahasa = ulasanConfig.bahasa_peranti;
  const model = ai.getGenerativeModel(ai.getAI(app, { backend: new ai.GoogleAIBackend() }), {
    mode: ai.InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: 'text', languages: bahasa }],
        expectedOutputs: [{ type: 'text', languages: bahasa }],
        initialPrompts: [{ role: 'system', content: [{ type: 'text', value: sistem }] }],
      },
      promptOptions: { responseConstraint: skema },
    },
  });
  return {
    sediakan: (kemajuan) => model.initializeDeviceModel(kemajuan),
    tulis: async (rekod) => {
      if (!adaModelPeranti()) throw new Error('peranti_tiada');
      const { response } = await model.generateContent(rekod);
      if (response.inferenceSource !== ai.InferenceSource.ON_DEVICE) throw new Error('bukan_peranti');
      return response.text();
    },
  };
}
