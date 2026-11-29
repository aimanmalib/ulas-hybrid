// J35: the device part of both sample-class recordings (data/rakaman/) was recorded again with no cloud call: the 25 Nov cloud kit kept
// as recorded (built again by today's binaKit filter, J34), new Gemini Nano drafts and teacher-note readings from unmodified Chrome with the
// J33 draft code (`deploy/chrome/rakam.sh KIT_SEDIA=1 BENDERA=`). Replayed with today's code, as the app's recorded panel does:
// - no displayed comment (EN or BM) matches a banned kit pattern (frasa_dilarang, J33 + J34), and no kept Nano draft carries the J33
//   draft defects ("The student"/"This student" opener, second person, progress over the year);
// - every pupil in the low-attendance category carries the kit attendance sentence in BM AND in EN;
// - the run itself sent nothing off the machine (docs/bukti/j35/larian.json, copied from the container's ringkasan.json files).
// The 26 Nov recording itself is kept in docs/bukti/j35/rakaman-20261126/ and the 25 Nov one in docs/bukti/j35/rakaman-20261125/.
// D109 (replaces the absolute threshold of D102): data/rakaman/ holds the recording whose English class keeps MORE Nano drafts when both
// are replayed with the code of this commit; a tie keeps the 25 Nov one (undur). All three sets are replayed and recorded here.
// Writes docs/bukti/j35/ringkasan.json with `TULIS_BUKTI=1 pnpm vitest run tests/rakaman-j35.test.ts`; without it the file must match.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { db } from '../src/kelas/db';
import { ikutNama } from '../src/kelas/guna';
import { muatContoh } from '../src/kelas/repo';
import { padanDilarang } from '../src/kit/config';
import { mainRakaman } from '../src/rakaman/main';
import { SkemaRakaman } from '../src/rakaman/skema';
import { kiraPilihan } from '../src/templat/pilihan';

const FOLDER = 'data/rakaman';
const BAHARU = 'docs/bukti/j35/rakaman-20261126';
const LAMA = 'docs/bukti/j35/rakaman-20261125';
/** J33 draft defects (D100) quoted as text; the validator rejects them, so a kept draft showing one is a regression. */
const CACAT_J33 = [/(^|[.!?]\s+)(The|This) student\b/, /\byou(r|rs|rself)?\b/i, /\b(throughout the year|all year|over the year|consistently achieving)\b/i];
const potongan = (ayat: string) => ayat.split('{nama}').map((s) => s.trim()).sort((a, b) => b.length - a.length)[0] ?? '';

const larian = JSON.parse(readFileSync('docs/bukti/j35/larian.json', 'utf8')) as {
  draf: { kanari_jumpa: unknown[]; hos: string[]; tarikh: string };
  pemerhatian: { hos_bukan_localhost: string[] };
};

describe('J35: device part of both sample-class recordings recorded again on the 25 Nov kit', () => {
  const contoh = new Map(
    readdirSync('data/contoh')
      .filter((f) => f.endsWith('.json'))
      .map((f) => [JSON.parse(readFileSync(`data/contoh/${f}`, 'utf8')).kelas.id as string, f.replace(/\.json$/, '')]),
  );
  const namaEn = (JSON.parse(readFileSync('config/kelas.json', 'utf8')) as { contoh_ikut_bahasa: { en: string } }).contoh_ikut_bahasa.en;
  const idEn = JSON.parse(readFileSync(`data/contoh/${namaEn}.json`, 'utf8')).kelas.id as string;

  async function mainFolder(folder: string) {
    const kelas: Record<string, Record<string, unknown> & { padanan_corak: unknown[]; amaran_kehadiran_hilang_en: string[]; dikekalkan: number; tarikh_draf?: string }> = {};
    for (const f of readdirSync(folder).filter((x) => x.endsWith('.json')).sort()) {
      const r = SkemaRakaman.parse(JSON.parse(readFileSync(`${folder}/${f}`, 'utf8')));
      const k = await muatContoh(contoh.get(r.kelas)!);
      const h = await mainRakaman(r.kelas, r);
      if (h.status !== 'siap') throw new Error(`${folder}/${f}: ${h.status}`);
      const murid = new Map((await db.murid.where('kelasId').equals(r.kelas).toArray()).sort(ikutNama).map((m) => [m.id, m]));
      const padanan: { murid: string; bahasa: string; corak: string }[] = [];
      const hilang: string[] = [];
      let rendah = 0;
      for (const u of h.ulasan) {
        const m = murid.get(u.muridId)!;
        for (const b of ['en', 'ms'] as const) {
          const p = padanDilarang(u.teks[b]);
          if (p) padanan.push({ murid: m.nama, bahasa: b, corak: p });
        }
        if (u.sumber === 'ON_DEVICE') for (const c of CACAT_J33) if (c.test(u.teks.en)) padanan.push({ murid: m.nama, bahasa: 'en', corak: c.source });
        const pilihan = kiraPilihan(m, k, h.kit.band);
        if (pilihan?.kehadiran !== 'rendah') continue;
        rendah++;
        const frasa = (h.kit.frasa[pilihan.band] ?? h.kit.frasa[h.kit.band[0]!.kod]!).kehadiran.rendah;
        if (!u.teks.ms.includes(potongan(frasa.ms)) || !u.teks.en.includes(potongan(frasa.en))) hilang.push(m.nama);
      }
      kelas[r.kelas] = {
        tarikh_kit: r.tarikh_kit,
        tarikh_draf: r.tarikh_draf,
        versi_chrome: r.versi_chrome,
        bendera_chrome: r.nano.bendera_chrome,
        model_draf: r.nano.model,
        dikekalkan: h.ulasan.filter((u) => u.sumber === 'ON_DEVICE').length,
        jumlah: h.ulasan.length,
        nota_dibaca: r.pemerhatian?.hasil.length ?? 0,
        padanan_corak: padanan,
        kehadiran_rendah: rendah,
        amaran_kehadiran_hilang_en: hilang,
      };
    }
    return kelas;
  }

  it('replay: no pattern match, low-attendance warning in BM and EN, nothing left the machine, undur rule; matches docs/bukti/j35/ringkasan.json', async () => {
    const baharu = await mainFolder(BAHARU);
    const lama = await mainFolder(LAMA);
    const dipakai = await mainFolder(FOLDER);
    // D109: the shipped recording is the one whose English class keeps more drafts under this commit's code (a tie keeps 25 Nov).
    const undur = baharu[idEn]!.dikekalkan <= lama[idEn]!.dikekalkan;
    for (const [id, v] of Object.entries(dipakai)) expect(v.tarikh_draf, id).toBe(undur ? lama[id]!.tarikh_draf : baharu[id]!.tarikh_draf);
    for (const v of [...Object.values(dipakai), ...Object.values(baharu), ...Object.values(lama)]) {
      expect(v.padanan_corak).toEqual([]);
      expect(v.amaran_kehadiran_hilang_en).toEqual([]);
    }
    const ringkasan = {
      keterangan:
        'J35: recordings replayed through mainRakaman with the code of this commit. rakaman_baharu = the 26 Nov recording (25 Nov cloud kit kept, new Gemini Nano drafts and teacher-note readings, no cloud call), kept in docs/bukti/j35/rakaman-20261126/; kelas = what data/rakaman/ (the app) holds. dikekalkan = comments whose English text is the recorded Gemini Nano draft (out of jumlah); padanan_corak = displayed comments (EN + BM) matching a banned kit pattern, or kept drafts showing a J33 draft defect; amaran_kehadiran_hilang_en = low-attendance pupils whose BM or EN comment lacks the kit attendance sentence; har_kanari = synthetic canary values seen in the recording runs\' network traffic; rakaman_lama = the 25 Nov recording (docs/bukti/j35/rakaman-20261125/); undur = the 26 Nov English class keeps no more drafts than the 25 Nov one under this code, so data/rakaman/ keeps the 25 Nov recording (D109).',
      perintah: 'deploy/chrome/rakam.sh KIT_SEDIA=1 BENDERA=, then SKRIP_NANO=e2e/nano/rakamPemerhatian.ts deploy/chrome/rakam.sh BENDERA= MODEL_NANO="Gemini Nano"',
      har_kanari: larian.draf.kanari_jumpa.length,
      // Totals over both sets (shipped + new recording); the per-class lists are below.
      padanan_corak: [...Object.values(dipakai), ...Object.values(baharu)].reduce((n, v) => n + v.padanan_corak.length, 0),
      amaran_kehadiran_hilang_en: [...Object.values(dipakai), ...Object.values(baharu)].reduce((n, v) => n + v.amaran_kehadiran_hilang_en.length, 0),
      hos_luar: [...larian.draf.hos.filter((x) => !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(x)), ...larian.pemerhatian.hos_bukan_localhost],
      undur,
      sebab_undur: undur ? `the English class keeps ${baharu[idEn]!.dikekalkan} of 30 drafts in the ${larian.draf.tarikh} recording and ${lama[idEn]!.dikekalkan} in the 25 Nov one` : null,
      sebab_pasang: undur ? null : `the English class keeps ${baharu[idEn]!.dikekalkan} of 30 drafts in the ${larian.draf.tarikh} recording and ${lama[idEn]!.dikekalkan} in the 25 Nov one (D109)`,
      tarikh_kit: baharu[idEn]!.tarikh_kit,
      tarikh_draf: larian.draf.tarikh,
      rakaman_baharu: baharu,
      rakaman_lama: lama,
      kelas: dipakai,
    };
    expect(ringkasan.har_kanari).toBe(0);
    expect(ringkasan.hos_luar).toEqual([]);
    const failBukti = 'docs/bukti/j35/ringkasan.json';
    if (process.env.TULIS_BUKTI === '1') writeFileSync(failBukti, `${JSON.stringify(ringkasan, null, 1)}\n`);
    expect(JSON.parse(readFileSync(failBukti, 'utf8'))).toEqual(ringkasan);
  }, 60_000);
});
