// D141 (teacher feedback, WhatsApp 30 Nov): similar-comments notice, optional closing line per class, the teacher's own sentence per
// pupil. Default outputs unchanged = tests/d141-lalai-sama.test.ts. Prompt wording = config `arahan_ibu_bapa` (tests at the end).
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/app/App';
import { binaLaluan } from '../src/app/laluan';
import { binaJadual, keCsv, keTsv, teksSatuMurid } from '../src/eksport/jadual';
import { PembekalI18n, terjemah, type KunciTeks } from '../src/i18n';
import en from '../src/i18n/en.json';
import ms from '../src/i18n/ms.json';
import { db } from '../src/kelas/db';
import { muatContoh, simpanAyatGuru } from '../src/kelas/repo';
import type { Kelas, Murid, Ulasan } from '../src/kelas/skema';
import { binaPrompt } from '../src/kit/prompt';
import { binaKit } from '../src/kit/templat';
import { simpanKit } from '../src/kit/tulisKit';
import { binaKitRequest, SkemaKitRequest } from '../src/keluar/permintaan';
import { pengesahConfig } from '../src/pengesah/config';
import { mainRakaman } from '../src/rakaman/main';
import { SkemaRakaman } from '../src/rakaman/skema';
import { ayatGuru, ayatPenutup, penutupConfig, SkemaPenutupConfig, teksAkhir } from '../src/ulasan/akhir';
import { mulaJana } from '../src/ulasan/baris';
import { ulasanConfig } from '../src/ulasan/config';
import { promptMurid, promptSistem } from '../src/ulasan/prompt';
import { jaccard, kataTeks, kiraSerupa, serupaKelas } from '../src/ulasan/serupa';
import { kiraPilihan } from '../src/templat/pilihan';

const kelasCfg = JSON.parse(readFileSync('config/kelas.json', 'utf8')) as { contoh_ikut_bahasa: { ms: string; en: string } };
const t = (k: string, n?: Record<string, string | number>) => terjemah('en', k as KunciTeks, n);

beforeEach(async () => {
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  await Promise.all(db.tables.map((x) => x.clear()));
});
afterEach(cleanup);

async function rakaman(nama: string) {
  const kelas = await muatContoh(nama);
  const r = SkemaRakaman.parse(JSON.parse(readFileSync(`data/rakaman/${kelas.id}.json`, 'utf8')));
  const h = await mainRakaman(kelas.id, r);
  if (h.status !== 'siap') throw new Error(h.status);
  return { kelas: (await db.kelas.get(kelas.id))!, h, murid: await db.murid.where('kelasId').equals(kelas.id).toArray() };
}

describe('D141 item 1: similar comments (token overlap)', () => {
  it('words: lower case, letters and digits only; the own name (2+ letters) is one placeholder', () => {
    expect(kataTeks('Aisyah binti Rahman reads WELL, at 90%.', 'Aisyah binti Rahman')).toEqual(['\u0000', 'reads', 'well', 'at', '90']);
    // One-letter name parts ("a/p") stay words, so the English article "a" is never dropped.
    expect(kataTeks('Kavitha a/p Raju: a good start.', 'Kavitha a/p Raju')).toEqual(['\u0000', 'a', 'p', '\u0000', 'a', 'good', 'start']);
  });

  it('Jaccard of word-pair sets: same text with another name = 1; one sentence apart = lower; empty = 0', () => {
    const a = 'Aina reads clearly and writes short sentences. Aina should practise spelling at home every day.';
    const b = 'Bala reads clearly and writes short sentences. Bala should practise spelling at home every day.';
    const c = 'Bala reads clearly and writes short sentences. Bala should read a story book with a parent each night.';
    const s = kiraSerupa([
      { muridId: 'a', nama: 'Aina', teks: a },
      { muridId: 'b', nama: 'Bala', teks: b },
    ]);
    expect(s.get('a')).toEqual({ muridId: 'b', skor: 1 });
    expect(s.get('b')).toEqual({ muridId: 'a', skor: 1 });
    const ng = (x: string, n: string) => new Set(kataTeks(x, n).map((_, i, k) => k.slice(i, i + 2).join(' ')).slice(0, -1));
    const ac = jaccard(ng(a, 'Aina'), ng(c, 'Bala'));
    expect(ac).toBeGreaterThan(0.2);
    expect(ac).toBeLessThan(ulasanConfig.serupa.ambang);
    expect(kiraSerupa([{ muridId: 'a', nama: 'Aina', teks: a }, { muridId: 'c', nama: 'Bala', teks: c }]).size).toBe(0);
    expect(jaccard(new Set(), new Set())).toBe(0);
  });

  it('texts under min_perkataan words are not compared; the threshold and n come from config', () => {
    const pendek = [
      { muridId: 'a', nama: 'Aina', teks: 'Aina reads well.' },
      { muridId: 'b', nama: 'Bala', teks: 'Bala reads well.' },
    ];
    expect(kiraSerupa(pendek).size).toBe(0);
    expect(kiraSerupa(pendek, { ...ulasanConfig.serupa, min_perkataan: 1 }).size).toBe(2);
  });

  it('the teacher\'s own sentence counts (it varies the comment); the closing line does not', () => {
    const kelas = { bahasa: 'en', penutup: 'doa' } as const;
    const teks = 'reads clearly and writes short sentences and should practise spelling at home every day with care.';
    const murid = [
      { id: 'a', nama: 'Aina' },
      { id: 'b', nama: 'Bala' },
    ] as Murid[];
    const u = (id: string, nama: string) => ({ muridId: id, teks: { ms: '', en: `${nama} ${teks}` } }) as Ulasan;
    const ikut = new Map([['a', u('a', 'Aina')], ['b', u('b', 'Bala')]]);
    expect(serupaKelas(kelas, murid, ikut).get('a')).toEqual([{ muridId: 'b', skor: 1, bahasa: 'en' }]);
    const berbeza = [{ ...murid[0]!, ayat_guru: { en: 'Aina helps her friends in the reading corner and leads the class prayer before lessons every morning.' } }, murid[1]!];
    expect(serupaKelas(kelas, berbeza, ikut).size).toBe(0);
  });

  it('recorded run: rows flagged per language (threshold from config), and nothing about the kept drafts changes', async () => {
    const kiraan: Record<string, Record<string, number>> = {};
    for (const nama of [kelasCfg.contoh_ikut_bahasa.en, kelasCfg.contoh_ikut_bahasa.ms]) {
      const { kelas, h, murid } = await rakaman(nama);
      const sebelum = JSON.stringify(await db.ulasan.toArray());
      const s = serupaKelas(kelas, murid, new Map(h.ulasan.map((u) => [u.muridId, u])));
      const ikut = (b: string) => [...s.values()].filter((x) => x.some((y) => y.bahasa === b)).length;
      kiraan[kelas.id] = { ms: ikut('ms'), en: ikut('en'), baris: s.size, peranti: h.ulasan.filter((u) => u.sumber === 'ON_DEVICE').length, jumlah: h.ulasan.length };
      expect(JSON.stringify(await db.ulasan.toArray())).toBe(sebelum);
      // Every flagged pair is mutual and names a pupil of the class.
      for (const [id, x] of s) for (const y of x) expect(s.get(y.muridId)?.some((z) => z.muridId === id && z.bahasa === y.bahasa)).toBe(true);
    }
    expect({ ambang: ulasanConfig.serupa.ambang, ngram: ulasanConfig.serupa.ngram, kiraan }).toEqual({
      ambang: 0.6,
      ngram: 2,
      kiraan: {
        'kelas-4-amanah': { ms: 12, en: 6, baris: 12, peranti: 16, jumlah: 30 },
        'kelas-5-bestari': { ms: 6, en: 4, baris: 6, peranti: 8, jumlah: 30 },
      },
    });
  });
});

describe('D141 item 2: optional closing line per class', () => {
  const ulasan = { teks: { ms: 'Aina membaca dengan lancar.', en: 'Aina reads fluently.' } };

  it('none, absent or unknown = no line, and the stored text comes back unchanged', () => {
    for (const p of [undefined, 'tiada', 'tidak-wujud']) {
      expect(ayatPenutup({ penutup: p }, 'm1', 'ms')).toBe('');
      expect(teksAkhir({ penutup: p }, { id: 'm1' }, ulasan, 'en')).toBe(ulasan.teks.en);
    }
    expect(penutupConfig.lalai).toBe('tiada');
  });

  it('prayer and encouragement: config sentences, the same index in BM and EN, fixed per pupil, rotated across pupils', () => {
    for (const p of penutupConfig.pilihan.filter((x) => x !== 'tiada')) {
      const guna = new Set<number>();
      for (let i = 0; i < 40; i++) {
        const id = `murid-${i}`;
        const iMs = penutupConfig.ayat[p]!.ms.indexOf(ayatPenutup({ penutup: p }, id, 'ms'));
        const iEn = penutupConfig.ayat[p]!.en.indexOf(ayatPenutup({ penutup: p }, id, 'en'));
        expect(iMs).toBeGreaterThanOrEqual(0);
        expect(iEn).toBe(iMs);
        expect(ayatPenutup({ penutup: p }, id, 'ms')).toBe(ayatPenutup({ penutup: p }, id, 'ms'));
        guna.add(iMs);
      }
      expect(guna.size).toBe(penutupConfig.ayat[p]!.ms.length);
    }
  });

  it('appended at the very end, after the teacher sentence, with sentence punctuation', () => {
    const m = { id: 'm1', ayat_guru: { en: 'She helps in the library' } };
    const akhir = teksAkhir({ penutup: 'doa' }, m, ulasan, 'en');
    expect(akhir).toBe(`Aina reads fluently. She helps in the library. ${ayatPenutup({ penutup: 'doa' }, 'm1', 'en')}`);
    expect(teksAkhir({ penutup: 'doa' }, m, ulasan, 'en', { penutup: false })).toBe('Aina reads fluently. She helps in the library.');
  });

  it('config: editable by the school, BM and EN lists the same length, short; every option has a label in both languages', () => {
    const c = JSON.parse(readFileSync('config/penutup.json', 'utf8'));
    expect(c.boleh_diubah_sekolah).toBe(true);
    expect(SkemaPenutupConfig.safeParse({ ...c, ayat: { ...c.ayat, doa: { ms: ['a', 'b'], en: ['a'] } } }).success).toBe(false);
    for (const p of penutupConfig.pilihan) {
      expect(en[`konteks.penutup.${p}` as keyof typeof en], p).toBeTruthy();
      expect(ms[`konteks.penutup.${p}` as keyof typeof ms], p).toBeTruthy();
    }
    for (const a of Object.values(penutupConfig.ayat)) for (const s of [...a.ms, ...a.en]) expect(s.split(/\s+/).length).toBeLessThanOrEqual(10);
  });
});

describe('D141 item 3: the teacher\'s own sentence per pupil', () => {
  it('stored in IndexedDB only on the pupil (trimmed, capped, empty = removed); class date and comments untouched', async () => {
    const { kelas, murid } = await rakaman(kelasCfg.contoh_ikut_bahasa.en);
    const m = murid[0]!;
    const ulasanSebelum = JSON.stringify(await db.ulasan.toArray());
    await simpanAyatGuru(m.id, 'en', `  ${'x'.repeat(ulasanConfig.ayat_guru_maks_aksara + 50)}  `);
    expect((await db.murid.get(m.id))!.ayat_guru!.en).toHaveLength(ulasanConfig.ayat_guru_maks_aksara);
    await simpanAyatGuru(m.id, 'ms', ' Suka membantu rakan. ');
    expect((await db.murid.get(m.id))!.ayat_guru!.ms).toBe('Suka membantu rakan.');
    await simpanAyatGuru(m.id, 'en', '   ');
    expect((await db.murid.get(m.id))!.ayat_guru).toEqual({ ms: 'Suka membantu rakan.' });
    await simpanAyatGuru(m.id, 'ms', '');
    expect('ayat_guru' in (await db.murid.get(m.id))!).toBe(false);
    expect((await db.kelas.get(kelas.id))!.dikemaskini).toBe(kelas.dikemaskini);
    expect(JSON.stringify(await db.ulasan.toArray())).toBe(ulasanSebelum);
  });

  it('in every export (table, CSV, copy all, copy one) with the closing line, and never in the cloud request', async () => {
    const { kelas, murid, h } = await rakaman(kelasCfg.contoh_ikut_bahasa.en);
    const m = murid[0]!;
    await simpanAyatGuru(m.id, 'en', 'Ayat guru EN ujian.');
    await simpanAyatGuru(m.id, 'ms', 'Ayat guru BM ujian.');
    await db.kelas.update(kelas.id, { penutup: 'doa' });
    const k2 = (await db.kelas.get(kelas.id))!;
    const murid2 = await db.murid.where('kelasId').equals(kelas.id).toArray();
    const m2 = murid2.find((x) => x.id === m.id)!;
    const u = h.ulasan.find((x) => x.muridId === m.id)!;
    const j = binaJadual(k2, h.kit, murid2, h.ulasan, t, 'en');
    const baris = j.baris[j.muridId.indexOf(m.id)]!;
    const doaEn = ayatPenutup(k2, m.id, 'en');
    expect(baris[j.lajur.indexOf('en')]).toBe(`${u.teks.en.trim()} Ayat guru EN ujian. ${doaEn}`);
    expect(baris[j.lajur.indexOf('ms')]).toContain(`Ayat guru BM ujian. ${ayatPenutup(k2, m.id, 'ms')}`);
    expect(keCsv(j)).toContain('Ayat guru EN ujian.');
    expect(keTsv(j)).toContain('Ayat guru BM ujian.');
    expect(teksSatuMurid(k2, u, m2)).toContain(`Ayat guru EN ujian. ${doaEn}`);
    // Every other pupil ends with its own closing line too.
    for (const [i, id] of j.muridId.entries()) if (h.ulasan.some((x) => x.muridId === id)) expect(j.baris[i]![j.lajur.indexOf('en')]!.endsWith(ayatPenutup(k2, id, 'en'))).toBe(true);
    // The kit request reads only the fields it lists: the closing line setting and teacher sentences never reach it.
    const req = binaKitRequest(k2, murid2);
    expect(req).toEqual(binaKitRequest(kelas, murid));
    const json = JSON.stringify(req);
    for (const s of ['Ayat guru', 'penutup', 'ayat_guru', doaEn]) expect(json).not.toContain(s);
    expect(SkemaKitRequest.safeParse({ ...req, penutup: 'doa' }).success).toBe(false);
  });

  it('regenerate (one pupil, the whole class) and replaying the recorded run never overwrite it', async () => {
    const { kelas, murid } = await rakaman(kelasCfg.contoh_ikut_bahasa.ms);
    const m = murid.find((x) => kiraPilihan(x, kelas, binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }).band))!;
    await simpanAyatGuru(m.id, 'ms', 'Rajin bertanya di dalam kelas.');
    await mulaJana(kelas.id, 'templat', { hanya: m.id });
    await mulaJana(kelas.id, 'templat', { semua: true });
    await simpanKit(binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }));
    await mulaJana(kelas.id, 'templat');
    const r = SkemaRakaman.parse(JSON.parse(readFileSync(`data/rakaman/${kelas.id}.json`, 'utf8')));
    await mainRakaman(kelas.id, r);
    const selepas = (await db.murid.get(m.id))!;
    expect(ayatGuru(selepas, 'ms')).toBe('Rajin bertanya di dalam kelas.');
    const u = (await db.ulasan.where('muridId').equals(m.id).first())!;
    expect(u.teks.ms).not.toContain('Rajin bertanya');
    expect(teksSatuMurid({ bahasa: 'ms' }, u, selepas)).toBe(`${u.teks.ms.trim()} Rajin bertanya di dalam kelas.`);
  });
});

describe('D141 screens: Comments row notice, teacher sentence field, closing line choice', () => {
  it('Comments screen over the recorded run: notice names the other pupil; the sentence is saved on blur; closing line preview', async () => {
    const { kelas, murid, h } = await rakaman(kelasCfg.contoh_ikut_bahasa.en);
    await db.kelas.update(kelas.id, { penutup: 'galakan' });
    const s = serupaKelas(kelas, murid, new Map(h.ulasan.map((u) => [u.muridId, u])));
    const [idA, [x]] = [...s.entries()][0]!;
    const namaA = murid.find((m) => m.id === idA)!.nama;
    const namaB = murid.find((m) => m.id === x!.muridId)!.nama;
    window.history.replaceState(null, '', binaLaluan('ulasan', { id: kelas.id }));
    render(
      <PembekalI18n>
        <App />
      </PembekalI18n>,
    );
    await screen.findByRole('link', { name: ms['ulasan.ke_eksport'] }, { timeout: 10_000 });
    const baris = screen.getAllByRole('button').find((b) => b.closest('ol') && b.textContent?.startsWith(namaA))!;
    expect(baris.textContent).toContain(ms['ulasan.serupa'].replace('{nama}', namaB).split(' (')[0]!);
    fireEvent.click(baris);
    const medan = await screen.findByLabelText(ms['ulasan.ayat_guru.en']);
    fireEvent.change(medan, { target: { value: 'Helps classmates during reading time.' } });
    fireEvent.blur(medan);
    await waitFor(async () => expect((await db.murid.get(idA))!.ayat_guru?.en).toBe('Helps classmates during reading time.'));
    expect(screen.getAllByText(ms['ulasan.penutup'].replace('{ayat}', ayatPenutup({ penutup: 'galakan' }, idA, 'en')))).toHaveLength(1);
  }, 60_000);

  it('Class context: the closing line choice is saved on the class; default none', async () => {
    const kelas = await muatContoh(kelasCfg.contoh_ikut_bahasa.ms);
    window.history.replaceState(null, '', binaLaluan('konteks', { id: kelas.id }));
    render(
      <PembekalI18n>
        <App />
      </PembekalI18n>,
    );
    const doa = await screen.findByRole('radio', { name: ms['konteks.penutup.doa'] }, { timeout: 10_000 });
    expect((screen.getByRole('radio', { name: ms['konteks.penutup.tiada'] }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(doa);
    fireEvent.click(screen.getByRole('button', { name: ms['konteks.simpan'] }));
    await waitFor(async () => expect((await db.kelas.get(kelas.id))!.penutup).toBe('doa'));
  }, 60_000);
});

describe('D141 item 4: prompt wording from config (live runs only)', () => {
  const kelas: Kelas = {
    id: 'k', nama: 'k', subjek: 'English', tahap: 'Year 4', penggal: 'Term 2', topik: 'Stories', nada: 'mesra', bahasa: 'both',
    panjang: 'sederhana', kitId: 'kit', dicipta: 1, dikemaskini: 1,
    komponen: [{ kod: 'READ', nama: 'Reading', min: 0, maks: 100 }, { kod: 'WRITE', nama: 'Writing', min: 0, maks: 100 }],
  };
  const kit = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kit');
  const murid = (markah: Record<string, number>): Murid => ({ id: 'm', kelasId: 'k', nama: 'A', markah, kehadiran: null, nota: '' });
  const a = ulasanConfig.arahan_ibu_bapa;

  it('Nano: plain words in the system prompt; "must work harder" only in the lowest bands', () => {
    expect(promptSistem(kelas, kit)).toContain(a.peranti_bahasa_mudah);
    const keras = a.peranti_band_rendah.split('{NAMA}').join(ulasanConfig.pemegang_nama_draf);
    const rendah = murid({ READ: 20, WRITE: 10 });
    const tinggi = murid({ READ: 90, WRITE: 85 });
    const iRendah = kit.band.findIndex((b) => b.kod === kiraPilihan(rendah, kelas, kit.band)!.band);
    expect(iRendah).toBeLessThan(pengesahConfig.band_rendah_bilangan);
    expect(promptMurid(rendah, kelas, kit, kiraPilihan(rendah, kelas, kit.band)!)).toContain(keras);
    expect(promptMurid(tinggi, kelas, kit, kiraPilihan(tinggi, kelas, kit.band)!)).not.toContain(keras);
  });

  it('cloud kit prompt: both rules from config, the lowest band codes filled in, no placeholder left', () => {
    const p = binaPrompt('{"subjek":"English"}');
    expect(p).toContain(a.kit_bahasa_mudah);
    expect(p).toContain(a.kit_band_rendah.replace('{BAND}', kit.band.slice(0, pengesahConfig.band_rendah_bilangan).map((b) => b.kod).join(', ')));
    expect(p).not.toMatch(/\{\{\w+\}\}|\{BAND\}/);
  });
});
