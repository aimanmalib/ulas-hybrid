// P4a (PRD §4.5, D34, D40): pilihan deterministik, pemasang teks, pengesah, skema PilihanUlasan, prompt tanpa nama.
import { describe, expect, it } from 'vitest';
import contoh from '../data/contoh/kelas-5-bestari.json';
import { appConfig } from '../src/config';
import type { Kelas, Murid, Pilihan } from '../src/kelas/skema';
import { kitConfig } from '../src/kit/config';
import { binaKit } from '../src/kit/templat';
import { pengesahConfig } from '../src/pengesah/config';
import { angkaAsing, frasaKehadiranBercanggah, semakDraf, semakSalinan, semakTeks, type KonteksSemak } from '../src/pengesah';
import { cincang, namaPaparan, pasangDariKit } from '../src/templat/pasang';
import { kategoriKehadiran, kiraPilihan, purataPeratus } from '../src/templat/pilihan';
import { ulasanConfig } from '../src/ulasan/config';
import { binaUlasan, suntingUlasan } from '../src/ulasan/jana';
import { promptMurid, promptSistem } from '../src/ulasan/prompt';
import { huraiJawapan, skemaPilihanUlasan } from '../src/ulasan/skema';

const komponen = [
  { kod: 'BACA', nama: 'Membaca', min: 0, maks: 100 },
  { kod: 'TULIS', nama: 'Menulis', min: 0, maks: 100 },
  { kod: 'LISAN', nama: 'Lisan', min: 0, maks: 100 },
];
const kelas: Kelas = {
  id: 'k1', nama: '5 Ujian', subjek: 'Bahasa Melayu', tahap: 'Tahun 5', penggal: 'Penggal 2', topik: 'Puisi', nada: 'mesra',
  bahasa: 'both', panjang: 'sederhana', komponen, kitId: 'kit1', dicipta: 1, dikemaskini: 1,
};
const kit = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kit1');
const BAND = kitConfig.band.map((b) => b.kod);
const murid = (u: Partial<Murid> = {}): Murid => ({
  id: 'm1', kelasId: 'k1', nama: 'Aisyah binti Rahman', markah: { BACA: 80, TULIS: 60, LISAN: 70 }, kehadiran: { hadir: 57, jumlah: 60 }, nota: '', ...u,
});
const konteks = (m: Murid = murid()): KonteksSemak => ({ kelas, kit, murid: m, namaLain: ['Tan Wei Ming', 'Kavitha a/p Raju'], purata: purataPeratus(m, komponen)! });

describe('kiraPilihan (mod templat dan laluan peranti, D34)', () => {
  it('band dari purata, kekuatan = dua tertinggi, langkah = terendah, kehadiran dari julat config', () => {
    expect(kiraPilihan(murid(), kelas, kit.band)).toEqual({ band: 'TP5', kekuatan: ['BACA', 'LISAN'], langkah: 'TULIS', kehadiran: 'baik' });
  });
  it('sempadan band config (39 = TP1, 40 = TP2) dan kehadiran sederhana/rendah', () => {
    const b = (v: number) => kiraPilihan(murid({ markah: { BACA: v, TULIS: v, LISAN: v } }), kelas, kit.band)!.band;
    const [tp1, tp2] = kitConfig.band;
    expect(b(tp1!.julat[1])).toBe(tp1!.kod);
    expect(b(tp2!.julat[0])).toBe(tp2!.kod);
    const k = ulasanConfig.kehadiran_peratus_min;
    expect(kategoriKehadiran(murid({ kehadiran: { peratus: k.sederhana } }))).toBe('sederhana');
    expect(kategoriKehadiran(murid({ kehadiran: { peratus: k.sederhana - 1 } }))).toBe('rendah');
    expect(kategoriKehadiran(murid({ kehadiran: null }))).toBeNull();
  });
  it('markah kosong atau luar julat = null; komponen tunggal = kekuatan dan langkah sama; seri ikut urutan kelas', () => {
    expect(kiraPilihan(murid({ markah: { BACA: null, TULIS: 60, LISAN: 70 } }), kelas, kit.band)).toBeNull();
    expect(kiraPilihan(murid({ markah: { BACA: 120, TULIS: 60, LISAN: 70 } }), kelas, kit.band)).toBeNull();
    const satu = { komponen: [komponen[0]!] };
    expect(kiraPilihan(murid(), satu, kit.band)).toMatchObject({ kekuatan: ['BACA'], langkah: 'BACA' });
    expect(kiraPilihan(murid({ markah: { BACA: 50, TULIS: 50, LISAN: 50 } }), kelas, kit.band)).toMatchObject({ kekuatan: ['BACA', 'TULIS'], langkah: 'LISAN' });
  });
});

describe('pemasang teks', () => {
  const p = kiraPilihan(murid(), kelas, kit.band)!;
  it('nama pertama sebelum bin/binti/a/l/a/p; nama tanpa penyambung = penuh', () => {
    expect(namaPaparan('Aisyah binti Rahman', 'pertama')).toBe('Aisyah');
    expect(namaPaparan('Kavitha a/p Raju', 'pertama')).toBe('Kavitha');
    expect(namaPaparan('Tan Wei Ming', 'pertama')).toBe('Tan Wei Ming');
    expect(namaPaparan(' Aisyah  binti Rahman ', 'penuh')).toBe('Aisyah binti Rahman');
  });
  it('BM dan EN dari kit, nama disuntik, tiada pemegang tertinggal, deterministik ikut benih', () => {
    const o = { nama: 'Aisyah binti Rahman', panjang: kelas.panjang, benih: 'm1|0' };
    const ms = pasangDariKit(kit, p, 'ms', o);
    expect(ms).toContain('Aisyah');
    expect(ms).not.toContain(kitConfig.pemegang_nama);
    expect(ms).toContain(kit.frasa.TP5!.kehadiran.baik.ms);
    expect(pasangDariKit(kit, p, 'ms', o)).toBe(ms);
    expect(pasangDariKit(kit, p, 'en', o)).toContain(kit.frasa.TP5!.kehadiran.baik.en);
  });
  it('susunan ikut panjang: pendek tanpa ayat kehadiran; kehadiran null = tiada ayat kehadiran', () => {
    const o = { nama: 'Aisyah', benih: 'x' };
    expect(pasangDariKit(kit, p, 'ms', { ...o, panjang: 'pendek' })).not.toContain(kit.frasa.TP5!.kehadiran.baik.ms);
    expect(pasangDariKit(kit, { ...p, kehadiran: null }, 'ms', { ...o, panjang: 'sederhana' })).not.toContain(kit.frasa.TP5!.kehadiran.baik.ms);
  });
  it('variasi berbeza antara murid dalam satu kelas (benih berlainan)', () => {
    const set = new Set(contoh.murid.slice(0, 10).map((m) => pasangDariKit(kit, p, 'ms', { nama: 'X', panjang: 'sederhana', benih: `${m.id}|0` })));
    expect(set.size).toBeGreaterThan(1);
    expect(cincang('a')).not.toBe(cincang('b'));
  });
});

describe('pengesah (PRD §4.5, D34)', () => {
  const k = konteks();
  const bersih = '[NAME] reads with confidence and speaks clearly in class. Next, [NAME] can plan each paragraph before writing.';
  it('draf bersih lulus', () => expect(semakDraf(bersih, 'TP5', k)).toEqual([]));
  it.each([
    ['', 'kosong'],
    ['[NAME] sangat rajin dan boleh membaca.', 'bahasa_campur'],
    ['[NAME] reads well. नमस्ते', 'aksara_bukan_latin'],
    ['[NAME] reads well and she speaks clearly.', 'kata_ganti'],
    ['[NAME] shows good BACA skills.', 'kod_komponen'],
    ['[NAME] is never lazy in reading.', 'larangan'],
    ['[NAME] reads better than Kavitha.', 'nama_lain'],
    ['[NAME] scored 91 in reading.', 'angka_asing'],
  ])('draf %j ditolak: %s', (draf, sebab) => expect(semakDraf(draf, 'TP5', k)).toContain(sebab));
  it('pujian kuat hanya ditolak untuk band terendah config', () => {
    const d = '[NAME] shows excellent effort in reading.';
    expect(semakDraf(d, BAND[0]!, k)).toContain('pujian_kuat');
    expect(semakDraf(d, BAND[pengesahConfig.band_rendah_bilangan - 1]!, k)).toContain('pujian_kuat');
    expect(semakDraf(d, BAND[pengesahConfig.band_rendah_bilangan]!, k)).not.toContain('pujian_kuat');
  });
  it('angka dari rekod dibenarkan (markah, maks, purata, hari hadir); kod band tidak dikira', () => {
    expect(angkaAsing('[NAME] scored 80 out of 100, attended 57 of 60 days, average 70, now TP5.', k)).toEqual([]);
    expect(angkaAsing('[NAME] scored 81.', k)).toEqual(['81']);
  });
  it('nama murid ini sendiri tidak dikira nama lain', () => expect(semakDraf('Aisyah reads with care.', 'TP5', k)).toEqual([]));
  it('salinan band dalam toleransi = amaran; lebih = ralat + tolak; komponen tidak disalin = tolak', () => {
    const d: Pilihan = { band: 'TP5', kekuatan: ['BACA', 'LISAN'], langkah: 'TULIS', kehadiran: 'baik' };
    expect(semakSalinan(d, d, kit.band)).toEqual({ bendera: [], tolak: [] });
    const dekat = semakSalinan({ ...d, band: 'TP4' }, d, kit.band);
    expect(dekat.bendera.map((b) => [b.kod, b.tahap])).toEqual([['band_beza', 'amaran']]);
    expect(dekat.tolak).toEqual([]);
    const jauh = semakSalinan({ ...d, band: 'TP2' }, d, kit.band);
    expect(jauh.bendera[0]).toMatchObject({ kod: 'band_jauh', tahap: 'ralat' });
    expect(jauh.tolak).toContain('band_jauh');
    expect(semakSalinan({ ...d, langkah: 'BACA' }, d, kit.band).tolak).toEqual(['pilihan_tidak_disalin']);
  });
  it.each([
    ['baik', 'rendah'],
    ['rendah', 'baik'],
    ['sederhana', 'baik'],
    [null, 'baik'],
    ['baik', null],
  ] as const)('salinan kehadiran %s lawan julat config %s = tolak kehadiran_tidak_disalin', (nano, dikira) => {
    const d: Pilihan = { band: 'TP5', kekuatan: ['BACA', 'LISAN'], langkah: 'TULIS', kehadiran: dikira };
    expect(semakSalinan({ ...d, kehadiran: nano }, d, kit.band).tolak).toEqual(['kehadiran_tidak_disalin']);
  });
  describe('frasa kehadiran draf EN mesti sepadan julat config (PRD §4.5)', () => {
    const k = ulasanConfig.kehadiran_peratus_min;
    const dengan = (peratus: number | null) => konteks(murid({ kehadiran: peratus === null ? null : { peratus } }));
    const f = pengesahConfig.frasa_kehadiran;
    const draf = (frasa: string) => `[NAME] reads with confidence and shows ${frasa} this term.`;
    it.each([
      ['rendah', k.sederhana - 1, f.baik[0]!],
      ['rendah', k.sederhana - 1, f.sederhana[0]!],
      ['sederhana', k.sederhana, f.baik[0]!],
      ['sederhana', k.sederhana, f.rendah[0]!],
      ['baik', k.baik, f.rendah[0]!],
      ['baik', k.baik, f.sederhana[0]!],
      ['tiada rekod', null, f.baik[0]!],
    ] as const)('kehadiran %s (%s %%) + %j = tolak kehadiran_bercanggah', (_, peratus, frasa) =>
      expect(semakDraf(draf(frasa), 'TP5', dengan(peratus))).toContain('kehadiran_bercanggah'));
    it('frasa kategori yang betul lulus; huruf besar tidak mengubah keputusan', () => {
      expect(semakDraf(draf(f.baik[0]!), 'TP5', dengan(k.baik))).toEqual([]);
      expect(semakDraf(draf(f.sederhana[0]!), 'TP5', dengan(k.sederhana))).toEqual([]);
      expect(semakDraf(draf(f.rendah[0]!), 'TP5', dengan(k.sederhana - 1))).not.toContain('kehadiran_bercanggah');
      expect(semakDraf(draf(f.baik[0]!.toUpperCase()), 'TP5', dengan(k.sederhana - 1))).toContain('kehadiran_bercanggah');
    });
    it('setiap kategori ada frasa; tiada frasa dikongsi dua kategori', () => {
      const semua = Object.values(f).flat().map((x) => x.toLowerCase());
      expect(Object.values(f).every((s) => s.length > 0)).toBe(true);
      expect(new Set(semua).size).toBe(semua.length);
    });
    it('frasa kehadiran EN kit lalai tidak bercanggah dengan kategorinya sendiri', () => {
      for (const b of kit.band) {
        for (const kat of ['baik', 'sederhana', 'rendah'] as const) {
          expect(frasaKehadiranBercanggah(kit.frasa[b.kod]!.kehadiran[kat].en, kat)).toBeNull();
        }
      }
    });
  });
  it('teks akhir: kosong, larangan, nama lain = ralat; panjang luar julat bertoleransi = amaran; mesej BM dan EN', () => {
    expect(semakTeks('', 'ms', k)[0]).toMatchObject({ kod: 'teks_kosong', tahap: 'ralat' });
    const b = semakTeks('Aisyah malas. Tan Wei Ming lebih baik.', 'ms', k);
    expect(b.map((x) => x.kod)).toEqual(['larangan', 'nama_lain', 'panjang']);
    expect(b[0]!.mesej_ms).toContain('malas');
    expect(b[0]!.mesej_en).toContain('banned');
    const j = appConfig.panjang_ulasan.sederhana;
    expect(semakTeks(Array(j.min_perkataan).fill('baik').join(' '), 'ms', k)).toEqual([]);
  });
});

describe('binaUlasan', () => {
  const p = kiraPilihan(murid(), kelas, kit.band)!;
  const asas = { kelas, kit, murid: murid(), namaLain: ['Tan Wei Ming'], pilihan: p, masa_ms: 10 };
  const draf = '[NAME] reads with confidence and speaks clearly in class. Next, [NAME] can plan each paragraph before writing, with a short checklist to keep ideas in order.';
  it('draf Nano lulus = EN dari Nano dengan nama disuntik, BM dari kit, sumber ON_DEVICE', () => {
    const u = binaUlasan({ ...asas, jawapan: { salinan: p, draf_en: draf } });
    expect(u.sumber).toBe('ON_DEVICE');
    expect(u.teks.en.startsWith('Aisyah reads')).toBe(true);
    expect(u.teks.en).not.toContain(ulasanConfig.pemegang_nama_draf);
    expect(u.teks.ms).toContain('Aisyah');
    expect(u.pilihan).toEqual(p);
  });
  it('draf ditolak = EN dari kit, sumber TEMPLAT, bendera dengan sebab BM dan EN', () => {
    const u = binaUlasan({ ...asas, jawapan: { salinan: p, draf_en: '[NAME] reads well and he is lazy.' } });
    expect(u.sumber).toBe('TEMPLAT');
    const b = u.bendera.find((x) => x.kod === 'draf_ditolak')!;
    expect(b.mesej_ms).toContain('kata ganti');
    expect(b.mesej_en).toContain('banned word');
    expect(u.teks.en).toBe(pasangDariKit(kit, p, 'en', { nama: 'Aisyah binti Rahman', panjang: 'sederhana', benih: 'm1|0' }));
  });
  it('peranti gagal = bendera peranti_gagal; mod templat = tiada bendera Nano; bahasa kelas EN sahaja = BM tidak disemak', () => {
    expect(binaUlasan({ ...asas, perantiGagal: true }).bendera.map((b) => b.kod)).toContain('peranti_gagal');
    const t = binaUlasan({ ...asas, kelas: { ...kelas, bahasa: 'en' }, kit: { ...kit, larangan: ['Aisyah'] } });
    expect(t.bendera.some((b) => b.mesej_ms.includes('BM'))).toBe(false);
  });
  it('suntingan guru menyemak semula dan menanda disunting', () => {
    const u = binaUlasan(asas);
    const s = suntingUlasan(u, { ms: 'Aisyah malas.', en: u.teks.en }, { kelas, kit, murid: murid(), namaLain: [] });
    expect(s.disunting).toBe(true);
    expect(s.bendera.map((b) => b.kod)).toContain('larangan');
  });
});

describe('skema dan prompt Nano', () => {
  const p = kiraPilihan(murid(), kelas, kit.band)!;
  it('skema PilihanUlasan: enum band dan kod komponen kelas, had aksara dari panjang', () => {
    const s = skemaPilihanUlasan(kelas, kit.band) as { properties: Record<string, { enum?: string[]; maxLength?: number }> };
    expect(s.properties.band!.enum).toEqual(BAND);
    expect(s.properties.langkah!.enum).toEqual(['BACA', 'TULIS', 'LISAN']);
    expect(s.properties.draf_en!.maxLength).toBe(appConfig.panjang_ulasan.sederhana.maks_perkataan * ulasanConfig.aksara_setiap_perkataan_draf);
  });
  it('huraiJawapan: sah, pagar kod, nilai luar enum = null, kehadiran tiada = null', () => {
    const j = { band: 'TP5', kekuatan: ['BACA'], langkah: 'TULIS', kehadiran: 'tiada', draf_en: 'x' };
    expect(huraiJawapan('```json\n' + JSON.stringify(j) + '\n```', kelas, kit.band)?.salinan.kehadiran).toBeNull();
    expect(huraiJawapan(JSON.stringify({ ...j, langkah: 'SAINS' }), kelas, kit.band)).toBeNull();
    expect(huraiJawapan('bukan json', kelas, kit.band)).toBeNull();
  });
  it('kanari: prompt sistem + rekod setiap murid kelas contoh tidak mengandungi nama mana-mana murid', () => {
    const kc = contoh.kelas as unknown as Kelas;
    const kitC = binaKit(kc, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kc');
    const teks = [promptSistem(kc, kitC)];
    for (const m of contoh.murid as unknown as Murid[]) {
      const pm = kiraPilihan(m, kc, kitC.band);
      if (pm) teks.push(promptMurid({ ...m, nota: '' }, kc, kitC, pm));
    }
    const semua = teks.join('\n');
    for (const m of contoh.murid) expect(semua).not.toContain(m.nama.split(' ')[0]);
    for (const k of contoh.kanari) expect(semua).not.toContain(k);
    expect(promptMurid(murid(), kelas, kit, p)).toContain('band: TP5. kekuatan: BACA, LISAN. langkah: TULIS. kehadiran: baik.');
  });
});

describe('pemasang: dua kekuatan tidak berulang', () => {
  it('setiap murid kelas contoh menerima ayat kekuatan berbeza untuk dua komponen', () => {
    const p: Pilihan = { band: 'TP3', kekuatan: ['BACA', 'TULIS'], langkah: 'LISAN', kehadiran: null };
    for (const m of contoh.murid) {
      // Nama komponen dibuang supaya yang dibanding ialah bentuk ayat templat, bukan komponen.
      const teks = pasangDariKit(kit, p, 'ms', { nama: 'X', panjang: 'sederhana', benih: `${m.id}|0` }).replace(/Membaca|Menulis/g, '#');
      const ayat = teks.split('. ');
      expect(new Set(ayat).size).toBe(ayat.length);
    }
  });
});
