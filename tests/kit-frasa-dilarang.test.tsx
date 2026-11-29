// J20 (jury round 2, PRAHANTAR §5 J20): kit phrases may state only what the marks show. The seven phrases below come from the kit
// recorded on 17 Nov (`tests/fixtures/rakaman-20261117/`). Each one is replaced by a template phrase of the same band and counted; the recorded runs
// replay with zero banned phrases reaching the screen. Mutant check: an empty `frasa_dilarang` in `config/kit.json` turns this file red.
import { readFileSync, readdirSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/app/App';
import { PembekalI18n } from '../src/i18n';
import en from '../src/i18n/en.json';
import ms from '../src/i18n/ms.json';
import { db } from '../src/kelas/db';
import { muatContoh } from '../src/kelas/repo';
import type { Kelas, Kit } from '../src/kelas/skema';
import { kitConfig, kitLalai, padanDilarang } from '../src/kit/config';
import type { KitAwan } from '../src/kit/skema';
import { binaKit } from '../src/kit/templat';
import { sahkanUbah } from '../src/kit/ubahFrasa';
import { mainRakaman } from '../src/rakaman/main';
import { SkemaRakaman } from '../src/rakaman/skema';

// J20b (D90): data/rakaman/ was recorded again on 25 Nov; the 17 Nov recordings these regression phrases were quoted from are frozen here.
const REKOD_17NOV = 'tests/fixtures/rakaman-20261117';

const TUJUH = [
  'holds the writing tool in the correct way',
  'tries to recognize basic alphabet letters',
  'speaks with fluency comparable to native speakers',
  'delivers authoritative speeches with perfect fluency',
  'serves as a role model to peers',
  'menjadi teladan kepada rakan sebaya',
  'Act as master of ceremonies for official school programs',
];
// J22: the Malay twins of the same recorded phrases (the English one was replaced, the Malay one still reached the screen).
const KEMBAR_MS = [
  '{nama} memegang alat tulis dengan cara yang betul.',
  'Latih menulis huruf abjad pada buku petak selama sepuluh minit setiap hari.',
  '{nama} menyampaikan pidato berwibawa dengan kefasihan yang sempurna.',
  'Bertindak sebagai pengerusi majlis untuk program rasmi sekolah.',
];
const DIWAJIBKAN = ['writing tool', 'alphabet letters', 'native speaker', 'authoritative', 'perfect fluency', 'role model', 'teladan', 'rakan sebaya', 'master of ceremonies', 'official school program'];

const kelas: Pick<Kelas, 'id' | 'komponen'> = {
  id: 'kelas-j20',
  komponen: [
    { kod: 'SPK', nama: 'Speaking', min: 0, maks: 100 },
    { kod: 'WRT', nama: 'Writing', min: 0, maks: 100 },
  ],
};
// J40: next steps of the bands in `langkah_templat_band` always come from the built-in kit, so the cloud cells of this test sit in the
// highest band whose cells still come from the cloud.
const tinggi = kitConfig.band.filter((b) => !kitConfig.langkah_templat_band.includes(b.kod)).at(-1)!.kod;
const hadir = { baik: { ms: 'Kehadiran baik.', en: 'Good attendance.' }, sederhana: { ms: 'Sederhana.', en: 'Moderate.' }, rendah: { ms: 'Rendah.', en: 'Low.' } };

/** Cloud kit whose top band carries the seven recorded phrases (EN cells; the Malay one in a Malay cell). */
function kitTujuh(): KitAwan {
  return {
    frasa: [
      {
        band: tinggi,
        pembuka: { ms: ['{nama} menguasai kandungan dengan baik.', `{nama} ${TUJUH[5]}.`], en: [`{nama} ${TUJUH[2]}.`, '{nama} shows strong mastery.'] },
        kekuatan: [
          { komponen: 'SPK', ms: ['Pertuturan ialah kekuatan.'], en: [`{nama} ${TUJUH[3]}.`, `{nama} ${TUJUH[4]}.`] },
          { komponen: 'WRT', ms: ['Penulisan ialah kekuatan.'], en: [`{nama} ${TUJUH[0]}.`, `{nama} ${TUJUH[1]}.`] },
        ],
        langkah: [{ komponen: 'SPK', ms: ['Berlatih bercakap.'], en: [`${TUJUH[6]}.`, 'Practise speaking aloud at home.'] }],
        kehadiran: hadir,
      },
    ],
    larangan: [],
  };
}

const semuaTeks = (k: Kit): string[] => [
  ...Object.values(k.frasa).flatMap((b) => [
    ...b.pembuka.ms, ...b.pembuka.en,
    ...Object.values(b.kekuatan).flatMap((d) => [...d.ms, ...d.en]),
    ...Object.values(b.langkah).flatMap((d) => [...d.ms, ...d.en]),
    ...Object.values(b.kehadiran).flatMap((d) => [d.ms, d.en]),
  ]),
  ...Object.values(k.pemerhatian ?? {}).flatMap((d) => [d.ms, d.en]),
];

beforeEach(async () => {
  window.scrollTo = () => {};
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(cleanup);

describe('J20: frasa_dilarang in config/kit.json', () => {
  it('lists at least the required patterns, lower case', () => {
    expect(kitConfig.frasa_dilarang).toEqual(expect.arrayContaining(DIWAJIBKAN));
    for (const p of kitConfig.frasa_dilarang) expect(p).toBe(p.toLocaleLowerCase());
  });

  it('the Malay twins of the recorded phrases match a pattern', () => {
    expect(KEMBAR_MS.filter((p) => !padanDilarang(p))).toEqual([]);
  });

  it('each of the seven recorded phrases matches a pattern', () => {
    for (const f of TUJUH) expect(padanDilarang(f), f).not.toBeNull();
    expect(padanDilarang('{nama} shows strong mastery in Speaking.')).toBeNull();
  });

  it('the template kit itself holds no banned pattern (a replacement never brings one back)', () => {
    const k = binaKit(kelas, { sumber: 'TEMPLAT', model: 'templat' }, undefined, 'kt');
    expect(semuaTeks(k).filter((x) => padanDilarang(x))).toEqual([]);
    expect(k.diganti).toBeUndefined();
  });
});

describe('J20: binaKit replaces and counts', () => {
  it('replaces all seven phrases with template phrases of the same band and counts 7', () => {
    const k = binaKit(kelas, { sumber: 'IN_CLOUD', model: 'm' }, kitTujuh(), 'k7');
    const teks = semuaTeks(k);
    for (const f of TUJUH) expect(teks.some((x) => x.toLocaleLowerCase().includes(f.toLocaleLowerCase())), f).toBe(false);
    expect(teks.filter((x) => padanDilarang(x))).toEqual([]);
    expect(k.diganti).toBe(7);
    const b = k.frasa[tinggi]!;
    // Allowed phrases stay; the replacement comes from the same band's template.
    expect(b.pembuka.en).toContain('{nama} shows strong mastery.');
    expect(b.pembuka.en.some((x) => kitLalai.pembuka[tinggi]!.en.includes(x))).toBe(true);
    expect(b.pembuka.ms.some((x) => kitLalai.pembuka[tinggi]!.ms.includes(x))).toBe(true);
    expect(b.langkah.SPK!.en).toContain('Practise speaking aloud at home.');
  });

  it('attendance and observation sentences with a banned pattern fall back to the template and are counted', () => {
    const awan = kitTujuh();
    awan.frasa[0]!.kehadiran = { ...hadir, baik: { ms: 'Hadir setiap hari, menjadi teladan.', en: 'Attends every day.' } };
    const kod = Object.keys(kitLalai.pemerhatian)[0]!;
    awan.pemerhatian = [{ kod, ms: '{nama} rajin.', en: '{nama} is a role model in class.' }];
    const k = binaKit(kelas, { sumber: 'IN_CLOUD', model: 'm' }, awan, 'k9');
    expect(k.frasa[tinggi]!.kehadiran.baik).toEqual(kitLalai.kehadiran.baik);
    expect(k.frasa[tinggi]!.kehadiran.rendah).toEqual(hadir.rendah);
    expect(k.pemerhatian![kod]).toEqual(kitLalai.pemerhatian[kod]);
    expect(k.diganti).toBe(9);
  });

  it('on-device fallback kit (Malay from template) counts only the English phrases it keeps', () => {
    const k = binaKit(kelas, { sumber: 'ON_DEVICE', model: 'n' }, kitTujuh(), 'kp', true);
    expect(k.diganti).toBe(6);
    expect(semuaTeks(k).filter((x) => padanDilarang(x))).toEqual([]);
  });

  it('a phrase rewrite may not add a banned pattern', () => {
    expect(sahkanUbah('{nama} reads well.', '{nama} is a role model when reading.', [])).toEqual({ sebab: 'larangan' });
  });
});

describe('J20: kit screen shows the count', () => {
  it('"n phrases replaced" in Malay (default) with the count', async () => {
    const k = binaKit(kelas, { sumber: 'IN_CLOUD', model: 'm' }, kitTujuh(), 'kskrin');
    await db.kelas.put({ ...kelas, nama: 'J20', subjek: 'English', tahap: 'Year 4', penggal: 'Term 2', topik: 'Talk', nada: 'mesra', bahasa: 'both', panjang: 'pendek', kitId: k.id, dicipta: 1, dikemaskini: 1 } as Kelas);
    await db.kit.put(k);
    window.history.replaceState(null, '', `/kelas/${kelas.id}/kit`);
    render(
      <PembekalI18n>
        <App />
      </PembekalI18n>,
    );
    const p = await screen.findByText(ms['kit.diganti'].replace('{n}', '7'), {}, { timeout: 5000 });
    expect(p.getAttribute('data-kit-diganti')).toBe('7');
    expect(en['kit.diganti.satu']).toContain('{n}');
  });
});

describe('J20: recorded runs replay with no banned phrase on screen', () => {
  const contoh = new Map(
    readdirSync('data/contoh')
      .filter((f) => f.endsWith('.json'))
      .map((f) => [JSON.parse(readFileSync(`data/contoh/${f}`, 'utf8')).kelas.id as string, f.replace(/\.json$/, '')]),
  );
  const fail = readdirSync(REKOD_17NOV).filter((f) => f.endsWith('.json'));

  it('there are recordings that contain the recorded phrases (the test is not empty)', () => {
    const mentah = fail.map((f) => readFileSync(`${REKOD_17NOV}/${f}`, 'utf8')).join('\n');
    expect(fail.length).toBeGreaterThan(0);
    expect(TUJUH.filter((p) => mentah.toLowerCase().includes(p.toLowerCase())).length).toBeGreaterThan(0);
  });

  it.each(fail)('%s: kit and every comment free of frasa_dilarang', async (f) => {
    const r = SkemaRakaman.parse(JSON.parse(readFileSync(`${REKOD_17NOV}/${f}`, 'utf8')));
    const nama = contoh.get(r.kelas);
    expect(nama, r.kelas).toBeDefined();
    await muatContoh(nama!);
    const h = await mainRakaman(r.kelas, r);
    if (h.status !== 'siap') throw new Error(h.status);
    expect(semuaTeks(h.kit).filter((x) => padanDilarang(x))).toEqual([]);
    expect(h.kit.diganti).toBeGreaterThan(0);
    const bocor = h.ulasan.flatMap((u) => [u.teks.ms, u.teks.en]).filter((x) => padanDilarang(x));
    expect(bocor).toEqual([]);
    expect(h.ulasan.length).toBeGreaterThan(0);
  });
});
