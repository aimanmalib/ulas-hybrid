// Sandaran peranti kit (J7, D56; PRAHANTAR U7): awan gagal → kit padat EN berperingkat di peranti, kemajuan, batal, had masa, BM templat.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { namaKomponen } from '../src/kit/templat';
import { db } from '../src/kelas/db';
import type { Kelas, Murid } from '../src/kelas/skema';
import type { JawapanAwan, PenghantarAwan } from '../src/keluar/hantarAwan';
import { kitConfig, kitLalai } from '../src/kit/config';
import type { PenulisKitPeranti } from '../src/kit/peranti';
import { bandDalamKelas, binaPromptPeringkat, skemaJsonPeringkat, type KemajuanPeranti } from '../src/kit/sandaranPeranti';
import { tulisKit } from '../src/kit/tulisKit';

// Fixture beku (bukan config pemilik). Had panjang secara lalai supaya hos sibuk tidak mencetuskan had masa dalam ujian batal;
// ujian had masa sahaja memakai had pendek (`PENDEK`), tingkah laku sama dengan had 90 s config.
const C = { model: 'nano-ujian', had_masa_s: 30, variasi: 2 };
const PENDEK = { ...C, had_masa_s: 0.08 };
const komponen = [
  { kod: 'BACA', nama: 'Membaca', min: 0, maks: 100 },
  { kod: 'TULIS', nama: 'Menulis', min: 0, maks: 100 },
];
const kelas: Kelas = {
  id: 'k1', nama: '5 Ujian', subjek: 'English', tahap: 'Year 5', penggal: 'Term 1', topik: 'Poems', nada: 'mesra',
  bahasa: 'both', panjang: 'sederhana', komponen, kitId: null, dicipta: 1, dikemaskini: 1,
};
// Purata 10 → band pertama config; purata 95 → band terakhir; dua murid berkongsi band terakhir; band tengah tiada murid.
const MURID: Murid[] = [
  { id: 'm1', kelasId: 'k1', nama: 'Adam Rahman', markah: { BACA: 10, TULIS: 10 }, kehadiran: { peratus: 95 }, nota: '' },
  { id: 'm2', kelasId: 'k1', nama: 'Mei Ling Tan', markah: { BACA: 95, TULIS: 95 }, kehadiran: { peratus: 95 }, nota: '' },
  { id: 'm3', kelasId: 'k1', nama: 'Siti Aminah', markah: { BACA: 96, TULIS: 94 }, kehadiran: { peratus: 95 }, nota: '' },
];
const PERTAMA = kitConfig.band[0]!.kod;
const AKHIR = kitConfig.band.at(-1)!.kod;

const awanGagal = (): PenghantarAwan => ({
  model: 'awan-ujian',
  hantar: vi.fn(async (): Promise<JawapanAwan> => {
    // 400 = kegagalan kekal: tiada cuba semula, tiada tidur.
    throw Object.assign(new Error('[400 ] ralat ujian'), { customErrorData: { status: 400 } });
  }),
});

const jawapanBand = (band: string) =>
  JSON.stringify({
    pembuka: [`{nama} nano ${band} a`, `{nama} nano ${band} b`],
    kekuatan: komponen.map((k) => ({ komponen: k.kod, en: [`${k.nama} nano strength ${band}`] })),
    langkah: komponen.map((k) => ({ komponen: k.kod, en: [`${k.nama} nano step ${band}`] })),
  });

type Langkah = 'ok' | 'gantung' | 'rosak' | Error;
function nano(langkah: Langkah[]) {
  const prompt: string[] = [];
  const isyarat: AbortSignal[] = [];
  let i = 0;
  const tulis = vi.fn(async (p: string, _s: Record<string, unknown>, sig: AbortSignal) => {
    prompt.push(p);
    isyarat.push(sig);
    const l = langkah[Math.min(i++, langkah.length - 1)]!;
    if (l === 'gantung') return new Promise<string>(() => {}); // Nano yang tidak menghormati isyarat pun tidak menahan guru.
    if (l === 'rosak') return 'bukan json';
    if (l instanceof Error) throw l;
    const band = /Band: (\w+)/.exec(p)![1]!;
    return jawapanBand(band);
  });
  return { penulis: { model: C.model, tulis } satisfies PenulisKitPeranti, prompt, isyarat };
}

beforeEach(async () => {
  localStorage.clear();
  await Promise.all(db.tables.map((t) => t.clear()));
  await db.kelas.add(kelas);
  await db.murid.bulkAdd(MURID);
});

const tulis = (penulis: PenulisKitPeranti | null, u: { isyarat?: AbortSignal; kemajuan?: (k: KemajuanPeranti) => void; config?: typeof C } = {}) =>
  tulisKit('k1', {
    paksa: true,
    penghantar: async () => awanGagal(),
    peranti: async () => penulis,
    configPeranti: u.config ?? C,
    isyarat: u.isyarat,
    kemajuanPeranti: u.kemajuan,
  });

describe('bandDalamKelas dan prompt peringkat', () => {
  it('hanya band yang ada murid, urutan config; murid markah tidak lengkap tidak dikira', () => {
    const tidakLengkap = { markah: { BACA: 50 } } as unknown as Murid;
    expect(bandDalamKelas(kelas, [...MURID, tidakLengkap]).map((b) => b.kod)).toEqual([PERTAMA, AKHIR]);
    expect(bandDalamKelas(kelas, [])).toEqual([]);
  });

  it('prompt satu band, EN sahaja, tiada pemegang tertinggal; skema tiada medan ms', () => {
    const p = binaPromptPeringkat('{"subjek":"English"}', kitConfig.band[0]!, kelas, 2);
    expect(p).toContain('{"subjek":"English"}');
    expect(p).toContain(`Band: ${PERTAMA}`);
    expect(p).toContain('BACA, TULIS');
    expect(p).not.toMatch(/\{\{\w+\}\}/);
    expect(JSON.stringify(skemaJsonPeringkat(2))).not.toContain('"ms"');
    expect(skemaJsonPeringkat(2)).toMatchObject({ additionalProperties: false, required: ['pembuka', 'kekuatan', 'langkah'] });
  });
});

describe('tulisKit dengan sandaran peranti (J7)', () => {
  it('awan gagal + Nano sedia: satu peringkat setiap band dalam kelas; EN dari Nano, BM + kehadiran dari templat; lencana ON_DEVICE', async () => {
    const n = nano(['ok']);
    const kemajuan: KemajuanPeranti[] = [];
    const h = await tulis(n.penulis, { kemajuan: (k) => kemajuan.push(k) });
    expect(h.status).toBe('siap');
    if (h.status !== 'siap') return;
    expect(h.sandaran).toEqual({ siap: 2, jumlah: 2, henti: undefined, sebab_awan: 'awan_gagal' });
    expect(h.kit.sumber).toBe('ON_DEVICE');
    expect(h.kit.model).toBe(C.model);
    expect(kemajuan).toEqual([
      { peringkat: 1, jumlah: 2, band: PERTAMA, had_s: C.had_masa_s },
      { peringkat: 2, jumlah: 2, band: AKHIR, had_s: C.had_masa_s },
    ]);
    // Bukan kit penuh dwibahasa: setiap prompt satu band, tiada nama murid.
    expect(n.prompt).toHaveLength(2);
    for (const p of n.prompt) for (const m of MURID) expect(p).not.toContain(m.nama.split(' ')[0]);
    const akhir = h.kit.frasa[AKHIR]!;
    expect(akhir.pembuka.en).toEqual([`{nama} nano ${AKHIR} a`, `{nama} nano ${AKHIR} b`]);
    expect(akhir.pembuka.ms).toEqual(kitLalai.pembuka[AKHIR]!.ms);
    // D148: the English phrase names the component in English (config/kit.json nama_komponen: Membaca → Reading).
    expect(akhir.kekuatan.BACA!.en).toEqual([`${namaKomponen('Membaca', 'en')} nano strength ${AKHIR}`]);
    expect(akhir.kekuatan.BACA!.ms.join(' ')).toContain('Membaca');
    expect(akhir.kekuatan.BACA!.ms.join(' ')).not.toContain('nano');
    expect(akhir.kehadiran).toEqual(kitLalai.kehadiran);
    // Band tanpa murid = templat penuh.
    const tengah = kitConfig.band[2]!.kod;
    expect(h.kit.frasa[tengah]!.pembuka).toEqual(kitLalai.pembuka[tengah]);
    expect((await db.kelas.get('k1'))!.kitId).toBe(h.kit.id);
  });

  it('Nano lambat: had masa config menghentikan semua peringkat, isyarat Nano dibatalkan, kit templat dengan sebab peranti_tamat', async () => {
    const n = nano(['gantung']);
    const mula = Date.now();
    const h = await tulis(n.penulis, { config: PENDEK });
    expect(Date.now() - mula).toBeLessThan(5000);
    expect(h).toMatchObject({ status: 'siap', sebab: 'peranti_tamat' });
    if (h.status === 'siap') expect(h.kit.sumber).toBe('TEMPLAT');
    expect(n.isyarat[0]!.aborted).toBe(true);
    expect(n.penulis.tulis).toHaveBeenCalledTimes(1);
  });

  it('Berhenti selepas band pertama: band itu dikekalkan, selebihnya templat; sandaran separa dengan henti batal', async () => {
    const batal = new AbortController();
    const n = nano(['ok', 'gantung']);
    const h = await tulis(n.penulis, {
      isyarat: batal.signal,
      kemajuan: (k) => {
        if (k.peringkat === 2) setTimeout(() => batal.abort(), 5);
      },
    });
    expect(h).toMatchObject({ status: 'siap', sandaran: { siap: 1, jumlah: 2, henti: 'batal' } });
    if (h.status !== 'siap') return;
    expect(h.kit.sumber).toBe('ON_DEVICE');
    expect(h.kit.frasa[PERTAMA]!.pembuka.en[0]).toContain('nano');
    expect(h.kit.frasa[AKHIR]!.pembuka).toEqual(kitLalai.pembuka[AKHIR]);
    expect(n.isyarat[1]!.aborted).toBe(true);
  });

  it('Berhenti sebelum band pertama siap: kit templat dengan sebab peranti_batal', async () => {
    const batal = new AbortController();
    const n = nano(['gantung']);
    const h = await tulis(n.penulis, { isyarat: batal.signal, kemajuan: () => setTimeout(() => batal.abort(), 5) });
    expect(h).toMatchObject({ status: 'siap', sebab: 'peranti_batal' });
  });

  it('jawapan satu band rosak: band itu templat, peringkat seterusnya diteruskan', async () => {
    const n = nano(['rosak', 'ok']);
    const h = await tulis(n.penulis);
    expect(h).toMatchObject({ status: 'siap', sandaran: { siap: 1, jumlah: 2 } });
    if (h.status === 'siap') expect(h.kit.frasa[PERTAMA]!.pembuka).toEqual(kitLalai.pembuka[PERTAMA]);
  });

  it('Nano melontar ralat pada band pertama, atau Nano tidak sedia: kit templat dengan sebab awan asal', async () => {
    expect(await tulis(nano([new Error('NotReadableError')]).penulis)).toMatchObject({ status: 'siap', sebab: 'awan_gagal', kit: { sumber: 'TEMPLAT' } });
    localStorage.clear(); // had kadar kit klien
    expect(await tulis(null)).toMatchObject({ status: 'siap', sebab: 'awan_gagal', kit: { sumber: 'TEMPLAT' } });
  });

  it('awan berjaya: sandaran peranti tidak dibina langsung', async () => {
    const peranti = vi.fn(async () => nano(['ok']).penulis);
    const kit = { frasa: [{ band: PERTAMA, pembuka: { ms: ['{nama} a'], en: ['{nama} a'] }, kekuatan: [], langkah: [], kehadiran: kitLalai.kehadiran }], larangan: [] };
    const h = await tulisKit('k1', {
      paksa: true,
      penghantar: async () => ({ model: 'awan-ujian', hantar: async () => ({ teks: JSON.stringify(kit), sumber: 'IN_CLOUD' as const }) }),
      peranti,
    });
    expect(h).toMatchObject({ status: 'siap', kit: { sumber: 'IN_CLOUD' } });
    expect(peranti).not.toHaveBeenCalled();
  });
});
