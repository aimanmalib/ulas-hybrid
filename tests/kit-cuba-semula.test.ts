// Awan tahan lasak (J2): cuba semula eksponen + jitter, model kedua, had masa setiap cubaan, satu log keluar setiap cubaan.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../src/kelas/db';
import type { Kelas } from '../src/kelas/skema';
import type { JawapanAwan, PenghantarAwan } from '../src/keluar/hantarAwan';
import { senaraiLog } from '../src/keluar/log';
import { aiConfig, kitConfig, SkemaAiConfig } from '../src/kit/config';
import { hantarDenganCubaSemula, masaUndur, type KemajuanAwan } from '../src/kit/cubaSemula';
import { binaKitRequest } from '../src/keluar/permintaan';
import { tulisKit } from '../src/kit/tulisKit';

// Fixture beku (bukan config pemilik): ujian mengunci BENTUK tingkah laku, bukan nilai yang pemilik ubah.
// Timings are scaled so a loaded CI host (timers firing hundreds of ms late) cannot flip the result (29 Nov: 50 ms flaked at load 40).
const C = {
  cuba_semula: 2,
  had_masa_s: 0.25,
  undur: { asas_ms: 1000, maks_ms: 8000, jitter: 0.2 },
  http_cuba_semula: [408, 429, 500, 502, 503, 504],
  corak_ralat_rangkaian: ['Failed to fetch'],
};
const OK: JawapanAwan = { teks: '{}', sumber: 'IN_CLOUD' };
const ralatHttp = (status: number) => Object.assign(new Error(`[${status} ] ralat ujian`), { customErrorData: { status } });

type Langkah = number | 'ok' | 'gantung' | Error;
function penghantar(model: string, langkah: Langkah[]) {
  let i = 0;
  const isyarat: AbortSignal[] = [];
  const hantar = vi.fn(async (_json: string, s?: AbortSignal): Promise<JawapanAwan> => {
    if (s) isyarat.push(s);
    const l = langkah[Math.min(i++, langkah.length - 1)]!;
    if (l === 'ok') return OK;
    if (l === 'gantung') return new Promise<never>(() => {});
    throw typeof l === 'number' ? ralatHttp(l) : l;
  });
  return { p: { model, hantar } satisfies PenghantarAwan, isyarat };
}

const konteks = { subjek: 'Sains', tahap: 'Tahun 4', penggal: 'Penggal 1', topik: 'Haiwan', nada: 'mesra', bahasa: 'ms' as const, panjang: 'pendek' as const, komponen: [] };
const calon = binaKitRequest(konteks, []);

beforeEach(async () => {
  localStorage.clear();
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('hantarDenganCubaSemula', () => {
  it('500, 500, 200: berjaya pada cubaan 3 model pertama; undur eksponen (1 s, 2 s); 3 entri log', async () => {
    const a = penghantar('model-a', [500, 500, 'ok']);
    const b = penghantar('model-b', ['ok']);
    const tidur = vi.fn(async () => {});
    const kemajuan: KemajuanAwan[] = [];
    // had_masa_s besar: penghantar tidak tergantung, jadi bajet J31 tidak memotong undur dalam ujian bentuk ini.
    const h = await hantarDenganCubaSemula(calon, [], [a.p, b.p], { config: { ...C, had_masa_s: 5 }, tidur, rawak: () => 0.5, kemajuan: (k) => kemajuan.push(k) });
    expect(h).toMatchObject({ status: 'berjaya', model: 'model-a', cubaan: 3 });
    expect(a.p.hantar).toHaveBeenCalledTimes(3);
    expect(b.p.hantar).not.toHaveBeenCalled();
    expect(tidur.mock.calls).toEqual([[1000], [2000]]);
    // J31: cubaan 2 dan 3 membawa kod HTTP cubaan yang gagal sebelumnya (skrin memapar "tahap percuma sibuk").
    expect(kemajuan).toEqual([1, 2, 3].map((cubaan) => ({ cubaan, jumlah: 6, model: 'model-a', ...(cubaan > 1 ? { http_lalu: 500 } : {}) })));
    const log = (await senaraiLog()).sort((x, y) => x.masa - y.masa);
    expect(log.map((l) => l.status).sort()).toEqual(['berjaya', 'gagal', 'gagal']);
    expect(new Set(log.map((l) => l.payload))).toEqual(new Set([JSON.stringify(calon)]));
  });

  it('500 x 3: model kedua dicuba (cubaan 4) dengan JSON yang sama; log mencatat model setiap cubaan', async () => {
    const a = penghantar('model-a', [500]);
    const b = penghantar('model-b', ['ok']);
    const h = await hantarDenganCubaSemula(calon, [], [a.p, b.p], { config: C, tidur: async () => {} });
    expect(h).toMatchObject({ status: 'berjaya', model: 'model-b', cubaan: 4 });
    expect(a.p.hantar).toHaveBeenCalledTimes(3);
    expect(b.p.hantar.mock.calls[0]![0]).toBe(a.p.hantar.mock.calls[0]![0]);
    const model = (await senaraiLog()).map((l) => `${l.model}:${l.status}`).sort();
    expect(model).toEqual(['model-a:gagal', 'model-a:gagal', 'model-a:gagal', 'model-b:berjaya']);
  });

  it('semua gagal: 6 cubaan, hasil gagal terakhir dengan kod HTTP', async () => {
    const a = penghantar('model-a', [503]);
    const b = penghantar('model-b', [500]);
    const h = await hantarDenganCubaSemula(calon, [], [a.p, b.p], { config: C, tidur: async () => {} });
    expect(h).toMatchObject({ status: 'gagal', http: 500, model: 'model-b', cubaan: 6 });
    expect(await senaraiLog()).toHaveLength(6);
  });

  it('tamat masa: cubaan yang tergantung dibatalkan (isyarat abort) dan dicuba semula', async () => {
    const a = penghantar('model-a', ['gantung', 'ok']);
    const h = await hantarDenganCubaSemula(calon, [], [a.p], { config: C, tidur: async () => {} });
    expect(h).toMatchObject({ status: 'berjaya', cubaan: 2 });
    expect(a.isyarat[0]!.aborted).toBe(true);
    expect(a.isyarat[1]!.aborted).toBe(false);
  });

  it('tamat masa setiap cubaan: hasil gagal bertanda tamat_masa', async () => {
    const a = penghantar('model-a', ['gantung']);
    const h = await hantarDenganCubaSemula(calon, [], [a.p], { config: { ...C, cuba_semula: 0 }, tidur: async () => {} });
    expect(h).toMatchObject({ status: 'gagal', tamat_masa: true, cubaan: 1 });
  });

  it.each([400, 401, 403, 404])('%i tidak dicuba semula dan model kedua tidak dicuba', async (kod) => {
    const a = penghantar('model-a', [kod, 'ok']);
    const b = penghantar('model-b', ['ok']);
    const tidur = vi.fn(async () => {});
    const h = await hantarDenganCubaSemula(calon, [], [a.p, b.p], { config: C, tidur });
    expect(h).toMatchObject({ status: 'gagal', http: kod, cubaan: 1 });
    expect(a.p.hantar).toHaveBeenCalledTimes(1);
    expect(b.p.hantar).not.toHaveBeenCalled();
    expect(tidur).not.toHaveBeenCalled();
  });

  it('429 dan ralat rangkaian dicuba semula; ralat lain tanpa kod HTTP tidak', async () => {
    const a = penghantar('model-a', [429, new Error('Failed to fetch'), 'ok']);
    expect(await hantarDenganCubaSemula(calon, [], [a.p], { config: { ...C, had_masa_s: 5 }, tidur: async () => {} })).toMatchObject({ status: 'berjaya', cubaan: 3 });
    const b = penghantar('model-b', [new Error('Schema tidak sah'), 'ok']);
    expect(await hantarDenganCubaSemula(calon, [], [b.p], { config: C, tidur: async () => {} })).toMatchObject({ status: 'gagal', cubaan: 1 });
  });

  it('luar talian selepas kegagalan: tiada cubaan lagi', async () => {
    const a = penghantar('model-a', [new Error('Failed to fetch'), 'ok']);
    const h = await hantarDenganCubaSemula(calon, [], [a.p], { config: C, tidur: async () => {}, dalamTalian: () => false });
    expect(h).toMatchObject({ status: 'gagal', cubaan: 1 });
  });

  it('payload disekat: tiada cubaan semula, tiada permintaan', async () => {
    const a = penghantar('model-a', ['ok']);
    const h = await hantarDenganCubaSemula(binaKitRequest({ ...konteks, topik: 'Haiwan Adam' }, []), ['Adam bin Rahman'], [a.p], { config: C });
    expect(h).toMatchObject({ status: 'disekat', cubaan: 1 });
    expect(a.p.hantar).not.toHaveBeenCalled();
  });
});

describe('masaUndur', () => {
  it('eksponen, terhad pada maks, jitter simetri dalam ±jitter', () => {
    const u = C.undur;
    expect([0, 1, 2, 3, 4].map((k) => masaUndur(k, u, () => 0.5))).toEqual([1000, 2000, 4000, 8000, 8000]);
    expect(masaUndur(0, u, () => 0)).toBe(800);
    expect(masaUndur(0, u, () => 1)).toBe(1200);
  });
});

describe('config/ai.json J2', () => {
  it('bentuk sah: senarai model unik, cuba semula, had masa, undur', () => {
    expect(SkemaAiConfig.safeParse(aiConfig).success).toBe(true);
    expect(SkemaAiConfig.safeParse({ ...aiConfig, model_awan: [] }).success).toBe(false);
    expect(SkemaAiConfig.safeParse({ ...aiConfig, model_awan: ['a', 'a'] }).success).toBe(false);
    expect(SkemaAiConfig.safeParse({ ...aiConfig, undur: { asas_ms: 9, maks_ms: 1, jitter: 0 } }).success).toBe(false);
  });
});

describe('tulisKit dengan senarai model', () => {
  const kelas: Kelas = {
    id: 'k1', nama: 'Ujian', subjek: 'Sains', tahap: 'Tahun 4', penggal: 'Penggal 1', topik: 'Haiwan', nada: 'mesra', bahasa: 'both',
    panjang: 'pendek', komponen: [{ kod: 'A', nama: 'Amali', min: 0, maks: 100 }], kitId: null, dicipta: 1, dikemaskini: 1,
  };
  beforeEach(async () => {
    await db.kelas.add(kelas);
  });

  it('model pertama 500 berterusan: kit dari model kedua (lalu pengesah kit yang sama), lencana memakai nama model kedua', async () => {
    const a = penghantar('model-a', [500]);
    const teks = JSON.stringify({
      frasa: [
        {
          band: kitConfig.band[0]!.kod,
          pembuka: { ms: ['{nama} awan'], en: ['{nama} cloud'] },
          kekuatan: [{ komponen: 'A', ms: ['Kuat'], en: ['Strong'] }],
          langkah: [{ komponen: 'A', ms: ['Latih'], en: ['Practise'] }],
          kehadiran: { baik: { ms: 'b', en: 'b' }, sederhana: { ms: 's', en: 's' }, rendah: { ms: 'r', en: 'r' } },
        },
      ],
      larangan: ['malas'],
    });
    const b = { model: 'model-b', hantar: vi.fn(async (): Promise<JawapanAwan> => ({ teks, sumber: 'IN_CLOUD' })) };
    const kemajuan = vi.fn();
    const h = await tulisKit('k1', { penghantar: async () => [a.p, b], tidur: async () => {}, kemajuan, dalamTalian: () => true });
    expect(h).toMatchObject({ status: 'siap', kit: { model: 'model-b', sumber: 'IN_CLOUD' } });
    expect(h.status === 'siap' && h.sebab).toBe(undefined);
    expect(kemajuan).toHaveBeenLastCalledWith({ cubaan: 1 + aiConfig.cuba_semula + 1, jumlah: 2 * (aiConfig.cuba_semula + 1), model: 'model-b', http_lalu: 500 });
  });

  it('semua model gagal 500: kit TEMPLAT bersebab awan_gagal', async () => {
    const a = penghantar('model-a', [500]);
    const h = await tulisKit('k1', { penghantar: async () => [a.p], tidur: async () => {}, dalamTalian: () => true });
    expect(h).toMatchObject({ status: 'siap', sebab: 'awan_gagal', kit: { sumber: 'TEMPLAT' } });
    expect(a.p.hantar).toHaveBeenCalledTimes(aiConfig.cuba_semula + 1);
  });
});

// J31 (PRAHANTAR §5 J31 (a)): pada waktu sibuk guru menunggu paling lama (1 + cuba_semula) × model × had_masa_s, termasuk undur.
describe('J31: had jumlah tunggu awan', () => {
  // Fixture beku dengan undur yang BESAR berbanding had masa: tanpa bajet, 4 × 250 ms + 2 × 400 ms undur = 1800 ms; bajet = 1000 ms.
  const J = { ...C, cuba_semula: 1, had_masa_s: 0.25, undur: { asas_ms: 400, maks_ms: 400, jitter: 0 } };
  const bajetMs = (1 + J.cuba_semula) * 2 * J.had_masa_s * 1000;

  it('semua cubaan tergantung: jumlah tunggu ≤ (1 + cuba_semula) × model × had_masa_s', async () => {
    const a = penghantar('model-a', ['gantung']);
    const b = penghantar('model-b', ['gantung']);
    const mula = performance.now();
    const h = await hantarDenganCubaSemula(calon, [], [a.p, b.p], { config: J, rawak: () => 0.5 });
    const tempoh = performance.now() - mula;
    expect(h).toMatchObject({ status: 'gagal', tamat_masa: true });
    // Margin 400 ms for a loaded host; without the budget the run takes 1800 ms, so the check still fails when the budget is gone.
    expect(tempoh).toBeLessThanOrEqual(bajetMs + 400);
  });

  it('bajet dari config semasa: formula yang sama dengan bilangan model config', async () => {
    const { bajetTungguMs } = await import('../src/kit/cubaSemula');
    expect(bajetTungguMs(aiConfig, aiConfig.model_awan.length)).toBe((1 + aiConfig.cuba_semula) * aiConfig.model_awan.length * aiConfig.had_masa_s * 1000);
  });

  // J32: body shape from the SDK's FETCH_ERROR message (`[status statusText] message details-JSON`), as quoted in the 25 Nov 429 body.
  const KUOTA = { http_kuota: [429], corak_kuota_harian: ['per day', 'PerDay'] };
  const ralat429 = (badan: string) =>
    Object.assign(new Error(`Error fetching from https://x/models/m:generateContent: [429 ] ${badan}`), { customErrorData: { status: 429 } });
  const HARIAN =
    'Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 20, model: m ' +
    '[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}]';

  it('J32: 429 with a daily-quota body = no second try and no backoff on that model, next model at once', async () => {
    const a = penghantar('model-a', [ralat429(HARIAN), 'ok']);
    const b = penghantar('model-b', ['ok']);
    const tidur = vi.fn(async () => {});
    const h = await hantarDenganCubaSemula(calon, [], [a.p, b.p], { config: { ...C, cuba_semula: 1, had_masa_s: 5, ...KUOTA }, tidur });
    expect(h).toMatchObject({ status: 'berjaya', model: 'model-b', cubaan: 2 });
    expect(a.p.hantar).toHaveBeenCalledTimes(1);
    expect(b.p.hantar).toHaveBeenCalledTimes(1);
    expect(tidur).not.toHaveBeenCalled();
  });

  it('J32: daily quota spent on every model = one call per model, the last failure is returned', async () => {
    const a = penghantar('model-a', [ralat429(HARIAN)]);
    const b = penghantar('model-b', [ralat429(HARIAN)]);
    const h = await hantarDenganCubaSemula(calon, [], [a.p, b.p], { config: { ...C, cuba_semula: 2, had_masa_s: 5, ...KUOTA }, tidur: async () => {} });
    expect(h).toMatchObject({ status: 'gagal', http: 429, model: 'model-b', cubaan: 2 });
    expect(a.p.hantar).toHaveBeenCalledTimes(1);
    expect(b.p.hantar).toHaveBeenCalledTimes(1);
  });

  it('J32: 429 without a daily-quota body (per-minute limit) is still retried on the same model', async () => {
    const a = penghantar('model-a', [ralat429('Resource has been exhausted (e.g. check quota). [{"quotaId":"PerMinute"}]'), 'ok']);
    const tidur = vi.fn(async () => {});
    const h = await hantarDenganCubaSemula(calon, [], [a.p], { config: { ...C, cuba_semula: 1, had_masa_s: 5, ...KUOTA }, tidur, rawak: () => 0.5 });
    expect(h).toMatchObject({ status: 'berjaya', model: 'model-a', cubaan: 2 });
    expect(a.p.hantar).toHaveBeenCalledTimes(2);
    expect(tidur).toHaveBeenCalledTimes(1);
  });

  it('J32: a daily-quota pattern with a non-quota HTTP code does not skip the retry', async () => {
    const e = Object.assign(new Error(`[500 ] ${HARIAN}`), { customErrorData: { status: 500 } });
    const a = penghantar('model-a', [e, 'ok']);
    const h = await hantarDenganCubaSemula(calon, [], [a.p], { config: { ...C, cuba_semula: 1, had_masa_s: 5, ...KUOTA }, tidur: async () => {} });
    expect(h).toMatchObject({ status: 'berjaya', cubaan: 2 });
  });

  it('J31: bajet tunggu config semasa tidak melepasi janji bajet_tunggu_awan_maks_s', async () => {
    const { bajetTungguMs } = await import('../src/kit/cubaSemula');
    expect(bajetTungguMs(aiConfig, aiConfig.model_awan.length)).toBeLessThanOrEqual(aiConfig.bajet_tunggu_awan_maks_s * 1000);
  });

  it('isyarat dibatalkan (guru memilih rakaman): cubaan dalam penerbangan berhenti, tiada cubaan lagi', async () => {
    const a = penghantar('model-a', ['gantung']);
    const b = penghantar('model-b', ['gantung']);
    const batal = new AbortController();
    const janji = hantarDenganCubaSemula(calon, [], [a.p, b.p], { config: { ...J, had_masa_s: 5 }, isyarat: batal.signal });
    await new Promise((r) => setTimeout(r, 20));
    batal.abort('rakaman');
    const h = await janji;
    expect(h).toMatchObject({ status: 'gagal' });
    expect(a.p.hantar).toHaveBeenCalledTimes(1);
    expect(b.p.hantar).not.toHaveBeenCalled();
  });
});
