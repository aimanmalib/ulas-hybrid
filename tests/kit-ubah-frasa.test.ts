// J10 (D63): tulis semula satu frasa bank (`PREFER_ON_DEVICE`): gerbang keluar yang sama, prompt, pengesah jawapan, penghantar SDK.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../src/kelas/db';
import { hantarAwan, pasangPengawalFetch, RalatPengawal, type PenghantarAwan } from '../src/keluar/hantarAwan';
import { binaKitRequest, SkemaPermintaanAwan } from '../src/keluar/permintaan';
import { aiConfig, firebaseWeb, kitConfig, type FirebaseWeb } from '../src/kit/config';
import { binaPromptUbah, sahkanUbah, ubahFrasa, type Bahasa } from '../src/kit/ubahFrasa';

const palsu = vi.hoisted(() => ({
  getGenerativeModel: vi.fn(),
  generateContent: vi.fn(),
  initializeAppCheck: vi.fn(),
}));
vi.mock('firebase/app', () => ({ getApps: () => [], initializeApp: () => ({ nama: 'app' }) }));
vi.mock('firebase/app-check', () => ({
  initializeAppCheck: palsu.initializeAppCheck,
  ReCaptchaEnterpriseProvider: class {},
  ReCaptchaV3Provider: class {},
}));
vi.mock('firebase/ai', () => ({
  getAI: () => ({ nama: 'ai' }),
  getGenerativeModel: palsu.getGenerativeModel,
  GoogleAIBackend: class {},
  InferenceMode: { PREFER_IN_CLOUD: 'prefer_in_cloud', PREFER_ON_DEVICE: 'prefer_on_device', ONLY_ON_DEVICE: 'only_on_device' },
  InferenceSource: { ON_DEVICE: 'on_device', IN_CLOUD: 'in_cloud' },
}));

const NAMA = kitConfig.pemegang_nama;
const FRASA = `${NAMA} reads short texts with growing confidence.`;
const GAYA = Object.keys(aiConfig.ubah_frasa.gaya);
const konteks = { senaraiNama: ['Juliana Majalang', 'Aiman bin Rosli'], larangan: ['lazy'] };
const segera = { tidur: async () => undefined, rawak: () => 0.5 };

function penghantar(model: string, jawapan: (json: string) => Promise<{ teks: string; sumber: 'IN_CLOUD' | 'ON_DEVICE' }>): PenghantarAwan & { hantar: ReturnType<typeof vi.fn> } {
  return { model, prompt: binaPromptUbah, hantar: vi.fn(jawapan) };
}
const http = (status: number) => Object.assign(new Error(`HTTP ${status}`), { customErrorData: { status } });

beforeEach(async () => {
  await db.log_keluar.clear();
  palsu.getGenerativeModel.mockReset();
  palsu.generateContent.mockReset();
  palsu.getGenerativeModel.mockReturnValue({ generateContent: palsu.generateContent });
});

describe('config + gerbang', () => {
  it('tiga gaya dalam config (warmer, shorter, simpler), setiap satu ada arahan', () => {
    expect(GAYA).toEqual(['warmer', 'shorter', 'simpler']);
    for (const g of GAYA) expect(aiConfig.ubah_frasa.gaya[g]!.length).toBeGreaterThan(10);
  });

  it('SkemaPermintaanAwan: permintaan frasa sah; medan tambahan (nama murid) ditolak; KitRequest masih sah', () => {
    const ok = { tugas: 'ubah_frasa', frasa: FRASA, gaya: 'warmer', bahasa: 'en' };
    expect(SkemaPermintaanAwan.safeParse(ok).success).toBe(true);
    expect(SkemaPermintaanAwan.safeParse({ ...ok, nama: 'Juliana Majalang' }).success).toBe(false);
    expect(SkemaPermintaanAwan.safeParse({ ...ok, bahasa: 'both' }).success).toBe(false);
    const kelas = { subjek: 'BI', tahap: 'Year 4', penggal: 'Term 2', topik: 't', nada: 'mesra', bahasa: 'en' as const, panjang: 'pendek' as const, komponen: [] };
    expect(SkemaPermintaanAwan.safeParse(binaKitRequest(kelas, [])).success).toBe(true);
  });

  it('frasa yang menyebut murid kelas = disekat, tiada panggilan, log tanpa payload', async () => {
    const p = penghantar('m1', async () => ({ teks: 'x', sumber: 'IN_CLOUD' }));
    const h = await ubahFrasa('Juliana Majalang reads well.', 'warmer', 'en', konteks, { ...segera, penghantar: async () => [p] });
    expect(h.status).toBe('disekat');
    expect(p.hantar).not.toHaveBeenCalled();
    const log = await db.log_keluar.toArray();
    expect(log.map((l) => [l.status, l.payload])).toEqual([['disekat', '']]);
  });

  it('gaya tidak dikenali = tidak_sah tanpa panggilan; tiada Firebase = tiada_ai', async () => {
    const p = penghantar('m1', async () => ({ teks: 'x', sumber: 'IN_CLOUD' }));
    expect((await ubahFrasa(FRASA, 'louder', 'en', konteks, { penghantar: async () => [p] })).status).toBe('tidak_sah');
    expect(p.hantar).not.toHaveBeenCalled();
    expect((await ubahFrasa(FRASA, 'warmer', 'en', konteks, { penghantar: async () => null })).status).toBe('tiada_ai');
  });
});

describe('prompt', () => {
  it('arahan gaya dari config, bahasa, pemegang dan JSON yang lulus gerbang; tiada {{…}} tertinggal', () => {
    const json = JSON.stringify({ tugas: 'ubah_frasa', frasa: FRASA, gaya: 'simpler', bahasa: 'ms' });
    const p = binaPromptUbah(json);
    expect(p).toContain(aiConfig.ubah_frasa.gaya.simpler);
    expect(p).toContain(json);
    expect(p).toContain('Malay');
    expect(p).toContain(NAMA);
    expect(p).not.toMatch(/\{\{\w+\}\}/);
  });
});

describe('sahkanUbah', () => {
  const tolak = (mentah: string) => {
    const s = sahkanUbah(FRASA, mentah, konteks.larangan);
    return 'sebab' in s ? s.sebab : null;
  };
  it('jawapan baik diterima, petikan pembalut dibuang', () => {
    expect(sahkanUbah(FRASA, `"${NAMA} reads short texts more and more confidently."`, [])).toEqual({ teks: `${NAMA} reads short texts more and more confidently.` });
  });
  it('setiap sebab tolak', () => {
    expect(tolak('  ')).toBe('kosong');
    expect(tolak(`Here it is:\n${NAMA} reads well.`)).toBe('berbilang_baris');
    expect(tolak(`${NAMA} ${'a'.repeat(aiConfig.teks_maks_aksara)}`)).toBe('panjang');
    expect(tolak('Juliana reads short texts confidently.')).toBe('pemegang');
    expect(tolak(`${NAMA} and ${NAMA} read.`)).toBe('pemegang');
    expect(tolak(`${NAMA} is not lazy when reading short texts.`)).toBe('larangan');
    expect(tolak(` ${FRASA.replace(' ', '  ')} `)).toBe('sama');
  });
  it('perkataan larangan yang sudah ada dalam frasa asal tidak menolak', () => {
    expect(sahkanUbah(`${NAMA} is never lazy.`, `${NAMA} is never lazy at all.`, ['lazy'])).toEqual({ teks: `${NAMA} is never lazy at all.` });
  });
});

describe('ubahFrasa melalui hantarAwan', () => {
  it('jawapan peranti: lencana ON_DEVICE + model peranti dari config; log keluar "peranti"', async () => {
    const p = penghantar('gemini-3.5-flash-lite', async () => ({ teks: `${NAMA} reads short texts with real joy.`, sumber: 'ON_DEVICE' }));
    const h = await ubahFrasa(FRASA, 'warmer', 'en', konteks, { ...segera, penghantar: async () => [p] });
    expect(h).toEqual({ status: 'siap', teks: `${NAMA} reads short texts with real joy.`, sumber: 'ON_DEVICE', model: aiConfig.ubah_frasa.model_peranti });
    const [log] = await db.log_keluar.toArray();
    expect(log?.status).toBe('peranti');
    expect(JSON.parse(log!.payload)).toEqual({ tugas: 'ubah_frasa', frasa: FRASA, gaya: 'warmer', bahasa: 'en' });
  });

  it('awan: 500 lalu model kedua (cuba_semula config) → IN_CLOUD dengan nama model yang menjawab', async () => {
    const satu = penghantar('m1', async () => Promise.reject(http(500)));
    const dua = penghantar('m2', async () => ({ teks: `${NAMA} reads short texts well.`, sumber: 'IN_CLOUD' }));
    const h = await ubahFrasa(FRASA, 'shorter', 'en', konteks, { ...segera, penghantar: async () => [satu, dua] });
    expect(h).toMatchObject({ status: 'siap', sumber: 'IN_CLOUD', model: 'm2' });
    expect(satu.hantar).toHaveBeenCalledTimes(aiConfig.ubah_frasa.cuba_semula + 1);
  });

  it('400 = gagal tanpa cuba semula; jawapan melanggar pemegang = ditolak dengan sumber', async () => {
    const tetap = penghantar('m1', async () => Promise.reject(http(400)));
    expect((await ubahFrasa(FRASA, 'warmer', 'en', konteks, { ...segera, penghantar: async () => [tetap] })).status).toBe('gagal');
    expect(tetap.hantar).toHaveBeenCalledTimes(1);
    const buruk = penghantar('m1', async () => ({ teks: 'Aisyah reads well.', sumber: 'IN_CLOUD' }));
    expect(await ubahFrasa(FRASA, 'warmer', 'en', konteks, { ...segera, penghantar: async () => [buruk] })).toEqual({ status: 'ditolak', sebab: 'pemegang', sumber: 'IN_CLOUD', model: 'm1' });
  });

  it('pengawal fetch (J6): POST model dengan prompt tulis semula yang hantarAwan luluskan lepas; teks lain disekat', async () => {
    const sasaran = { fetch: vi.fn(async () => new Response('{}', { status: 200 })) as unknown as typeof fetch };
    const tanggal = pasangPengawalFetch(sasaran);
    const url = 'https://firebasevertexai.googleapis.com/v1beta/projects/p/models/m:generateContent';
    const badan = (teks: string) => JSON.stringify({ contents: [{ role: 'user', parts: [{ text: teks }] }] });
    try {
      const p: PenghantarAwan = {
        model: 'm1',
        prompt: binaPromptUbah,
        hantar: async (json) => {
          await sasaran.fetch(url, { method: 'POST', body: badan(binaPromptUbah(json)) });
          return { teks: `${NAMA} reads well.`, sumber: 'IN_CLOUD' };
        },
      };
      const h = await hantarAwan({ tugas: 'ubah_frasa', frasa: FRASA, gaya: 'shorter', bahasa: 'en' }, [], p);
      expect(h.status).toBe('berjaya');
      await expect(sasaran.fetch(url, { method: 'POST', body: badan(binaPromptUbah(JSON.stringify({ tugas: 'ubah_frasa', frasa: FRASA, gaya: 'shorter', bahasa: 'en' }))) })).rejects.toBeInstanceOf(RalatPengawal);
    } finally {
      tanggal();
    }
  });
});

describe('binaPenghantarUbah (SDK dipalsukan)', () => {
  const dipasang: FirebaseWeb = { ...firebaseWeb, apiKey: 'k', projectId: 'p', appId: '1:1:web:1', app_check: { pembekal: 'recaptcha-enterprise', site_key: 's', wajib: true } };

  it.each<[Bahasa]>([['en'], ['ms']])('mod PREFER_ON_DEVICE, bahasa frasa %s diisytihar kepada Chrome, satu model setiap model_awan', async (bahasa) => {
    vi.resetModules();
    const { binaPenghantarUbah } = await import('../src/kit/ubahFrasa');
    const senarai = await binaPenghantarUbah(bahasa, dipasang);
    expect(senarai?.map((s) => s.model)).toEqual(aiConfig.model_awan);
    const [, opsyen] = palsu.getGenerativeModel.mock.calls[0] as [
      unknown,
      { mode: string; inCloudParams: { model: string }; onDeviceParams: { createOptions: { expectedOutputs: unknown } } },
    ];
    expect(opsyen.mode).toBe('prefer_on_device');
    expect(opsyen.inCloudParams.model).toBe(aiConfig.model_awan[0]);
    expect(opsyen.onDeviceParams.createOptions.expectedOutputs).toEqual([{ type: 'text', languages: [bahasa] }]);
    expect(palsu.initializeAppCheck).toHaveBeenCalled();
  });

  it('inferenceSource SDK dipetakan ke lencana; prompt yang dihantar = prompt yang pengawal benarkan', async () => {
    vi.resetModules();
    const { binaPenghantarUbah } = await import('../src/kit/ubahFrasa');
    palsu.generateContent.mockResolvedValue({ response: { text: () => 'x', inferenceSource: 'on_device' } });
    const [p] = (await binaPenghantarUbah('en', dipasang))!;
    const json = JSON.stringify({ tugas: 'ubah_frasa', frasa: FRASA, gaya: 'warmer', bahasa: 'en' });
    expect(await p!.hantar(json)).toEqual({ teks: 'x', sumber: 'ON_DEVICE' });
    expect(palsu.generateContent.mock.calls[0]![0]).toBe(p!.prompt!(json));
  });

  it('konfigurasi kosong = null', async () => {
    const { binaPenghantarUbah } = await import('../src/kit/ubahFrasa');
    expect(await binaPenghantarUbah('en', { ...dipasang, apiKey: '' })).toBeNull();
  });
});
