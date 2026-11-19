/**
 * Class kit in the cloud: Firebase AI Logic `getGenerativeModel` with `InferenceMode.PREFER_IN_CLOUD`, `inCloudParams`
 * (model list from `config/ai.json`, JSON response schema) and `onDeviceParams`. Also creates the single Firebase app with
 * App Check (reCAPTCHA Enterprise) and `automaticDataCollectionEnabled: false`. The input is an anonymous class summary that has
 * already passed `src/keluar/hantarAwan.ts`; `inferenceSource` from the response sets the badge on the kit.
 * Comments below are in Malay ("awan" = cloud, "kit" = class kit).
 */
import type { PenghantarAwan } from '../keluar/hantarAwan';
import { aiConfig, awanDipasang, firebaseWeb, type FirebaseWeb } from './config';
import { binaPrompt } from './prompt';
import { skemaJson } from './skema';

let appCheckSedia = false;

/** Satu apl Firebase untuk kit (awan) dan ulasan (peranti). Tiada pengepala X-Firebase-Appid, tiada pengumpulan data automatik (D9). */
export async function apFirebase(f: FirebaseWeb = firebaseWeb) {
  const { getApps, initializeApp } = await import('firebase/app');
  return (
    getApps()[0] ??
    initializeApp(
      { apiKey: f.apiKey, authDomain: f.authDomain, projectId: f.projectId, appId: f.appId, messagingSenderId: f.messagingSenderId },
      { automaticDataCollectionEnabled: false },
    )
  );
}

/**
 * Apl Firebase + App Check (D8) + `firebase/ai` dengan backend Google AI: dikongsi oleh kit (`binaPenghantarAwan`) dan tulis semula frasa
 * (J10, `ubahFrasa.ts`). App Check dipasang sekali bila site key ada.
 */
export async function sediaAI(f: FirebaseWeb = firebaseWeb) {
  const [app, appCheck, ai] = await Promise.all([apFirebase(f), import('firebase/app-check'), import('firebase/ai')]);
  if (f.app_check.site_key && !appCheckSedia) {
    // Token debug hanya dari env dev tempatan (D8); tidak pernah dikomit atau dibina ke produksi.
    const debug = import.meta.env.DEV ? (import.meta.env.VITE_APPCHECK_DEBUG_TOKEN as string | undefined) : undefined;
    if (debug) (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string }).FIREBASE_APPCHECK_DEBUG_TOKEN = debug;
    const provider =
      f.app_check.pembekal === 'recaptcha-enterprise'
        ? new appCheck.ReCaptchaEnterpriseProvider(f.app_check.site_key)
        : new appCheck.ReCaptchaV3Provider(f.app_check.site_key);
    // J17: tiada segar semula token automatik. Firebase hanya menyegar bila `automaticDataCollectionEnabled` juga benar, dan apl ini
    // mematikannya (D9), jadi `true` di sini tidak berkesan dan hanya mencetak amaran konsol. Token diambil bila kit dihantar.
    appCheck.initializeAppCheck(app, { provider, isTokenAutoRefreshEnabled: false });
    appCheckSedia = true;
  }
  return { ai, backend: ai.getAI(app, { backend: new ai.GoogleAIBackend() }) };
}

/**
 * Penghantar awan kit (PRD §4.4, D6, D7, D8): Firebase AI Logic `PREFER_IN_CLOUD` (sandaran peranti SDK ditolak untuk kit dwibahasa, D56), SATU penghantar setiap
 * model dalam `config/ai.json` `model_awan` (J2: urutan = keutamaan; skema JSON dan prompt sama). Ia hanya dipanggil oleh `hantarAwan`
 * (D5) dengan JSON yang sudah lulus gerbang. Konfigurasi web belum dipasang = `null` (kit jatuh ke templat, tiada rangkaian).
 * Firebase dimuat malas supaya binaan awal dan mod templat tidak membawanya.
 */
export async function binaPenghantarAwan(f: FirebaseWeb = firebaseWeb, senaraiModel: string[] = aiConfig.model_awan): Promise<PenghantarAwan[] | null> {
  if (!awanDipasang(f)) return null;
  const { ai, backend } = await sediaAI(f);
  const skema = skemaJson();
  return senaraiModel.map((namaModel) => {
    const model = ai.getGenerativeModel(backend, {
      mode: ai.InferenceMode.PREFER_IN_CLOUD,
      inCloudParams: {
        model: namaModel,
        generationConfig: { responseMimeType: 'application/json', responseJsonSchema: skema, temperature: aiConfig.suhu },
      },
      onDeviceParams: {
        createOptions: {
          expectedInputs: [{ type: 'text', languages: aiConfig.bahasa_peranti }],
          // J7 (D56): kit ditulis dalam BM + EN; Nano tiada BM, jadi semakan ketersediaan SDK menolak sandaran peranti untuk kit penuh.
          // Sandaran peranti kit = kit padat EN berperingkat (`src/kit/peranti.ts`), bukan permintaan ini.
          expectedOutputs: [{ type: 'text', languages: aiConfig.bahasa_kit }],
        },
        promptOptions: { responseConstraint: skema },
      },
    });
    return {
      model: namaModel,
      prompt: binaPrompt,
      hantar: async (json, isyarat) => {
        const { response } = await model.generateContent(binaPrompt(json), isyarat ? { signal: isyarat } : undefined);
        return { teks: response.text(), sumber: response.inferenceSource === ai.InferenceSource.ON_DEVICE ? 'ON_DEVICE' : 'IN_CLOUD' };
      },
    };
  });
}
