import { firebaseAsas, firebaseWeb, aiConfig, type FirebaseWeb } from './config';
import { apFirebase } from './awan';

/** Penulis kit padat di peranti (J7, D56): satu panggilan setiap peringkat; teks = JSON mentah ikut `skema`. */
export interface PenulisKitPeranti {
  model: string;
  tulis(prompt: string, skema: Record<string, unknown>, isyarat: AbortSignal): Promise<string>;
}

type LanguageModelMinimum = { availability(o: unknown): Promise<string> };
const languageModel = (): LanguageModelMinimum | undefined =>
  ((typeof window === 'undefined' ? globalThis : window) as { LanguageModel?: LanguageModelMinimum }).LanguageModel;

/**
 * Gemini Nano melalui Firebase AI Logic `ONLY_ON_DEVICE` untuk sandaran kit (J7). Dibina HANYA bila `LanguageModel` wujud DAN model sudah
 * `available` (kit tidak memulakan muat turun; itu tindakan sedar di skrin ulasan). Pengawal J6 yang sama dengan penulis ulasan: tanpa
 * `LanguageModel` tiada penulis, setiap `tulis` menyemaknya semula, dan jawapan yang `inferenceSource`-nya bukan `ON_DEVICE` ditolak.
 * `isyarat` diberi kepada `prompt()` Chrome (`promptOptions.signal`) supaya batal dan had masa menghentikan Nano, bukan sekadar
 * berhenti menunggu. Model dibina setiap peringkat kerana `responseConstraint` dan isyarat berbeza setiap panggilan.
 */
export async function binaPenulisKitPeranti(f: FirebaseWeb = firebaseWeb): Promise<PenulisKitPeranti | null> {
  const lm = languageModel();
  if (!firebaseAsas(f) || !lm) return null;
  const bahasa = aiConfig.bahasa_peranti;
  const createOptions = { expectedInputs: [{ type: 'text' as const, languages: bahasa }], expectedOutputs: [{ type: 'text' as const, languages: bahasa }] };
  try {
    if ((await lm.availability(createOptions)) !== 'available') return null;
  } catch {
    return null;
  }
  const [app, ai] = await Promise.all([apFirebase(f), import('firebase/ai')]);
  const backend = ai.getAI(app, { backend: new ai.GoogleAIBackend() });
  return {
    model: aiConfig.sandaran_peranti.model,
    tulis: async (prompt, skema, isyarat) => {
      if (!languageModel()) throw new Error('peranti_tiada');
      // Jenis SDK 3.0 tidak menyenaraikan `signal`, tetapi `ChromeAdapterImpl.generateContent` memberi `promptOptions` terus kepada
      // `session.prompt()` Chrome, yang menerimanya (Prompt API). Pemboleh ubah, bukan literal, supaya semakan sifat lebihan tidak menolaknya.
      const promptOptions = { responseConstraint: skema, signal: isyarat };
      const model = ai.getGenerativeModel(backend, { mode: ai.InferenceMode.ONLY_ON_DEVICE, onDeviceParams: { createOptions, promptOptions } });
      const { response } = await model.generateContent(prompt);
      if (response.inferenceSource !== ai.InferenceSource.ON_DEVICE) throw new Error('bukan_peranti');
      return response.text();
    },
  };
}
