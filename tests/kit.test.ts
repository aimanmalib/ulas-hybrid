// Kit kelas (P3a, PRD §4.4): config, SkemaKit, kit templat + gabungan awan, prompt, dan tulisKit dengan awan dipalsukan.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appConfig } from '../src/config';
import { db } from '../src/kelas/db';
import type { Kelas, Murid } from '../src/kelas/skema';
import type { JawapanAwan, PenghantarAwan } from '../src/keluar/hantarAwan';
import { senaraiLog } from '../src/keluar/log';
import { aiConfig, awanDipasang, firebaseWeb, kitConfig, kitLalai } from '../src/kit/config';
import { binaPrompt } from '../src/kit/prompt';
import { huraiKit, skemaJson, type KitAwan } from '../src/kit/skema';
import { binaKit } from '../src/kit/templat';
import { tulisKit } from '../src/kit/tulisKit';

const komponen = [
  { kod: 'BACA', nama: 'Membaca', min: 0, maks: 100 },
  { kod: 'TULIS', nama: 'Menulis', min: 0, maks: 100 },
];
const BAND = kitConfig.band.map((b) => b.kod);

function kelasUjian(u: Partial<Kelas> = {}): Kelas {
  return {
    id: 'k1', nama: '5 Ujian', subjek: 'Bahasa Melayu', tahap: 'Tahun 5', penggal: 'Penggal 1', topik: 'Puisi', nada: 'mesra',
    bahasa: 'both', panjang: 'sederhana', komponen, kitId: null, dicipta: 1, dikemaskini: 1, ...u,
  };
}

const murid = (nama: string, i: number): Murid => ({
  id: `m${i}`, kelasId: 'k1', nama, markah: { BACA: 40 + i * 10, TULIS: 70 }, kehadiran: { peratus: 95 }, nota: '',
});

function kitAwan(u: Partial<KitAwan['frasa'][number]> = {}): KitAwan {
  return {
    frasa: [
      {
        band: BAND[0]!,
        pembuka: { ms: ['{nama} awan ms'], en: ['{nama} cloud en'] },
        kekuatan: [{ komponen: 'BACA', ms: ['Membaca dengan teliti'], en: ['Reads aloud with care'] }],
        langkah: [{ komponen: 'TULIS', ms: ['Latih menulis'], en: ['Practise writing'] }],
        kehadiran: { baik: { ms: 'b', en: 'b' }, sederhana: { ms: 's', en: 's' }, rendah: { ms: 'r', en: 'r' } },
        ...u,
      },
    ],
    larangan: ['label negatif', 'malas'],
  };
}

describe('config kit', () => {
  it('setiap band mempunyai pembuka templat; band_rendah hanya band yang wujud; variasi dalam had', () => {
    for (const b of kitConfig.band) expect(kitLalai.pembuka[b.kod], b.kod).toBeDefined();
    for (const b of kitLalai.band_rendah) expect(BAND).toContain(b);
    expect(aiConfig.model_awan).not.toBe('');
  });

  it('awanDipasang: kosong = tidak; App Check wajib memerlukan site key', () => {
    const asas = { ...firebaseWeb, apiKey: 'k', projectId: 'p', appId: 'a' };
    expect(awanDipasang({ ...asas, apiKey: '' })).toBe(false);
    expect(awanDipasang({ ...asas, app_check: { pembekal: 'recaptcha-enterprise', site_key: '', wajib: true } })).toBe(false);
    expect(awanDipasang({ ...asas, app_check: { pembekal: 'recaptcha-enterprise', site_key: 's', wajib: true } })).toBe(true);
    expect(awanDipasang({ ...asas, app_check: { pembekal: 'recaptcha-v3', site_key: '', wajib: false } })).toBe(true);
  });
});

describe('SkemaKit', () => {
  it('menghurai JSON sah, termasuk dalam pagar kod', () => {
    const json = JSON.stringify(kitAwan());
    expect(huraiKit(json)).toEqual(kitAwan());
    expect(huraiKit('```json\n' + json + '\n```')).toEqual(kitAwan());
  });

  it('menolak bukan JSON, medan tambahan dan frasa kosong', () => {
    expect(huraiKit('bukan json')).toBeNull();
    expect(huraiKit(JSON.stringify({ ...kitAwan(), murid: ['Adam'] }))).toBeNull();
    expect(huraiKit(JSON.stringify(kitAwan({ pembuka: { ms: [''], en: ['x'] } })))).toBeNull();
    expect(huraiKit(JSON.stringify({ frasa: [], larangan: [] }))).toBeNull();
  });

  it('JSON Schema untuk model: tiada $schema, objek tertutup', () => {
    const s = skemaJson();
    expect(s.$schema).toBeUndefined();
    expect(s).toMatchObject({ type: 'object', additionalProperties: false, required: ['frasa', 'pemerhatian', 'larangan'] });
  });
});

describe('binaKit', () => {
  it('TEMPLAT: setiap band x komponen lengkap dalam BM dan EN, {komponen} diganti nama', () => {
    const kit = binaKit(kelasUjian(), { sumber: 'TEMPLAT', model: 'templat' });
    expect(Object.keys(kit.frasa)).toEqual(BAND);
    expect(kit.band.map((b) => b.kod)).toEqual(BAND);
    for (const b of BAND) {
      const f = kit.frasa[b]!;
      expect(Object.keys(f.kekuatan)).toEqual(['BACA', 'TULIS']);
      for (const sel of [f.pembuka, f.kekuatan.BACA!, f.langkah.TULIS!]) {
        expect(sel.ms.length).toBeGreaterThan(0);
        expect(sel.en.length).toBeGreaterThan(0);
      }
      const semua = JSON.stringify(f);
      expect(semua).not.toContain(kitConfig.pemegang_komponen);
      expect(semua).toContain('Membaca');
    }
    expect(kit.larangan).toEqual(kitLalai.larangan);
  });

  it('awan menindih sel yang ditulisnya; sel dan band lain diisi templat; band asing diabaikan; larangan digabung', () => {
    const awan = kitAwan();
    awan.frasa.push({ ...awan.frasa[0]!, band: 'TP99' });
    const kit = binaKit(kelasUjian(), { sumber: 'IN_CLOUD', model: 'm' }, awan);
    const b0 = kit.frasa[BAND[0]!]!;
    expect(b0.pembuka.ms).toEqual(['{nama} awan ms']);
    expect(b0.kekuatan.BACA!.en).toEqual(['Reads aloud with care']);
    expect(b0.kekuatan.TULIS!.ms[0]).toContain('Menulis');
    expect(b0.kehadiran.baik).toEqual({ ms: 'b', en: 'b' });
    expect(kit.frasa[BAND[1]!]!.pembuka).toEqual(kitLalai.pembuka[BAND[1]!]);
    expect(kit.frasa.TP99).toBeUndefined();
    expect(kit.larangan).toContain('label negatif');
    expect(kit.larangan.filter((x) => x === 'malas')).toHaveLength(1);
    expect(kit.sumber).toBe('IN_CLOUD');
  });

  it('sel awan dikenal melalui kod ATAU nama komponen (huruf besar/kecil, ruang); kod didahulukan (D47, bukti hidup P3b)', () => {
    // Model sebenar (gemini-3.5-flash-lite, 16 Nov) menulis "komponen": "Membaca", bukan kod "BACA"; dahulu sel itu dibuang ke templat.
    const kit = binaKit(
      kelasUjian(),
      { sumber: 'IN_CLOUD', model: 'm' },
      kitAwan({
        kekuatan: [{ komponen: ' membaca ', ms: ['Ikut nama'], en: ['By name'] }],
        langkah: [
          { komponen: 'Menulis', ms: ['Nama dahulu'], en: ['Name first'] },
          { komponen: 'TULIS', ms: ['Kod menang'], en: ['Code wins'] },
        ],
      }),
    );
    const b0 = kit.frasa[BAND[0]!]!;
    expect(b0.kekuatan.BACA!.ms).toEqual(['Ikut nama']);
    expect(b0.langkah.TULIS!.en).toEqual(['Code wins']);
  });

  it('sel awan dengan satu bahasa sahaja = templat; variasi dipotong pada had config', () => {
    const banyak = Array.from({ length: aiConfig.variasi.maks + 3 }, (_, i) => `v${i}`);
    const kit = binaKit(kelasUjian(), { sumber: 'IN_CLOUD', model: 'm' }, kitAwan({ pembuka: { ms: banyak, en: banyak }, kekuatan: [{ komponen: 'BACA', ms: ['x'], en: [] }] }));
    expect(kit.frasa[BAND[0]!]!.pembuka.ms).toHaveLength(aiConfig.variasi.maks);
    expect(kit.frasa[BAND[0]!]!.kekuatan.BACA!.ms[0]).toContain('Membaca');
  });
});

describe('binaPrompt', () => {
  it('memasukkan JSON kelas, setiap band dan had variasi; tiada pemegang tertinggal', () => {
    const p = binaPrompt('{"subjek":"BM"}');
    expect(p).toContain('{"subjek":"BM"}');
    for (const b of BAND) expect(p).toContain(b);
    expect(p).toContain(String(aiConfig.variasi.maks));
    expect(p).toContain(kitConfig.pemegang_nama);
    expect(p).not.toMatch(/\{\{\w+\}\}/);
  });
});

describe('tulisKit', () => {
  let jam = 1_000_000;
  const MURID = ['Adam bin Rahman', 'Mei Ling Tan'];

  function penghantar(jawapan: JawapanAwan | Error = { teks: JSON.stringify(kitAwan()), sumber: 'IN_CLOUD' }) {
    const hantar = vi.fn<(json: string) => Promise<JawapanAwan>>(async () => {
      if (jawapan instanceof Error) throw jawapan;
      return jawapan;
    });
    return { model: 'model-ujian', hantar } satisfies PenghantarAwan;
  }
  const pilihan = (p: PenghantarAwan | null, paksa = false) => ({ paksa, penghantar: async () => p, jam: () => jam });

  beforeEach(async () => {
    jam = 1_000_000;
    localStorage.clear();
    await Promise.all(db.tables.map((t) => t.clear()));
    await db.kelas.add(kelasUjian());
    await db.murid.bulkAdd(MURID.map(murid));
  });

  it('awan berjaya: SATU permintaan tanpa nama murid, kit IN_CLOUD disimpan dan dipaut ke kelas', async () => {
    const p = penghantar();
    const h = await tulisKit('k1', pilihan(p));
    expect(h.status).toBe('siap');
    expect(p.hantar).toHaveBeenCalledTimes(1);
    const json = p.hantar.mock.calls[0]![0];
    for (const n of MURID) expect(json.toLowerCase()).not.toContain(n.split(' ')[0]!.toLowerCase());
    expect(JSON.parse(json).bilangan_murid).toBe(2);
    const kelas = await db.kelas.get('k1');
    const kit = await db.kit.get(kelas!.kitId!);
    expect(kit).toMatchObject({ sumber: 'IN_CLOUD', model: 'model-ujian', kelasId: 'k1' });
    expect((await senaraiLog())[0]?.status).toBe('berjaya');
  });

  it('kit cache dipulangkan tanpa permintaan; tulis semula dalam had kadar ditolak, selepasnya dibenarkan dan menggantikan kit lama', async () => {
    const p = penghantar();
    await tulisKit('k1', pilihan(p));
    const cache = await tulisKit('k1', pilihan(p));
    expect(cache.status).toBe('siap');
    expect(p.hantar).toHaveBeenCalledTimes(1);
    jam += 5_000;
    expect(await tulisKit('k1', pilihan(p, true))).toEqual({ status: 'had_kadar', baki_s: appConfig.had_kadar_kit_saat - 5 });
    jam += appConfig.had_kadar_kit_saat * 1000;
    expect((await tulisKit('k1', pilihan(p, true))).status).toBe('siap');
    expect(p.hantar).toHaveBeenCalledTimes(2);
    expect(await db.kit.where('kelasId').equals('k1').count()).toBe(1);
  });

  it('sandaran peranti SDK: lencana ON_DEVICE', async () => {
    const h = await tulisKit('k1', pilihan(penghantar({ teks: JSON.stringify(kitAwan()), sumber: 'ON_DEVICE' })));
    expect(h.status === 'siap' && h.kit.sumber).toBe('ON_DEVICE');
  });

  it.each([
    ['awan belum dipasang', null, 'tiada_awan'],
    ['awan dan peranti gagal', penghantar(new Error('kuota')), 'awan_gagal'],
    ['jawapan bukan SkemaKit', penghantar({ teks: '{"x":1}', sumber: 'IN_CLOUD' }), 'jawapan_tidak_sah'],
  ] as const)('%s: kit TEMPLAT dengan sebab', async (_, p, sebab) => {
    const h = await tulisKit('k1', pilihan(p));
    expect(h).toMatchObject({ status: 'siap', sebab, kit: { sumber: 'TEMPLAT' } });
    expect((await db.kelas.get('k1'))!.kitId).toBe(h.status === 'siap' ? h.kit.id : null);
  });

  it('nama murid dalam topik: DISEKAT, tiada permintaan, tiada kit, had kadar tidak dikira', async () => {
    await db.kelas.update('k1', { topik: 'Puisi Mei Ling Tan' });
    const p = penghantar();
    const h = await tulisKit('k1', pilihan(p));
    expect(h.status).toBe('disekat');
    expect(p.hantar).not.toHaveBeenCalled();
    expect(await db.kit.count()).toBe(0);
    expect(localStorage.getItem(appConfig.kunci_storan.kit_terakhir)).toBeNull();
    await db.kelas.update('k1', { topik: 'Puisi' });
    expect((await tulisKit('k1', pilihan(p))).status).toBe('siap');
  });

  it('kelas tiada', async () => {
    expect(await tulisKit('tiada', pilihan(penghantar()))).toEqual({ status: 'tiada_kelas' });
  });
});
