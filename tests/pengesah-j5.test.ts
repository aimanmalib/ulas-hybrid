// J5 (pindaan juri #2642, D54): pengesah dan frasa. (a) perkataan nota guru bukan English dalam draf EN, (b) tiada dakwaan kemajuan dan
// tiada pujian bila purata < ambang, (c) panjang teks templat dalam julat label kelas, (d) paling banyak N murid berturut bermula sama.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import bestari from '../data/contoh/kelas-5-bestari.json';
import amanah from '../data/contoh/kelas-4-amanah-english.json';
import { appConfig } from '../src/config';
import { db } from '../src/kelas/db';
import type { Kelas, Murid } from '../src/kelas/skema';
import { kitConfig, kitLalai } from '../src/kit/config';
import type { KitAwan } from '../src/kit/skema';
import { binaKit } from '../src/kit/templat';
import { frasaPembuka, perkataanNotaBukanEn, semakDraf, type KonteksSemak } from '../src/pengesah';
import { pengesahConfig as cfg } from '../src/pengesah/config';
import { namaPaparan } from '../src/templat/pasang';
import { kiraPilihan, purataPeratus } from '../src/templat/pilihan';
import { mulaJana, setKilangPenulisUjian } from '../src/ulasan/baris';
import { binaUlasan } from '../src/ulasan/jana';
import type { PenulisPeranti } from '../src/ulasan/peranti';
import { promptMurid } from '../src/ulasan/prompt';

type Contoh = { kelas: Omit<Kelas, 'kitId' | 'dicipta' | 'dikemaskini'>; murid: Murid[] };
const kelasDari = (c: Contoh, kitId: string): Kelas => ({ ...c.kelas, kitId, dicipta: 1, dikemaskini: 1 }) as Kelas;
const CONTOH = [bestari, amanah] as unknown as Contoh[];
const ikutNama = (a: Murid, b: Murid) => a.nama.localeCompare(b.nama, 'ms');
const ada = (teks: string, senarai: string[]) => senarai.filter((p) => new RegExp(`(?<![\\p{L}\\p{N}])${p}(?![\\p{L}\\p{N}])`, 'iu').test(teks));
const PUJIAN = [...cfg.pujian_kuat, ...cfg.pujian_umum];

function binaUntuk(c: Contoh, m: Murid, o: { draf?: string; panjang?: Kelas['panjang'] } = {}) {
  const kelas = { ...kelasDari(c, 'kit-' + c.kelas.id), ...(o.panjang ? { panjang: o.panjang } : {}) };
  const kit = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, kelas.kitId!);
  const pilihan = kiraPilihan(m, kelas, kit.band)!;
  const namaLain = c.murid.filter((x) => x.id !== m.id).map((x) => x.nama);
  const jawapan = o.draf ? { salinan: pilihan, draf_en: o.draf } : null;
  return binaUlasan({ kelas, kit, murid: m, namaLain, pilihan, jawapan, masa_ms: 1, id: 'u-' + m.id });
}

describe('J5a: perkataan nota guru bukan English dalam draf EN', () => {
  const c = amanah as unknown as Contoh;
  const juliana = c.murid.find((m) => m.nama === 'Juliana Majalang')!;
  // Draf sebenar juri (Build Session, 17 Nov): Nano memakai perkataan pertama nota BM ("Faham") seolah-olah nama; dahulu peranti, 0 bendera.
  const DRAF_JURI =
    "Faham's effort in reading and speaking shows a steady understanding of the main ideas. To grow further, Faham should practise " +
    'building longer sentences in writing with guided support each week.';

  it('kes juri: nota BM bermula "Faham", draf EN "Faham\'s effort ..." ditolak, teks EN dari kit, sebab BM + EN', () => {
    expect(juliana.nota.startsWith('Faham')).toBe(true);
    const u = binaUntuk(c, juliana, { draf: DRAF_JURI });
    expect(u.sumber).toBe('TEMPLAT');
    expect(u.teks.en).not.toContain('Faham');
    const tolak = u.bendera.find((b) => b.kod === 'draf_ditolak')!;
    expect(tolak.mesej_en).toContain('non-English words from the teacher note');
    expect(tolak.mesej_ms).toContain('bukan English dari nota guru');
  });

  it('senarai datang dari nota itu: nota BM menyumbang perkataannya, nota EN tiada (semua nota kelas contoh)', () => {
    expect(perkataanNotaBukanEn(juliana.nota)).toEqual(expect.arrayContaining(['faham', 'bacaan', 'tetapi', 'membina']));
    for (const m of (bestari as unknown as Contoh).murid) if (m.nota.trim()) expect(perkataanNotaBukanEn(m.nota), m.nota).not.toEqual([]);
    for (const m of c.murid as (Murid & { nota_en?: string })[]) if (m.nota_en) expect(perkataanNotaBukanEn(m.nota_en), m.nota_en).toEqual([]);
  });

  it('nota EN: draf yang memakai perkataan nota yang sama tidak ditolak atas sebab ini', () => {
    const m = { ...juliana, nota: 'Reads extra storybooks every week.' };
    const u = binaUntuk(c, m, { draf: '[NAME] reads extra storybooks every week and shares them with the class. Next, [NAME] can plan each paragraph before writing it.' });
    expect(u.sumber).toBe('ON_DEVICE');
  });
});

describe('J5b: tiada dakwaan kemajuan, tiada pujian bila purata rendah', () => {
  const c = bestari as unknown as Contoh;
  const kelas = kelasDari(c, 'kb');
  const kit = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kb');
  const k = (m: Murid): KonteksSemak => ({ kelas, kit, murid: m, namaLain: [], purata: purataPeratus(m, kelas.komponen)! });
  const rendah: Murid = { ...c.murid[0]!, markah: { BACA: 10, TULIS: 15, LISAN: 20 }, nota: '' };
  const sederhana: Murid = { ...rendah, markah: { BACA: 50, TULIS: 55, LISAN: 60 } };

  it('kit templat (config/kit-lalai.json) tidak mendakwa kemajuan dalam mana-mana frasa', () => {
    const semua = JSON.stringify([kitLalai.pembuka, kitLalai.kekuatan, kitLalai.langkah, kitLalai.kehadiran]);
    expect(ada(semua, cfg.frasa_kemajuan)).toEqual([]);
  });

  it('draf mendakwa kemajuan tanpa nota = ditolak; nota guru yang menyebut kemajuan = dibenarkan', () => {
    const d = '[NAME] has improved in reading this term. Next, [NAME] can plan each paragraph before writing it.';
    expect(semakDraf(d, 'TP3', k(sederhana))).toContain('kemajuan_tanpa_data');
    const bernota = { ...sederhana, nota: 'Ejaan bertambah baik sejak awal penggal.' };
    expect(semakDraf(d, 'TP3', k(bernota))).not.toContain('kemajuan_tanpa_data');
  });

  it(`purata < ${cfg.pujian_purata_maks}%: draf berpujian ditolak; purata lebih tinggi tidak`, () => {
    const d = '[NAME] made a good effort in reading. Next, [NAME] can practise writing short sentences with support.';
    expect(purataPeratus(rendah, kelas.komponen)!).toBeLessThan(cfg.pujian_purata_maks);
    expect(semakDraf(d, 'TP1', k(rendah))).toContain('pujian_purata_rendah');
    expect(semakDraf(d, 'TP3', k(sederhana))).not.toContain('pujian_purata_rendah');
  });

  it('teks templat murid berpurata rendah tiada perkataan pujian (BM dan EN, semua panjang)', () => {
    for (const panjang of ['pendek', 'sederhana', 'panjang'] as const) {
      const u = binaUntuk(c, rendah, { panjang });
      expect(ada(u.teks.en + ' ' + u.teks.ms, PUJIAN), panjang).toEqual([]);
    }
  });

  it('prompt Nano: arahan tanpa pujian hanya bila purata di bawah ambang', () => {
    const p = (m: Murid) => promptMurid(m, kelas, kit, kiraPilihan(m, kelas, kit.band)!);
    expect(p(rendah)).toContain('do not praise');
    expect(p(sederhana)).not.toContain('do not praise');
  });

  it('kit awan: frasa kemajuan dibuang di semua band; pujian dibuang hanya di band yang bermula di bawah ambang', () => {
    const [tp1, , , tp4] = kitConfig.band;
    expect(tp1!.julat[0]).toBeLessThan(cfg.pujian_purata_maks);
    expect(tp4!.julat[0]).toBeGreaterThanOrEqual(cfg.pujian_purata_maks);
    const band = (kod: string) => ({
      band: kod,
      pembuka: { ms: ['{nama} semakin yakin.', '{nama} membaca dengan teliti.'], en: ['{nama} has improved a lot.', '{nama} reads with care.'] },
      kekuatan: [{ komponen: 'BACA', ms: ['Bacaan yang cemerlang.'], en: ['Excellent reading.'] }],
      langkah: [{ komponen: 'TULIS', ms: ['Latih menulis.'], en: ['Practise writing.'] }],
      kehadiran: { baik: { ms: 'b', en: 'b' }, sederhana: { ms: 's', en: 'Attendance shows progress.' }, rendah: { ms: 'r', en: 'r' } },
    });
    const awan: KitAwan = { frasa: [band(tp1!.kod), band(tp4!.kod)], larangan: [] };
    const kitA = binaKit(kelas, { sumber: 'IN_CLOUD', model: 'm' }, awan, 'ka');
    for (const kod of [tp1!.kod, tp4!.kod]) {
      expect(kitA.frasa[kod]!.pembuka).toEqual({ ms: ['{nama} membaca dengan teliti.'], en: ['{nama} reads with care.'] });
      expect(kitA.frasa[kod]!.langkah.TULIS!.en).toEqual(['Practise writing.']);
      expect(kitA.frasa[kod]!.kehadiran).toEqual(kitLalai.kehadiran);
    }
    expect(kitA.frasa[tp4!.kod]!.kekuatan.BACA!.en).toEqual(['Excellent reading.']);
    expect(kitA.frasa[tp1!.kod]!.kekuatan.BACA!.en.join(' ')).not.toContain('Excellent');
  });
});

describe('J5c: panjang teks templat dalam julat label kelas (kelas contoh)', () => {
  it('BM dan EN setiap murid kedua-dua kelas contoh, setiap panjang, dalam [min, maks] config tanpa toleransi; tiada bendera panjang', () => {
    for (const c of CONTOH)
      for (const panjang of ['pendek', 'sederhana', 'panjang'] as const) {
        const j = appConfig.panjang_ulasan[panjang];
        for (const m of c.murid) {
          const u = binaUntuk(c, m, { panjang });
          for (const b of ['ms', 'en'] as const) {
            const n = u.teks[b].trim().split(/\s+/).length;
            expect(n, `${c.kelas.id} ${panjang} ${b} ${m.nama}: ${n}`).toBeGreaterThanOrEqual(j.min_perkataan);
            expect(n, `${c.kelas.id} ${panjang} ${b} ${m.nama}: ${n}`).toBeLessThanOrEqual(j.maks_perkataan);
          }
          expect(u.bendera.map((x) => x.kod)).not.toContain('panjang');
        }
      }
  });
});

describe(`J5d: paling banyak ${cfg.pembuka_berturut_maks} murid berturut dengan frasa pembuka sama`, () => {
  const c = amanah as unknown as Contoh;
  const kelas = kelasDari(c, 'kit-j5d');
  const kit = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kit-j5d');
  const larianMaks = (s: string[]) => s.reduce((a, x, i) => ({ n: i > 0 && x === s[i - 1] ? a.n + 1 : 1, m: Math.max(a.m, i > 0 && x === s[i - 1] ? a.n + 1 : 1) }), { n: 0, m: 0 }).m;

  beforeEach(async () => {
    await Promise.all([db.kelas.clear(), db.murid.clear(), db.kit.clear(), db.ulasan.clear()]);
    await db.kelas.put(kelas);
    await db.kit.put(kit);
    await db.murid.bulkPut(c.murid);
  });

  async function pembukaEn(): Promise<string[]> {
    const u = new Map((await db.ulasan.toArray()).map((x) => [x.muridId, x]));
    return [...c.murid].sort(ikutNama).map((m) => frasaPembuka(u.get(m.id)!.teks.en, namaPaparan(m.nama, kit.gaya.nama)));
  }

  it('Nano yang sentiasa bermula sama: 30 murid kelas contoh, larian pembuka EN paling banyak N', async () => {
    const p: PenulisPeranti = {
      sediakan: vi.fn(async (k: (x: number) => void) => k(1)),
      tulis: vi.fn(async (r: string) => {
        const pilih = /band: (\w+)\. kekuatan: ([\w, ]+)\. langkah: (\w+)\. kehadiran: (\w+)\./.exec(r)!;
        return JSON.stringify({ band: pilih[1], kekuatan: pilih[2]!.split(', '), langkah: pilih[3], kehadiran: pilih[4],
          draf_en: '[NAME] reads with care and joins every class discussion. Next, [NAME] can plan each paragraph before writing it.' });
      }),
    };
    setKilangPenulisUjian(vi.fn(async () => p));
    expect((await mulaJana(kelas.id, 'peranti')).status).toBe('siap');
    const s = await pembukaEn();
    expect(s).toHaveLength(30);
    expect(larianMaks(s)).toBeLessThanOrEqual(cfg.pembuka_berturut_maks);
    const u = await db.ulasan.toArray();
    expect(u.filter((x) => x.sumber === 'ON_DEVICE').length).toBeGreaterThan(0);
    expect(u.some((x) => x.bendera.some((b) => b.kod === 'draf_ditolak' && b.mesej_en.includes('opens the same way')))).toBe(true);
  });

  it('mod templat: larian pembuka BM dan EN paling banyak N', async () => {
    setKilangPenulisUjian(vi.fn(async () => null));
    await mulaJana(kelas.id, 'templat');
    expect(larianMaks(await pembukaEn())).toBeLessThanOrEqual(cfg.pembuka_berturut_maks);
    const u = new Map((await db.ulasan.toArray()).map((x) => [x.muridId, x]));
    const ms = [...c.murid].sort(ikutNama).map((m) => frasaPembuka(u.get(m.id)!.teks.ms, namaPaparan(m.nama, kit.gaya.nama)));
    expect(larianMaks(ms)).toBeLessThanOrEqual(cfg.pembuka_berturut_maks);
  });
});
