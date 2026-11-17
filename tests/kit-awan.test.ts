// Penghantar awan kit (P3a, PRD §4.4, D6 hingga D8): parameter getGenerativeModel dan App Check, dengan modul Firebase dipalsukan.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { aiConfig, firebaseWeb, type FirebaseWeb } from '../src/kit/config';
import { skemaJson } from '../src/kit/skema';

const palsu = vi.hoisted(() => ({
  initializeApp: vi.fn(() => ({ nama: 'app' })),
  initializeAppCheck: vi.fn(),
  getGenerativeModel: vi.fn(),
  generateContent: vi.fn(),
  getAI: vi.fn(() => ({ nama: 'ai' })),
}));

vi.mock('firebase/app', () => ({ getApps: () => [], initializeApp: palsu.initializeApp }));
vi.mock('firebase/app-check', () => ({
  initializeAppCheck: palsu.initializeAppCheck,
  ReCaptchaEnterpriseProvider: class {
    constructor(public kunci: string) {}
  },
  ReCaptchaV3Provider: class {
    constructor(public kunci: string) {}
  },
}));
vi.mock('firebase/ai', () => ({
  getAI: palsu.getAI,
  getGenerativeModel: palsu.getGenerativeModel,
  GoogleAIBackend: class {},
  InferenceMode: { PREFER_IN_CLOUD: 'prefer_in_cloud', ONLY_ON_DEVICE: 'only_on_device' },
  InferenceSource: { ON_DEVICE: 'on_device', IN_CLOUD: 'in_cloud' },
}));

const dipasang: FirebaseWeb = {
  ...firebaseWeb,
  apiKey: 'kunci-ujian',
  projectId: 'projek-ujian',
  appId: '1:1:web:1',
  app_check: { pembekal: 'recaptcha-enterprise', site_key: 'site-ujian', wajib: true },
};

beforeEach(() => {
  vi.resetModules();
  palsu.getGenerativeModel.mockReturnValue({ generateContent: palsu.generateContent });
});

async function bina(f: FirebaseWeb) {
  const { binaPenghantarAwan } = await import('../src/kit/awan');
  return binaPenghantarAwan(f);
}

describe('binaPenghantarAwan', () => {
  it('konfigurasi kosong: null, Firebase tidak dimulakan', async () => {
    expect(await bina({ ...dipasang, apiKey: '' })).toBeNull();
    expect(palsu.initializeApp).not.toHaveBeenCalled();
  });

  it('J7: bahasa output kit yang diisytihar kepada SDK termasuk BM (ms), jadi sandaran peranti SDK menolak kit dwibahasa', () => {
    expect(aiConfig.bahasa_kit).toContain('ms');
    expect(aiConfig.bahasa_kit).toContain('en');
  });

  it('PREFER_IN_CLOUD dengan model dari config, JSON Schema kit, parameter peranti EN; App Check reCAPTCHA; tiada pengumpulan data', async () => {
    const p = await bina(dipasang);
    // J2: satu penghantar setiap model config, urutan sama; App Check dimulakan sekali sahaja.
    expect(p?.map((x) => x.model)).toEqual(aiConfig.model_awan);
    expect(palsu.getGenerativeModel).toHaveBeenCalledTimes(aiConfig.model_awan.length);
    expect(palsu.initializeAppCheck).toHaveBeenCalledTimes(1);
    expect(palsu.initializeApp).toHaveBeenCalledWith(expect.objectContaining({ apiKey: 'kunci-ujian' }), { automaticDataCollectionEnabled: false });
    const [, opsyen] = palsu.initializeAppCheck.mock.calls[0] as unknown as [unknown, { provider: { kunci: string }; isTokenAutoRefreshEnabled: boolean }];
    expect(opsyen.provider.kunci).toBe('site-ujian');
    // J17: segar automatik mesti selari dengan automaticDataCollectionEnabled: false, jika tidak App Check mencetak amaran konsol.
    expect(opsyen.isTokenAutoRefreshEnabled).toBe(false);
    aiConfig.model_awan.forEach((model, i) => {
      const [, param] = palsu.getGenerativeModel.mock.calls[i] as unknown as [unknown, Record<string, never>];
      expect(param).toEqual({
        mode: 'prefer_in_cloud',
        inCloudParams: {
          model,
          generationConfig: { responseMimeType: 'application/json', responseJsonSchema: skemaJson(), temperature: aiConfig.suhu },
        },
        onDeviceParams: {
          createOptions: {
            expectedInputs: [{ type: 'text', languages: aiConfig.bahasa_peranti }],
            // J7 (D56): output kit = BM + EN; Nano tiada BM, jadi SDK tidak menyerahkan kit penuh kepada Nano (U7).
            expectedOutputs: [{ type: 'text', languages: aiConfig.bahasa_kit }],
          },
          promptOptions: { responseConstraint: skemaJson() },
        },
      });
    });
  });

  it('hantar: prompt mengandungi JSON gerbang; inferenceSource dipetakan ke lencana', async () => {
    const p = (await bina(dipasang))![0]!;
    palsu.generateContent.mockResolvedValueOnce({ response: { text: () => '{"a":1}', inferenceSource: 'in_cloud' } });
    const isyarat = new AbortController().signal;
    expect(await p.hantar('{"subjek":"Sains"}', isyarat)).toEqual({ teks: '{"a":1}', sumber: 'IN_CLOUD' });
    expect(palsu.generateContent.mock.calls[0]![0]).toContain('{"subjek":"Sains"}');
    // J2: isyarat had masa diteruskan ke fetch SDK (SingleRequestOptions.signal).
    expect(palsu.generateContent.mock.calls[0]![1]).toEqual({ signal: isyarat });
    palsu.generateContent.mockResolvedValueOnce({ response: { text: () => '{}', inferenceSource: 'on_device' } });
    expect((await p.hantar('{}')).sumber).toBe('ON_DEVICE');
  });
});

describe('binaPenulisKitPeranti (J7)', () => {
  const tetapLM = (availability: () => Promise<string>) => vi.stubGlobal('LanguageModel', { availability: vi.fn(availability) });
  async function binaP(f: FirebaseWeb = dipasang) {
    const { binaPenulisKitPeranti } = await import('../src/kit/peranti');
    return binaPenulisKitPeranti(f);
  }

  it('tanpa LanguageModel, model belum available, atau konfigurasi kosong: null dan tiada model dibina', async () => {
    vi.unstubAllGlobals();
    palsu.getGenerativeModel.mockClear();
    expect(await binaP()).toBeNull();
    tetapLM(async () => 'downloadable');
    expect(await binaP()).toBeNull();
    tetapLM(async () => 'available');
    expect(await binaP({ ...dipasang, apiKey: '' })).toBeNull();
    tetapLM(async () => {
      throw new Error('NotSupportedError');
    });
    expect(await binaP()).toBeNull();
    expect(palsu.getGenerativeModel).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('ONLY_ON_DEVICE EN, responseConstraint + isyarat batal diberi kepada prompt Chrome; jawapan bukan peranti ditolak', async () => {
    tetapLM(async () => 'available');
    palsu.getGenerativeModel.mockClear();
    const p = (await binaP())!;
    expect(p.model).toBe(aiConfig.sandaran_peranti.model);
    const isyarat = new AbortController().signal;
    palsu.generateContent.mockResolvedValueOnce({ response: { text: () => '{"pembuka":[]}', inferenceSource: 'on_device' } });
    expect(await p.tulis('prompt satu band', { type: 'object' }, isyarat)).toBe('{"pembuka":[]}');
    const [, param] = palsu.getGenerativeModel.mock.calls.at(-1) as unknown as [unknown, { mode: string; onDeviceParams: { createOptions: unknown; promptOptions: { signal: AbortSignal } } }];
    expect(param.mode).toBe('only_on_device');
    expect(param.onDeviceParams.createOptions).toEqual({
      expectedInputs: [{ type: 'text', languages: aiConfig.bahasa_peranti }],
      expectedOutputs: [{ type: 'text', languages: aiConfig.bahasa_peranti }],
    });
    expect(param.onDeviceParams.promptOptions).toEqual({ responseConstraint: { type: 'object' }, signal: isyarat });
    palsu.generateContent.mockResolvedValueOnce({ response: { text: () => '{}', inferenceSource: 'in_cloud' } });
    await expect(p.tulis('x', {}, isyarat)).rejects.toThrow('bukan_peranti');
    vi.unstubAllGlobals();
    await expect(p.tulis('x', {}, isyarat)).rejects.toThrow('peranti_tiada');
  });
});
