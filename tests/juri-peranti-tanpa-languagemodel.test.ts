// J6 (PRAHANTAR §6 J6, U8, D55): `ONLY_ON_DEVICE` dalam `@firebase/ai` 3.1.0 SEBENAR (tidak dipalsukan) tanpa `LanguageModel`.
// SDK tidak membina penyesuai Chrome bila `LanguageModel` tiada, lalu `callCloudOrDevice` menghantar permintaan ke awan
// (firebase-js-sdk#10635); juri mengukur rekod kanari sampai ke `fetch` (173 bait). Hanya `fetch` dipalsukan di sini: ia merekod
// setiap badan dan menjawab seperti awan supaya kebocoran kelihatan sebagai kejayaan, bukan ralat rangkaian.
// Binaan PELAYAR SDK dipakai (vitest menyelesaikan `firebase/ai` ke binaan Node, yang tiada penyesuai Chrome langsung), supaya ujian
// ini menguji kod yang sama dengan Chrome.
// Merah atas kod sebelum J6 (penulis dibina dan `tulis` sampai ke `fetch`); hijau dengan pengawal `src/ulasan/peranti.ts`.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from 'firebase/ai';
import { apFirebase } from '../src/kit/awan';
import type { FirebaseWeb } from '../src/kit/config';
import { db } from '../src/kelas/db';
import { pasangPengawalFetch, RalatPengawal } from '../src/keluar/hantarAwan';
import { adaModelPeranti, binaPenulisPeranti } from '../src/ulasan/peranti';

vi.mock('firebase/ai', async () => {
  const { createRequire } = await import('node:module');
  const { dirname, join } = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const dariFirebase = createRequire(createRequire(import.meta.url).resolve('firebase/package.json'));
  const akar = dirname(dariFirebase.resolve('@firebase/ai/package.json'));
  return import(/* @vite-ignore */ pathToFileURL(join(akar, 'dist/esm/index.esm.js')).href);
});

const firebaseSintetik: FirebaseWeb = {
  apiKey: 'ujian-kunci-sintetik',
  authDomain: 'ujian-sintetik.firebaseapp.com',
  projectId: 'ujian-sintetik',
  appId: '1:000000000000:web:0000000000000000',
  messagingSenderId: '000000000000',
  app_check: { pembekal: 'recaptcha-enterprise', site_key: '', wajib: false },
};

const KANARI = JSON.stringify({ nama: 'Juliana Majalang', purata: 37, nota: 'Faham konsep pecahan, perlu latihan membaca.' });
const JAWAPAN_MODEL = '{"band":"B3"}';

let badan: string[];
const fetchPalsu = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
  badan.push(typeof init?.body === 'string' ? init.body : '');
  const jawapan = { candidates: [{ content: { role: 'model', parts: [{ text: JAWAPAN_MODEL }] }, finishReason: 'STOP' }] };
  return new Response(JSON.stringify(jawapan), { status: 200, headers: { 'Content-Type': 'application/json' } });
});

/** `LanguageModel` palsu yang cukup untuk penyesuai Chrome SDK: tersedia, satu sesi, `prompt` pulang JSON tetap. */
const languageModelPalsu = {
  availability: vi.fn(async () => 'available'),
  create: vi.fn(async () => ({ prompt: vi.fn(async () => JAWAPAN_MODEL), destroy: vi.fn() })),
};

/** SDK membaca `window.LanguageModel` (jsdom: `window` bukan `globalThis`); pasang/buang pada kedua-duanya seperti pelayar. */
const sasaranLm = () => [globalThis, ...(typeof window === 'undefined' ? [] : [window])] as { LanguageModel?: unknown }[];
const pasangLm = () => sasaranLm().forEach((o) => (o.LanguageModel = languageModelPalsu));
const buangLm = () => sasaranLm().forEach((o) => delete o.LanguageModel);

const kanariKeluar = () => badan.some((b) => b.includes('Juliana Majalang'));

beforeEach(() => {
  badan = [];
  fetchPalsu.mockClear();
  vi.stubGlobal('fetch', fetchPalsu);
  buangLm();
});

afterEach(async () => {
  vi.unstubAllGlobals();
  buangLm();
  await db.log_keluar.clear();
});

describe('J6: penulis peranti tanpa LanguageModel (SDK sebenar)', () => {
  it('prasyarat: SDK sendiri menghantar ONLY_ON_DEVICE ke awan bila LanguageModel tiada (sebab pengawal wujud)', async () => {
    const app = await apFirebase(firebaseSintetik);
    const model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), { mode: InferenceMode.ONLY_ON_DEVICE });
    await model.generateContent(KANARI).catch(() => undefined);
    // Jika SDK masa depan membaiki #10635, ujian ini merah: semak semula dakwaan dalam /had dan README.
    expect(kanariKeluar()).toBe(true);
  });

  it('tiada LanguageModel: penulis tidak dibina dan rekod kanari tidak sampai ke fetch', async () => {
    expect(adaModelPeranti()).toBe(false);
    const penulis = await binaPenulisPeranti('sistem', { type: 'object' }, firebaseSintetik);
    await penulis?.tulis(KANARI).catch(() => undefined);
    expect(penulis).toBeNull();
    expect(fetchPalsu).not.toHaveBeenCalled();
    expect(kanariKeluar()).toBe(false);
  });

  it('LanguageModel hilang selepas penulis dibina: tulis melempar peranti_tiada, tiada fetch', async () => {
    pasangLm();
    const penulis = await binaPenulisPeranti('sistem', { type: 'object' }, firebaseSintetik);
    expect(penulis).not.toBeNull();
    buangLm();
    await expect(penulis!.tulis(KANARI)).rejects.toThrow('peranti_tiada');
    expect(fetchPalsu).not.toHaveBeenCalled();
  });

  it('LanguageModel ada: jawapan datang dari peranti, tiada fetch', async () => {
    pasangLm();
    const penulis = await binaPenulisPeranti('sistem', { type: 'object' }, firebaseSintetik);
    await expect(penulis!.tulis(KANARI)).resolves.toBe(JAWAPAN_MODEL);
    expect(fetchPalsu).not.toHaveBeenCalled();
  });

  it('lapisan kedua: pengawal fetch menyekat permintaan ONLY_ON_DEVICE yang SDK hantar ke awan, dan merekodnya', async () => {
    const tanggal = pasangPengawalFetch();
    try {
      const app = await apFirebase(firebaseSintetik);
      const model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), { mode: InferenceMode.ONLY_ON_DEVICE });
      const ralat = await model.generateContent(KANARI).catch((e: unknown) => e);
      expect(ralat).toBeInstanceOf(Error);
      expect(fetchPalsu).not.toHaveBeenCalled();
      const log = await db.log_keluar.toArray();
      expect(log).toHaveLength(1);
      expect(log[0]).toMatchObject({ status: 'pengawal', payload: '', medan_murid: 0 });
      expect(RalatPengawal).toBeDefined();
    } finally {
      tanggal();
    }
  });
});
