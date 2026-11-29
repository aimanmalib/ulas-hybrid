// J3 (pindaan juri #2642, PRAHANTAR M4): mod rakaman kelas contoh. Fixture 3 murid sintetik (`tests/fixtures/rakaman-3-murid.json`);
// rakaman sebenar 30 murid = J3h (`data/rakaman/`). Diuji: format ketat, pengesah SEMASA (keputusan tidak dirakam), label "recorded"
// bertarikh yang tidak pernah "Cloud"/"On device" sahaja, butang Play the recorded run dan Run live instead.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fixture from './fixtures/rakaman-3-murid.json';
import en from '../src/i18n/en.json';
import ms from '../src/i18n/ms.json';
import { PembekalI18n, terjemah, type KunciTeks } from '../src/i18n';
import { db } from '../src/kelas/db';
import type { Kelas, Kit, Murid } from '../src/kelas/skema';
import { setKilangUjian } from '../src/kit/kerja';
import { binaJadual } from '../src/eksport/jadual';
import { labelSumberKit, labelSumberUlasan } from '../src/rakaman/label';
import { cariRakaman, mainRakaman } from '../src/rakaman/main';
import { PanelRakaman } from '../src/rakaman/PanelRakaman';
import { SkemaRakaman, type Rakaman } from '../src/rakaman/skema';
import { cincang, versiPrompt } from '../src/rakaman/versi';
import { kitLalai } from '../src/kit/config';

const kelas: Kelas = {
  id: 'kelas-rakaman-ujian', nama: '3 Ujian', subjek: 'English', tahap: 'Year 3', penggal: 'Term 2', topik: 'Stories', nada: 'mesra',
  bahasa: 'both', panjang: 'pendek', kitId: null, dicipta: 1, dikemaskini: 1,
  komponen: [
    { kod: 'READ', nama: 'Reading', min: 0, maks: 100 },
    { kod: 'WRITE', nama: 'Writing', min: 0, maks: 100 },
  ],
};
const murid: Murid[] = [
  { id: 'kr-m1', kelasId: kelas.id, nama: 'Aisyah binti Rahman', markah: { READ: 82, WRITE: 74 }, kehadiran: { peratus: 96 }, nota: 'Reads aloud confidently and with expression.' },
  { id: 'kr-m2', kelasId: kelas.id, nama: 'Tan Wei Ming', markah: { READ: 64, WRITE: 55 }, kehadiran: { peratus: 88 }, nota: 'Faham isi utama tetapi lambat menulis.' },
  { id: 'kr-m3', kelasId: kelas.id, nama: 'Kavitha a/p Raju', markah: { READ: 45, WRITE: 52 }, kehadiran: null, nota: '' },
];
const rakaman = SkemaRakaman.parse(fixture);
const tEn = (k: KunciTeks, n?: Record<string, string | number>) => terjemah('en', k, n);
const tMs = (k: KunciTeks, n?: Record<string, string | number>) => terjemah('ms', k, n);

beforeEach(async () => {
  localStorage.clear();
  await Promise.all(db.tables.map((t) => t.clear()));
  await db.kelas.put(kelas);
  await db.murid.bulkPut(murid);
});
afterEach(cleanup);

describe('J3: format rakaman', () => {
  it('fixture sah; keputusan pengesah (bendera, sumber) dan medan lain ditolak oleh skema ketat', () => {
    expect(rakaman.nano.draf).toHaveLength(3);
    const denganBendera = structuredClone(fixture) as unknown as { nano: { draf: Record<string, unknown>[] } };
    denganBendera.nano.draf[0]!.bendera = [];
    expect(SkemaRakaman.safeParse(denganBendera).success).toBe(false);
    const denganSumber = structuredClone(fixture) as unknown as { nano: { draf: Record<string, unknown>[] } };
    denganSumber.nano.draf[0]!.sumber = 'ON_DEVICE';
    expect(SkemaRakaman.safeParse(denganSumber).success).toBe(false);
    const bukanSintetik = { ...structuredClone(fixture), sintetik: false };
    expect(SkemaRakaman.safeParse(bukanSintetik).success).toBe(false);
    const tanpaChrome = structuredClone(fixture) as unknown as { nano: Partial<Rakaman['nano']> };
    delete tanpaChrome.nano.versi_chrome;
    expect(SkemaRakaman.safeParse(tanpaChrome).success).toBe(false);
  });

  it('setiap fail dalam data/rakaman/ (J3h) sah, sintetik, dan menunjuk kelas contoh yang wujud', () => {
    const folder = 'data/rakaman';
    const contoh = new Set(readdirSync('data/contoh').map((f) => JSON.parse(readFileSync(`data/contoh/${f}`, 'utf8')).kelas.id as string));
    const fail = existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith('.json')) : [];
    for (const f of fail) {
      const r = SkemaRakaman.parse(JSON.parse(readFileSync(`${folder}/${f}`, 'utf8')));
      expect(contoh.has(r.kelas), f).toBe(true);
    }
  });

  it('cariRakaman memilih fail ikut id kelas; fail rosak dilangkau, bukan dilempar', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fail = { a: async () => ({ rosak: true }), b: async () => fixture };
    expect((await cariRakaman(kelas.id, fail))?.kelas).toBe(kelas.id);
    expect(await cariRakaman('kelas-lain', fail)).toBeNull();
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });

  it('versi prompt: cincangan stabil, berubah bila prompt sistem Nano berubah', () => {
    expect(cincang('abc')).toBe(cincang('abc'));
    expect(cincang('abc')).not.toBe(cincang('abd'));
    const kit = { band: [{ kod: 'TP1', label_ms: 'a', label_en: 'a', julat: [0, 100] as [number, number] }], larangan: [] };
    const a = versiPrompt(kelas, kit);
    expect(versiPrompt({ ...kelas, topik: 'Poems' }, kit).ulasan).not.toBe(a.ulasan);
    expect(versiPrompt({ ...kelas, topik: 'Poems' }, kit).kit).toBe(a.kit);
  });
});

describe('J3: main semula melalui pengesah SEMASA', () => {
  it('kit awan rakaman + 3 draf: lulus = Nano rakaman; draf bocor BM ditolak (J5a); teks bukan JSON = peranti_gagal', async () => {
    const h = await mainRakaman(kelas.id, rakaman);
    if (h.status !== 'siap') throw new Error(h.status);
    expect(h.kit.sumber).toBe('IN_CLOUD');
    expect(h.kit.model).toBe('gemini-3.5-flash-lite');
    expect(h.kit.rakaman).toEqual({ tarikh: '2026-11-21', prompt_sama: false, pemerhatian_templat: true, templat_band: ['TP3', 'TP4'] });
    expect((await db.kelas.get(kelas.id))?.kitId).toBe(h.kit.id);
    const u = new Map((await db.ulasan.where('kelasId').equals(kelas.id).toArray()).map((x) => [x.muridId, x]));
    expect(u.size).toBe(3);
    const m1 = u.get('kr-m1')!;
    expect(m1.sumber).toBe('ON_DEVICE');
    expect(m1.rakaman).toEqual({ tarikh: '2026-11-21', versi_chrome: '143.0.7499.40', model: 'Gemini Nano' });
    expect(m1.teks.en).toContain('Aisyah');
    expect(m1.masa_ms).toBe(4210);
    const m2 = u.get('kr-m2')!;
    expect(m2.sumber).toBe('TEMPLAT');
    expect(m2.rakaman).toBeUndefined();
    expect(m2.teks.en).not.toContain('Faham');
    expect(m2.bendera.map((b) => b.kod)).toContain('draf_ditolak');
    const m3 = u.get('kr-m3')!;
    expect(m3.sumber).toBe('TEMPLAT');
    expect(m3.bendera.map((b) => b.kod)).toContain('peranti_gagal');
  });

  it('markah SEMASA menentukan keputusan: markah diubah selepas rakaman = draf yang sama kini ditolak (keputusan tidak dirakam)', async () => {
    await db.murid.update('kr-m1', { markah: { READ: 20, WRITE: 30 } });
    const h = await mainRakaman(kelas.id, rakaman);
    if (h.status !== 'siap') throw new Error(h.status);
    const m1 = h.ulasan.find((x) => x.muridId === 'kr-m1')!;
    expect(m1.sumber).toBe('TEMPLAT');
    expect(m1.rakaman).toBeUndefined();
    expect(m1.bendera.length).toBeGreaterThan(0);
  });

  it('prompt sama dengan rakaman = prompt_sama benar; rakaman kelas lain atau kit rosak tidak dimainkan', async () => {
    const pertama = await mainRakaman(kelas.id, rakaman);
    if (pertama.status !== 'siap') throw new Error(pertama.status);
    const semasa: Rakaman = { ...rakaman, versi_prompt: versiPrompt(kelas, pertama.kit) };
    const h = await mainRakaman(kelas.id, semasa);
    expect(h.status === 'siap' && h.prompt_sama).toBe(true);
    expect((await mainRakaman(kelas.id, { ...rakaman, kelas: 'lain' })).status).toBe('kelas_lain');
    expect((await mainRakaman(kelas.id, { ...rakaman, kit: { ...rakaman.kit, teks: '{}' } })).status).toBe('kit_tidak_sah');
    expect(await db.kit.count()).toBe(1);
  });
});

describe('J3: label rakaman', () => {
  const kitR = { sumber: 'IN_CLOUD' as const, rakaman: { tarikh: '2026-11-21', prompt_sama: true } };
  const uR = { sumber: 'ON_DEVICE' as const, rakaman: { tarikh: '2026-11-21', versi_chrome: '143.0.7499.40', model: 'Gemini Nano' } };

  it('kit: "Cloud · recorded (tarikh)", tidak pernah "Cloud" sahaja; ulasan: "Gemini Nano · recorded (tarikh, Chrome 143)"', () => {
    const k = labelSumberKit(kitR, tEn, 'en');
    expect(k).toMatch(/^Cloud · recorded \(21 Nov 2026\)$/);
    expect(k).not.toBe(en['kit.sumber.IN_CLOUD']);
    expect(labelSumberKit(kitR, tMs, 'ms')).toMatch(/rakaman/);
    const u = labelSumberUlasan(uR, tEn, 'en');
    expect(u).toBe('Gemini Nano · recorded (21 Nov 2026, Chrome 143)');
    expect(u).not.toMatch(/on device/i);
    expect(labelSumberUlasan(uR, tMs, 'ms')).toMatch(/^Gemini Nano · rakaman \(.+, Chrome 143\)$/);
    // D59/D60: model dari fail rakaman, bukan nama tertanam (nilai di sini sembarang; rakaman J3h = Gemini Nano mengikut manifest model).
    expect(labelSumberUlasan({ ...uR, rakaman: { ...uR.rakaman, model: 'Gemma 4' } }, tEn, 'en')).toBe('Gemma 4 · recorded (21 Nov 2026, Chrome 143)');
    // Tanpa rakaman: label biasa tidak berubah.
    expect(labelSumberKit({ sumber: 'IN_CLOUD' }, tEn, 'en')).toBe(en['kit.sumber.IN_CLOUD']);
    expect(labelSumberUlasan({ sumber: 'ON_DEVICE' }, tEn, 'en')).toBe(en['ulasan.sumber.ON_DEVICE']);
  });

  it('eksport CSV membawa label rakaman yang sama', async () => {
    const h = await mainRakaman(kelas.id, rakaman);
    if (h.status !== 'siap') throw new Error(h.status);
    const j = binaJadual(kelas, h.kit, murid, h.ulasan, tEn as (k: string) => string, 'en');
    const lajur = j.lajur.indexOf('sumber');
    const baris = j.baris[j.muridId.indexOf('kr-m1')]!;
    expect(baris[lajur]).toContain('recorded');
  });
});

describe('J3: panel butang', () => {
  const lukis = (p: Parameters<typeof PanelRakaman>[0]) =>
    render(
      <PembekalI18n>
        <PanelRakaman {...p} />
      </PembekalI18n>,
    );
  const fail = (r: Rakaman | null) => async () => r;

  it('Nano tiada + rakaman ada: "Play the recorded run" memainkan kit + draf; kemudian "Run live instead" menulis kit sekarang', async () => {
    localStorage.setItem('ulas.bahasa', 'en');
    const hantar = vi.fn(async () => ({ teks: '{}', sumber: 'IN_CLOUD' as const }));
    setKilangUjian(async () => ({ model: 'model-ujian', hantar }));
    const { rerender } = render(
      <PembekalI18n>
        <PanelRakamanUjian kelasId={kelas.id} tawar tempat="ulasan" sumber={fail(rakaman)} />
      </PembekalI18n>,
    );
    fireEvent.click(await screen.findByRole('button', { name: /Play the recorded run|Main larian rakaman/ }));
    await waitFor(async () => expect(await db.ulasan.count()).toBe(3));
    const kit = (await db.kit.toArray())[0]!;
    rerender(
      <PembekalI18n>
        <PanelRakamanUjian kelasId={kelas.id} kit={kit} tawar tempat="ulasan" sumber={fail(rakaman)} />
      </PembekalI18n>,
    );
    fireEvent.click(await screen.findByRole('button', { name: /Run live instead|Jalankan secara langsung/ }));
    await waitFor(() => expect(hantar).toHaveBeenCalledTimes(1));
  });

  it('J35: kit date and draft date are shown separately, offer and active panel, EN + BM', async () => {
    const r2: Rakaman = { ...rakaman, kit: { ...rakaman.kit, tarikh: '2026-11-25' }, nano: { ...rakaman.nano, tarikh: '2026-11-26' } };
    for (const [b, kit, draf] of [['en', '25 Nov 2026', '26 Nov 2026'], ['ms', '25 Nov 2026', '26 Nov 2026']] as const) {
      localStorage.setItem('ulas.bahasa', b);
      const a = lukis({ kelasId: kelas.id, tawar: true, tempat: 'ulasan', cari: fail(r2) });
      const tawar = await screen.findByText((_, el) => el?.tagName === 'P' && /Kit: (cloud|awan)/.test(el.textContent ?? ''));
      expect(tawar.textContent).toMatch(new RegExp(`Kit: (cloud, recorded|awan, dirakam) ${kit}\\. (Drafts|Draf): .*(recorded|dirakam) ${draf}`));
      a.unmount();
      const kitR = { kelasId: kelas.id, sumber: 'IN_CLOUD', rakaman: { tarikh: '2026-11-25', prompt_sama: true } } as unknown as Kit;
      const c = lukis({ kelasId: kelas.id, kit: kitR, tawar: true, tempat: 'kit', cari: fail(r2) });
      const aktif = await screen.findByText((_, el) => el?.tagName === 'P' && /Kit: (cloud|awan)/.test(el.textContent ?? ''));
      expect(aktif.textContent).toContain(kit);
      expect(aktif.textContent).toMatch(new RegExp(`(recorded|dirakam) ${draf} (in|dalam) Chrome`));
      c.unmount();
    }
  });

  it('tiada rakaman, atau Nano ada (tawar palsu): tiada butang', async () => {
    const a = lukis({ kelasId: 'tiada-rakaman', tawar: true, tempat: 'ulasan' });
    await new Promise((r) => setTimeout(r, 50));
    expect(a.container.textContent).toBe('');
    a.unmount();
    const b = render(
      <PembekalI18n>
        <PanelRakamanUjian kelasId={kelas.id} tawar={false} tempat="kit" sumber={fail(rakaman)} />
      </PembekalI18n>,
    );
    await new Promise((r) => setTimeout(r, 50));
    expect(b.container.textContent).toBe('');
  });

  it('teks butang dan label wujud dalam BM + EN', () => {
    for (const k of ['rakaman.main', 'rakaman.langsung', 'kit.sumber.rakaman', 'ulasan.sumber.rakaman'] as const) {
      expect(en[k]).toBeTruthy();
      expect(ms[k]).toBeTruthy();
    }
    expect(en['rakaman.main']).toBe('Play the recorded run');
    expect(en['rakaman.langsung']).toBe('Run live instead');
  });
});

/** Panel dengan sumber rakaman disuntik (fail `data/rakaman/` sebenar tiba dalam J3h). */
function PanelRakamanUjian({ sumber, ...p }: Parameters<typeof PanelRakaman>[0] & { sumber: () => Promise<Rakaman | null> }) {
  return <PanelRakaman {...p} cari={sumber} />;
}

describe('J11: pemerhatian dalam rakaman', () => {
  const denganPemerhatian = (hasil: { muridId: string; teks: string }[]): Rakaman =>
    SkemaRakaman.parse({ ...fixture, pemerhatian: { tarikh: '2026-11-21', versi_chrome: '143.0.7499.40', model: 'Gemini Nano', bendera_chrome: [],
      versi_prompt: 'abc', hasil: hasil.map((h) => ({ ...h, masa_ms: 5000 })) } });

  it('jawapan mentah dihurai dengan kod SEMASA: kod sah = ayat pemerhatian BM + EN; bukan skema = bendera; rakaman lama tanpa medan = tiada', async () => {
    const r = denganPemerhatian([
      { muridId: 'kr-m1', teks: '{"pemerhatian":["confident"]}' },
      { muridId: 'kr-m2', teks: '{"pemerhatian":["kod_dibuang"]}' },
    ]);
    const h = await mainRakaman(kelas.id, r);
    if (h.status !== 'siap') throw new Error(h.status);
    const u = new Map(h.ulasan.map((x) => [x.muridId, x]));
    expect(u.get('kr-m1')!.pilihan.pemerhatian).toEqual(['confident']);
    expect(u.get('kr-m1')!.teks.ms).toContain(h.kit.pemerhatian!.confident!.ms.replace('{nama}', 'Aisyah'));
    expect(u.get('kr-m2')!.pilihan.pemerhatian).toBeUndefined();
    expect(u.get('kr-m2')!.bendera.map((b) => b.kod)).toContain('pemerhatian_gagal');
    expect(u.get('kr-m3')!.bendera.map((b) => b.kod)).not.toContain('pemerhatian_gagal');
    const lama = await mainRakaman(kelas.id, rakaman);
    if (lama.status !== 'siap') throw new Error(lama.status);
    expect(lama.ulasan.every((x) => !x.pilihan.pemerhatian)).toBe(true);
    // J19: a recorded code the note's words do not support is dropped in replay too, with the information flag.
    const tanpaBukti = await mainRakaman(kelas.id, denganPemerhatian([{ muridId: 'kr-m1', teks: '{"pemerhatian":["reads_widely"]}' }]));
    if (tanpaBukti.status !== 'siap') throw new Error(tanpaBukti.status);
    const m1 = tanpaBukti.ulasan.find((x) => x.muridId === 'kr-m1')!;
    expect(m1.pilihan.pemerhatian).toBeUndefined();
    expect(m1.bendera.find((b) => b.kod === 'nota_tidak_dipakai')?.tahap).toBe('maklumat');
  });

  it('D68: kit rakaman sebelum J11 (tiada ayat pemerhatian) = ayat templat dan panel menyebutnya; kit dengan ayat awan = tiada nota', async () => {
    localStorage.setItem('ulas.bahasa', 'en');
    const lama = await mainRakaman(kelas.id, rakaman);
    if (lama.status !== 'siap') throw new Error(lama.status);
    expect(lama.kit.rakaman?.pemerhatian_templat).toBe(true);
    expect(lama.kit.pemerhatian).toEqual(kitLalai.pemerhatian);
    render(
      <PembekalI18n>
        <PanelRakaman kelasId={kelas.id} kit={lama.kit} tawar tempat="kit" cari={async () => rakaman} />
      </PembekalI18n>,
    );
    expect(await screen.findByText(en['rakaman.pemerhatian_templat'])).toBeTruthy();
    cleanup();
    const ayat = { kod: 'confident', ms: '{nama} yakin ketika menjawab di dalam kelas.', en: '{nama} answers with confidence in class.' };
    const teks = JSON.stringify({ ...JSON.parse(rakaman.kit.teks), pemerhatian: [ayat] });
    const baru = await mainRakaman(kelas.id, { ...rakaman, kit: { ...rakaman.kit, teks } });
    if (baru.status !== 'siap') throw new Error(baru.status);
    expect(baru.kit.rakaman).toEqual({ tarikh: '2026-11-21', prompt_sama: false, templat_band: ['TP3', 'TP4'] });
    expect(baru.kit.pemerhatian?.confident).toEqual({ ms: ayat.ms, en: ayat.en });
    render(
      <PembekalI18n>
        <PanelRakaman kelasId={kelas.id} kit={baru.kit} tawar tempat="kit" cari={async () => rakaman} />
      </PembekalI18n>,
    );
    await screen.findByText(en['rakaman.prompt_lama']);
    expect(screen.queryByText(en['rakaman.pemerhatian_templat'])).toBeNull();
  });

  it('skema ketat: keputusan (kod yang sudah dihurai) tidak boleh dirakam', () => {
    const r = structuredClone(denganPemerhatian([{ muridId: 'kr-m1', teks: '{}' }])) as unknown as { pemerhatian: { hasil: Record<string, unknown>[] } };
    r.pemerhatian.hasil[0]!.kod = ['confident'];
    expect(SkemaRakaman.safeParse(r).success).toBe(false);
  });
});
