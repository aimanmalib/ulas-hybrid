// D137: Firebase Remote Config for the class kit (model names + add-only extra blocked phrases), fetched only at "Write kit".
// Covers: defaults, a valid override, invalid values ignored, timeout and failure fallback, the add-only merge into the kit and the
// validator, the fetch guard logging the Firebase config requests (tokens hidden), and when `tulisKit` asks Remote Config at all.
import type { FirebaseApp } from 'firebase/app';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appConfig, keluarConfig } from '../src/config';
import { db } from '../src/kelas/db';
import type { Kelas, Murid } from '../src/kelas/skema';
import { pasangPengawalFetch, payloadConfig, type JawapanAwan, type PenghantarAwan } from '../src/keluar/hantarAwan';
import { senaraiLog } from '../src/keluar/log';
import { aiConfig, kitConfig } from '../src/kit/config';
import { ambilConfigKit, configLalai, sahkanFrasa, sahkanModel, type ConfigKit, type ModulRc } from '../src/kit/remoteConfig';
import type { KitAwan } from '../src/kit/skema';
import { binaKit } from '../src/kit/templat';
import { SEBAB_RAKAMAN, tulisKit } from '../src/kit/tulisKit';
import { semakDraf } from '../src/pengesah';

type RemoteConfig = ReturnType<ModulRc['getRemoteConfig']>;
const rc = aiConfig.remote_config;
const P = rc.parameter;
const MODEL_RC = ['gemini-2.5-flash'];

/** Palsu `firebase/remote-config`: nilai setiap kunci + sumbernya, dan fetchAndActivate yang boleh gagal atau tidak pernah selesai. */
function palsu(nilai: Record<string, { teks: string; sumber: 'remote' | 'default' | 'static' }>, ambil: () => Promise<boolean> = async () => true) {
  const objek = { settings: { fetchTimeoutMillis: 0, minimumFetchIntervalMillis: 0 }, defaultConfig: {} } as unknown as RemoteConfig;
  const modul: ModulRc = {
    getRemoteConfig: vi.fn(() => objek),
    fetchAndActivate: vi.fn(ambil),
    getValue: vi.fn((_: RemoteConfig, k: string) => ({ asString: () => nilai[k]?.teks ?? '', getSource: () => nilai[k]?.sumber ?? 'static' })),
  };
  const muat = vi.fn(async () => ({ rc: modul, app: {} as FirebaseApp }));
  return { modul, muat, objek };
}

const jauh = (model: string, frasa = '[]') => ({ [P.model_awan]: { teks: model, sumber: 'remote' as const }, [P.frasa_dilarang]: { teks: frasa, sumber: 'remote' as const } });

describe('sahkanModel: senarai dibenarkan dari config', () => {
  it('tatasusunan JSON, satu nama (corak model_name dokumentasi) dan nama dipisah koma diterima', () => {
    expect(sahkanModel('["gemini-2.5-flash","gemini-3.5-flash-lite"]')).toEqual(['gemini-2.5-flash', 'gemini-3.5-flash-lite']);
    expect(sahkanModel(' gemini-3.8-flash ')).toEqual(['gemini-3.8-flash']);
    expect(sahkanModel('gemini-2.5-flash, gemini-2.5-flash')).toEqual(['gemini-2.5-flash']);
    for (const m of aiConfig.model_awan) expect(sahkanModel(m), m).toEqual([m]);
  });

  it('satu nama tidak sah, kosong, lebih daripada model_maks, bukan rentetan atau JSON rosak = null (seluruh senarai ditolak)', () => {
    expect(sahkanModel('["gemini-2.5-flash","gpt-4o"]')).toBeNull();
    expect(sahkanModel('gemini-2.5-flash; DROP')).toBeNull();
    expect(sahkanModel('models/gemini-2.5-flash')).toBeNull();
    expect(sahkanModel('')).toBeNull();
    expect(sahkanModel('[]')).toBeNull();
    expect(sahkanModel('[1]')).toBeNull();
    expect(sahkanModel('["gemini-2.5-flash"')).toBeNull();
    const terlalu = Array.from({ length: rc.model_maks + 1 }, (_, i) => `gemini-${i + 1}.0-flash`);
    expect(sahkanModel(JSON.stringify(terlalu))).toBeNull();
  });
});

describe('sahkanFrasa: tambah sahaja, dipangkas, tanpa pendua, berhad', () => {
  it('huruf kecil + ruang dirapatkan; pendua dan frasa config sedia ada dibuang; bukan rentetan diabaikan', () => {
    const sedia = kitConfig.frasa_dilarang[0]!;
    const f = sahkanFrasa(JSON.stringify(['  Science  Fair ', 'science fair', sedia.toUpperCase(), 7, 'Head Prefect']));
    expect(f).toEqual(['science fair', 'head prefect']);
  });

  it('terlalu pendek (menyekat hampir semua frasa) atau terlalu panjang dibuang; bilangan dihadkan frasa_maks', () => {
    expect(sahkanFrasa(JSON.stringify(['a', 'x'.repeat(rc.frasa_maks_aksara + 1), 'x'.repeat(rc.frasa_min_aksara)]))).toEqual(['x'.repeat(rc.frasa_min_aksara)]);
    const banyak = Array.from({ length: rc.frasa_maks + 5 }, (_, i) => `frasa ujian ${i}`);
    expect(sahkanFrasa(JSON.stringify(banyak))).toHaveLength(rc.frasa_maks);
  });

  it('bukan tatasusunan JSON = tiada frasa (bukan ralat)', () => {
    expect(sahkanFrasa('science fair')).toEqual([]);
    expect(sahkanFrasa('{"a":1}')).toEqual([]);
    expect(sahkanFrasa('')).toEqual([]);
  });
});

describe('ambilConfigKit', () => {
  it('dimatikan atau luar talian: lalai config tanpa memuat Firebase', async () => {
    const p = palsu(jauh('gemini-2.5-flash'));
    expect(await ambilConfigKit({ config: { ...rc, aktif: false }, muat: p.muat })).toEqual(configLalai('dimatikan'));
    expect(await ambilConfigKit({ muat: p.muat, dalamTalian: () => false })).toEqual(configLalai('luar_talian'));
    expect(p.muat).not.toHaveBeenCalled();
    expect(configLalai().model_awan).toEqual(aiConfig.model_awan);
  });

  it('nilai sah: model dari Remote Config + frasa tambahan; tetapan dan nilai lalai SDK dari config/ai.json', async () => {
    const p = palsu(jauh('["gemini-2.5-flash"]', '["Science Fair"]'));
    const h = await ambilConfigKit({ muat: p.muat, dalamTalian: () => true });
    expect(h).toEqual({ model_awan: MODEL_RC, model_dari: 'remote_config', frasa_tambahan: ['science fair'] });
    expect(p.modul.fetchAndActivate).toHaveBeenCalledTimes(1);
    expect(p.objek.settings).toEqual({ fetchTimeoutMillis: rc.had_masa_ms, minimumFetchIntervalMillis: rc.selang_minimum_ms });
    expect(p.objek.defaultConfig).toEqual({ [P.model_awan]: JSON.stringify(aiConfig.model_awan), [P.frasa_dilarang]: '[]' });
  });

  it('parameter tiada dalam templat (sumber default/static) = lalai; model tidak sah = lalai tetapi frasa sah tetap dipakai', async () => {
    const tiada = palsu({ [P.model_awan]: { teks: JSON.stringify(aiConfig.model_awan), sumber: 'default' } });
    expect(await ambilConfigKit({ muat: tiada.muat, dalamTalian: () => true })).toEqual(configLalai('tiada_nilai'));
    const salah = palsu(jauh('gpt-4o', '["head prefect"]'));
    expect(await ambilConfigKit({ muat: salah.muat, dalamTalian: () => true })).toEqual({ ...configLalai('tidak_sah'), frasa_tambahan: ['head prefect'] });
  });

  it('fetch gagal = lalai (tidak melempar)', async () => {
    const p = palsu(jauh('gemini-2.5-flash'), async () => {
      throw new Error('remoteconfig/fetch-status');
    });
    expect(await ambilConfigKit({ muat: p.muat, dalamTalian: () => true })).toEqual(configLalai('gagal'));
    const rosak = vi.fn(async () => {
      throw new Error('chunk gagal dimuat');
    });
    expect(await ambilConfigKit({ muat: rosak, dalamTalian: () => true })).toEqual(configLalai('gagal'));
  });

  it('tamat masa: fetch (atau memuat modul) yang tidak pernah selesai = lalai dalam had_masa_ms', async () => {
    const had = 40;
    const tergantung = palsu(jauh('gemini-2.5-flash'), () => new Promise<boolean>(() => {}));
    let mula = performance.now();
    expect(await ambilConfigKit({ config: { ...rc, had_masa_ms: had }, muat: tergantung.muat, dalamTalian: () => true })).toEqual(configLalai('tamat_masa'));
    expect(performance.now() - mula).toBeLessThan(had + 1000);
    mula = performance.now();
    const muatTergantung = () => new Promise<never>(() => {});
    expect(await ambilConfigKit({ config: { ...rc, had_masa_ms: had }, muat: muatTergantung, dalamTalian: () => true })).toEqual(configLalai('tamat_masa'));
    expect(performance.now() - mula).toBeLessThan(had + 1000);
  });
});

const komponen = [
  { kod: 'BACA', nama: 'Membaca', min: 0, maks: 100 },
  { kod: 'TULIS', nama: 'Menulis', min: 0, maks: 100 },
];
const BAND = kitConfig.band[0]!.kod;
const kelasUjian = (u: Partial<Kelas> = {}): Kelas => ({
  id: 'k1', nama: '5 Ujian', subjek: 'Bahasa Melayu', tahap: 'Tahun 5', penggal: 'Penggal 1', topik: 'Puisi', nada: 'mesra',
  bahasa: 'both', panjang: 'sederhana', komponen, kitId: null, dicipta: 1, dikemaskini: 1, ...u,
});
const murid = (nama: string, i: number): Murid => ({
  id: `m${i}`, kelasId: 'k1', nama, markah: { BACA: 40 + i * 10, TULIS: 70 }, kehadiran: { peratus: 95 }, nota: '',
});
const kitAwan = (en: string): KitAwan => ({
  frasa: [
    {
      band: BAND,
      pembuka: { ms: ['{nama} awan ms'], en: [en] },
      kekuatan: [],
      langkah: [],
      kehadiran: { baik: { ms: 'b', en: 'b' }, sederhana: { ms: 's', en: 's' }, rendah: { ms: 'r', en: 'r' } },
    },
  ],
  larangan: [],
});

describe('gabungan tambah sahaja: kit dan pengesah', () => {
  it('frasa awan yang sepadan frasa tambahan diganti templat dan dikira; frasa config masih disekat; asal dicatat dalam kit', () => {
    const sedia = kitConfig.frasa_dilarang[0]!;
    const tanpa = binaKit(kelasUjian(), { sumber: 'IN_CLOUD', model: 'm' }, kitAwan('{nama} won the science fair.'));
    expect(tanpa.frasa[BAND]!.pembuka.en).toEqual(['{nama} won the science fair.']);
    expect(tanpa.frasaTambahan).toBeUndefined();
    const asal = { sumber: 'IN_CLOUD' as const, model: 'm', modelDari: 'remote_config' as const, frasaTambahan: ['science fair'] };
    const dengan = binaKit(kelasUjian(), asal, kitAwan('{nama} won the science fair.'));
    expect(dengan.frasa[BAND]!.pembuka.en.join(' ')).not.toContain('science fair');
    expect(dengan.diganti).toBe(1);
    expect(dengan).toMatchObject({ modelDari: 'remote_config', frasaTambahan: ['science fair'] });
    const config = binaKit(kelasUjian(), asal, kitAwan(`{nama} ${sedia}.`));
    expect(config.frasa[BAND]!.pembuka.en.join(' ')).not.toContain(sedia);
  });

  it('pengesah menolak draf Nano yang memakai frasa tambahan kit itu sahaja', () => {
    const k = (frasaTambahan?: string[]) => ({
      kelas: kelasUjian(),
      kit: { band: kitConfig.band, larangan: [], ...(frasaTambahan ? { frasaTambahan } : {}) },
      murid: murid('Adam bin Rahman', 1),
      namaLain: [],
      purata: 60,
    });
    const draf = '[NAME] reads with care and enjoyed the science fair this term.';
    expect(semakDraf(draf, BAND, k())).not.toContain('frasa_dilarang');
    expect(semakDraf(draf, BAND, k(['science fair']))).toContain('frasa_dilarang');
  });
});

describe('pengawal fetch: permintaan config Firebase direkod, tidak disekat', () => {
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

  it('Installations + Remote Config dihantar terus; setiap satu dalam log (status config, saiz, badan dengan token disembunyikan)', async () => {
    const [hosIns, hosRc] = keluarConfig.config_firebase.hos;
    const badanIns = JSON.stringify({ fid: 'fid-ujian', authVersion: 'FIS_v2', appId: '1:0:web:0', sdkVersion: 'w:0.6.24' });
    const badanRc = JSON.stringify({ sdk_version: '0.9.3', app_instance_id: 'fid-ujian', app_instance_id_token: 'rahsia.jwt', app_id: '1:0:web:0', language_code: 'ms-MY' });
    await sasaran.fetch(`https://${hosIns}/v1/projects/p/installations`, { method: 'POST', body: badanIns });
    await sasaran.fetch(`https://${hosRc}/v1/projects/p/namespaces/firebase:fetch?key=k`, { method: 'POST', body: badanRc });
    expect(asal).toHaveBeenCalledTimes(2);
    const log = (await senaraiLog()).sort((a, b) => a.masa - b.masa || a.url.localeCompare(b.url));
    expect(log.map((l) => [l.url, l.status, l.medan_murid, l.model])).toEqual(
      expect.arrayContaining([
        [hosIns, 'config', 0, keluarConfig.model_tiada],
        [hosRc, 'config', 0, keluarConfig.model_tiada],
      ]),
    );
    const rcLog = log.find((l) => l.url === hosRc)!;
    expect(rcLog.saiz).toBe(new TextEncoder().encode(badanRc).length);
    expect(rcLog.payload).not.toContain('rahsia.jwt');
    expect(JSON.parse(rcLog.payload)).toMatchObject({ app_instance_id: 'fid-ujian', app_instance_id_token: keluarConfig.config_firebase.ganti_sorok, language_code: 'ms-MY' });
    expect(JSON.parse(log.find((l) => l.url === hosIns)!.payload)).toEqual(JSON.parse(badanIns));
  });

  it('hos lain tidak direkod; payloadConfig: bukan JSON = kosong', async () => {
    await sasaran.fetch('https://content-firebaseappcheck.googleapis.com/v1/x', { method: 'POST', body: '{}' });
    expect(await senaraiLog()).toEqual([]);
    expect(payloadConfig(null)).toBe('');
    expect(payloadConfig('bukan json')).toBe('');
    expect(JSON.parse(payloadConfig('{"a":{"refreshToken":"r"},"b":1}'))).toEqual({ a: { refreshToken: keluarConfig.config_firebase.ganti_sorok }, b: 1 });
  });
});

describe('tulisKit: Remote Config hanya sejurus sebelum panggilan model', () => {
  let jam = 1_000_000;
  const MURID = ['Adam bin Rahman', 'Mei Ling Tan'];
  const jawapan = (en = '{nama} cloud en'): JawapanAwan => ({ teks: JSON.stringify(kitAwan(en)), sumber: 'IN_CLOUD' });
  const penghantar = (model: string): PenghantarAwan & { hantar: ReturnType<typeof vi.fn> } => ({ model, hantar: vi.fn(async () => jawapan()) });

  beforeEach(async () => {
    jam = 1_000_000;
    localStorage.clear();
    await Promise.all(db.tables.map((t) => t.clear()));
    await db.kelas.add(kelasUjian());
    await db.murid.bulkAdd(MURID.map(murid));
  });

  function pilihan(cfg: ConfigKit, paksa = false) {
    const binaan: (readonly string[] | undefined)[] = [];
    const dibuat = new Map<string, ReturnType<typeof penghantar>>();
    const kilang = async (model?: readonly string[]) => {
      binaan.push(model);
      return (model ?? aiConfig.model_awan).map((m) => dibuat.get(m) ?? dibuat.set(m, penghantar(m)).get(m)!);
    };
    const configKit = vi.fn(async () => cfg);
    return { binaan, dibuat, configKit, p: { paksa, penghantar: kilang, configKit, jam: () => jam, dalamTalian: () => true } };
  }

  it('model dari Remote Config: penghantar dibina semula dengan senarai itu; kit mencatat model dan asalnya', async () => {
    const t = pilihan({ model_awan: MODEL_RC, model_dari: 'remote_config', frasa_tambahan: ['cloud en'] });
    const h = await tulisKit('k1', t.p);
    expect(t.configKit).toHaveBeenCalledTimes(1);
    expect(t.binaan).toEqual([undefined, MODEL_RC]);
    expect(t.dibuat.get(MODEL_RC[0]!)!.hantar).toHaveBeenCalledTimes(1);
    expect(t.dibuat.get(aiConfig.model_awan[0]!)!.hantar).not.toHaveBeenCalled();
    expect(h).toMatchObject({ status: 'siap', kit: { sumber: 'IN_CLOUD', model: MODEL_RC[0], modelDari: 'remote_config', frasaTambahan: ['cloud en'], diganti: 1 } });
  });

  it('Remote Config gagal: model lalai config, kit mencatat "lalai"', async () => {
    const t = pilihan(configLalai('gagal'));
    const h = await tulisKit('k1', t.p);
    expect(t.binaan).toEqual([undefined]);
    expect(h).toMatchObject({ status: 'siap', kit: { model: aiConfig.model_awan[0], modelDari: 'lalai' } });
    expect(h.status === 'siap' && h.kit.frasaTambahan).toBeUndefined();
  });

  it('larian rakaman dipilih semasa Remote Config ditanya: dibatal sebelum sebarang permintaan model, had kadar dipulihkan', async () => {
    const batal = new AbortController();
    const t = pilihan(configLalai());
    t.configKit.mockImplementation(async () => {
      batal.abort(SEBAB_RAKAMAN);
      return configLalai();
    });
    expect(await tulisKit('k1', { ...t.p, isyarat: batal.signal })).toEqual({ status: 'dibatal' });
    for (const p of t.dibuat.values()) expect(p.hantar).not.toHaveBeenCalled();
    expect(localStorage.getItem(appConfig.kunci_storan.kit_terakhir)).toBeNull();
  });

  it('tiada panggilan Remote Config: kit cache, awan belum dipasang, had kadar, payload disekat, luar talian', async () => {
    const t = pilihan(configLalai());
    await tulisKit('k1', t.p);
    expect(t.configKit).toHaveBeenCalledTimes(1);
    expect((await tulisKit('k1', t.p)).status).toBe('siap'); // cache
    jam += 5_000;
    expect((await tulisKit('k1', { ...t.p, paksa: true })).status).toBe('had_kadar');
    expect(t.configKit).toHaveBeenCalledTimes(1);
    jam += appConfig.had_kadar_kit_saat * 1000;
    expect((await tulisKit('k1', { ...t.p, paksa: true, penghantar: async () => null })).status).toBe('siap'); // templat
    await db.kelas.update('k1', { topik: 'Puisi Mei Ling Tan' });
    expect((await tulisKit('k1', { ...t.p, paksa: true })).status).toBe('disekat');
    await db.kelas.update('k1', { topik: 'Puisi' });
    const luar = await tulisKit('k1', { ...t.p, paksa: true, dalamTalian: () => false });
    expect(luar.status).toBe('siap');
    expect(t.configKit).toHaveBeenCalledTimes(1);
  });
});
