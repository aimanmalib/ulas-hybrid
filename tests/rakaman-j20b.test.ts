// J20b (D90): the two sample-class recordings in data/rakaman/ were recorded again in full on or after 25 Nov: a real cloud kit from
// unmodified Google Chrome (kit prompt J20, phrase filter J25 applied on replay), 30 Gemini Nano drafts and the teacher-note readings
// (Nano prompt J26). Replayed with today's code their Nano prompt must be today's minus the one D141 line (the kit prompt changed in J34
// and D141), carry cloud sentences for teacher notes (no template note), show no banned kit phrase, and match docs/bukti/j20b/ringkasan.json, written with
// `TULIS_BUKTI=1 pnpm vitest run tests/rakaman-j20b.test.ts`. The 17 Nov recordings stay frozen in tests/fixtures/rakaman-20261117/.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { db } from '../src/kelas/db';
import { muatContoh } from '../src/kelas/repo';
import { padanDilarang } from '../src/kit/config';
import { mainRakaman } from '../src/rakaman/main';
import { SkemaRakaman } from '../src/rakaman/skema';
import { cincang, versiPrompt } from '../src/rakaman/versi';
import { ulasanConfig } from '../src/ulasan/config';
import { promptSistem } from '../src/ulasan/prompt';

const FOLDER = 'data/rakaman';
const TARIKH_MIN = '2026-11-25';

describe('J20b: full re-recording of both sample classes', () => {
  const contoh = new Map(
    readdirSync('data/contoh')
      .filter((f) => f.endsWith('.json'))
      .map((f) => [JSON.parse(readFileSync(`data/contoh/${f}`, 'utf8')).kelas.id as string, f.replace(/\.json$/, '')]),
  );
  const fail = readdirSync(FOLDER).filter((f) => f.endsWith('.json')).sort();

  it('every recording carries tarikh_kit, tarikh_draf (>= 25 Nov) and versi_chrome at top level, equal to the nested values', () => {
    expect(fail.length).toBe(contoh.size);
    for (const f of fail) {
      const r = SkemaRakaman.parse(JSON.parse(readFileSync(`${FOLDER}/${f}`, 'utf8')));
      expect(r.tarikh_kit! >= TARIKH_MIN && r.tarikh_draf! >= TARIKH_MIN, f).toBe(true);
      expect([r.tarikh_kit, r.tarikh_draf, r.versi_chrome], f).toEqual([r.kit.tarikh, r.nano.tarikh, r.nano.versi_chrome]);
      expect(r.pemerhatian?.hasil.length, f).toBeGreaterThan(0);
    }
  });

  it('a top-level date that disagrees with the nested one is rejected', () => {
    const r = JSON.parse(readFileSync(`${FOLDER}/${fail[0]}`, 'utf8'));
    expect(SkemaRakaman.safeParse({ ...r, tarikh_kit: '2000-01-01' }).success).toBe(false);
    expect(SkemaRakaman.safeParse({ ...r, tarikh_draf: '2000-01-01' }).success).toBe(false);
  });

  it('replay: today\'s prompts, cloud note sentences, no banned phrase; summary matches docs/bukti/j20b/ringkasan.json', async () => {
    const kelas: Record<string, Record<string, unknown>> = {};
    for (const f of fail) {
      const r = SkemaRakaman.parse(JSON.parse(readFileSync(`${FOLDER}/${f}`, 'utf8')));
      await muatContoh(contoh.get(r.kelas)!);
      const h = await mainRakaman(r.kelas, r);
      if (h.status !== 'siap') throw new Error(`${f}: ${h.status}`);
      // J34 changed the kit prompt after this kit was recorded: the Nano prompt must still be today's, and the screen states the
      // older kit prompt (rakaman.prompt_lama). prompt_sama is pinned in the summary below; re-recording the kit flips it.
      const kelasDb = (await db.kelas.get(r.kelas))!;
      const v = versiPrompt(kelasDb, h.kit);
      // D141 added one line (config `arahan_ibu_bapa.peranti_bahasa_mudah`) to the Nano prompt after this recording: without that line
      // today's Nano prompt is exactly the recorded one. Both prompts changed, so prompt_sama is false (pinned in the summary too).
      const tanpaD141 = { ...ulasanConfig, arahan_ibu_bapa: { ...ulasanConfig.arahan_ibu_bapa, peranti_bahasa_mudah: '' } };
      expect(cincang(promptSistem(kelasDb, h.kit, tanpaD141)), f).toBe(r.versi_prompt.ulasan);
      expect(v.ulasan, f).not.toBe(r.versi_prompt.ulasan);
      expect(h.prompt_sama, f).toBe(false);
      expect(h.kit.rakaman?.pemerhatian_templat, f).toBeUndefined();
      expect(h.ulasan.flatMap((u) => [u.teks.en, u.teks.ms]).filter((x) => padanDilarang(x)), f).toEqual([]);
      kelas[r.kelas] = {
        tarikh_kit: r.tarikh_kit,
        tarikh_draf: r.tarikh_draf,
        versi_chrome: r.versi_chrome,
        model_kit: r.kit.model,
        model_draf: r.nano.model,
        bendera_chrome: r.nano.bendera_chrome,
        ulasan: h.ulasan.length,
        peranti: h.ulasan.filter((u) => u.sumber === 'ON_DEVICE').length,
        templat: h.ulasan.filter((u) => u.sumber !== 'ON_DEVICE').length,
        nota_dibaca: r.pemerhatian?.hasil.length ?? 0,
        kit_diganti: h.kit.diganti ?? 0,
        prompt_sama: h.prompt_sama,
      };
    }
    const ringkasan = {
      keterangan:
        'J20b: data/rakaman/ replayed through mainRakaman with the code of this commit. peranti = comments whose text is the recorded Gemini Nano draft; templat = comments built from kit phrases after the validator rejected the draft (shown as "Template"); kit_diganti = kit phrases replaced by template phrases of the same band (frasa_dilarang); prompt_sama = false when the kit prompt changed after recording (the screen says so).',
      kelas,
    };
    const failBukti = 'docs/bukti/j20b/ringkasan.json';
    if (process.env.TULIS_BUKTI === '1') writeFileSync(failBukti, `${JSON.stringify(ringkasan, null, 1)}\n`);
    expect(JSON.parse(readFileSync(failBukti, 'utf8'))).toEqual(ringkasan);
  });
});
