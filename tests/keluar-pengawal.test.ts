// Pengawal fetch J6 (D55): hanya teks yang `hantarAwan` sedang luluskan boleh sampai ke laluan model; yang lain disekat + direkod.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keluarConfig } from '../src/config';
import { db } from '../src/kelas/db';
import { hantarAwan, pasangPengawalFetch, RalatPengawal, teksBadanModel, ujiPengawal, type PenghantarAwan } from '../src/keluar/hantarAwan';
import { binaKitRequest } from '../src/keluar/permintaan';

const URL_MODEL = 'https://firebasevertexai.googleapis.com/v1beta/projects/p/models/gemini-x:generateContent';
const konteks = { subjek: 'BM', tahap: 'Tahun 5', penggal: 'Penggal 1', topik: 'Puisi', nada: 'mesra', bahasa: 'ms' as const, panjang: 'pendek' as const, komponen: [] };
const badanModel = (teks: string) => JSON.stringify({ contents: [{ role: 'user', parts: [{ text: teks }] }] });

let asal: ReturnType<typeof vi.fn>;
let sasaran: { fetch: typeof fetch };
let tanggal: () => void;

beforeEach(() => {
  asal = vi.fn(async () => new Response('{}', { status: 200 }));
  sasaran = { fetch: asal as unknown as typeof fetch };
  tanggal = pasangPengawalFetch(sasaran);
});

afterEach(async () => {
  tanggal();
  await db.log_keluar.clear();
});

describe('teksBadanModel', () => {
  it('menyambung teks contents dan systemInstruction', () => {
    const b = JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'a' }, { text: 'b' }] }], systemInstruction: { parts: [{ text: 'c' }] } });
    expect(teksBadanModel(b)).toBe('abc');
  });

  it('bahagian bukan teks atau badan bukan JSON = null (tidak boleh disahkan)', () => {
    expect(teksBadanModel(JSON.stringify({ contents: [{ parts: [{ inlineData: { data: 'x' } }] }] }))).toBeNull();
    expect(teksBadanModel(JSON.stringify({ contents: [{ parts: [{ text: 'a', inlineData: {} }] }] }))).toBeNull();
    expect(teksBadanModel('bukan json')).toBeNull();
  });
});

describe('pasangPengawalFetch', () => {
  it('POST ke laluan model tanpa kelulusan = RalatPengawal, tiada rangkaian, log pengawal tanpa payload', async () => {
    await expect(sasaran.fetch(URL_MODEL, { method: 'POST', body: badanModel('rekod murid') })).rejects.toBeInstanceOf(RalatPengawal);
    expect(asal).not.toHaveBeenCalled();
    const log = await db.log_keluar.toArray();
    expect(log).toEqual([expect.objectContaining({ status: 'pengawal', payload: '', model: 'gemini-x', url: 'firebasevertexai.googleapis.com' })]);
  });

  it('streamGenerateContent dan objek Request juga diperiksa', async () => {
    const url = URL_MODEL.replace(':generateContent', ':streamGenerateContent?alt=sse');
    await expect(sasaran.fetch(new Request(url, { method: 'POST', body: badanModel('x') }))).rejects.toBeInstanceOf(RalatPengawal);
    expect(asal).not.toHaveBeenCalled();
  });

  it('permintaan lain (GET, App Check, aset) dihantar terus', async () => {
    await sasaran.fetch(URL_MODEL);
    await sasaran.fetch('https://content-firebaseappcheck.googleapis.com/v1/projects/p/apps/a:exchangeRecaptchaEnterpriseToken', { method: 'POST', body: '{}' });
    expect(asal).toHaveBeenCalledTimes(2);
  });

  it('idempoten: pasang dua kali tidak membalut dua kali', () => {
    const balut = sasaran.fetch;
    pasangPengawalFetch(sasaran)();
    expect(sasaran.fetch).toBe(balut);
  });

  it('hantarAwan meluluskan teks prompt TEPAT semasa penerbangan sahaja', async () => {
    const prompt = (json: string) => `PROMPT\n${json}`;
    let dalam = '';
    const penghantar: PenghantarAwan = {
      model: 'gemini-x',
      prompt,
      hantar: async (json) => {
        dalam = json;
        await sasaran.fetch(URL_MODEL, { method: 'POST', body: badanModel(prompt(json)) });
        // Teks yang sama dengan tambahan (cth rekod murid dilampirkan) tidak lulus walaupun kit sedang diluluskan.
        await expect(sasaran.fetch(URL_MODEL, { method: 'POST', body: badanModel(prompt(json) + ' Juliana') })).rejects.toBeInstanceOf(RalatPengawal);
        return { teks: '{}', sumber: 'IN_CLOUD' };
      },
    };
    const hasil = await hantarAwan(binaKitRequest(konteks, []), [], penghantar);
    expect(hasil.status).toBe('berjaya');
    expect(asal).toHaveBeenCalledTimes(1);
    // Selepas hantarAwan selesai kelulusan dilepaskan.
    await expect(sasaran.fetch(URL_MODEL, { method: 'POST', body: badanModel(prompt(dalam)) })).rejects.toBeInstanceOf(RalatPengawal);
  });
});

describe('ujiPengawal (butang /keluar)', () => {
  it('pengawal pada fetch global: rekod kanari disekat', async () => {
    const asalGlobal = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', asalGlobal);
    const t = pasangPengawalFetch();
    try {
      await expect(ujiPengawal()).resolves.toEqual({ status: 'disekat' });
      expect(asalGlobal).not.toHaveBeenCalled();
    } finally {
      t();
      vi.unstubAllGlobals();
    }
  });

  it('tanpa pengawal: hasil terlepas (butang tidak berbohong)', async () => {
    const asalGlobal = vi.fn(async () => new Response('{}', { status: 400 }));
    vi.stubGlobal('fetch', asalGlobal);
    try {
      await expect(ujiPengawal()).resolves.toEqual({ status: 'terlepas', http: 400 });
      expect(asalGlobal).toHaveBeenCalledWith(keluarConfig.pengawal.ujian_url, expect.objectContaining({ method: 'POST' }));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
