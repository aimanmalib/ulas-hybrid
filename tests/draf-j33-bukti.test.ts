// J33 (d): the STORED Gemini Nano drafts of 25 Nov 2026 re-checked with the rules of this commit, with no new Nano run.
// Sets: the J26 measurement drafts (docs/bukti/j9/peranti-lalai and peranti-gemma4, draf.jsonl, replayed on the committed recorded kit
// exactly as e2e/nano/ukurSemua.ts did, through pengukur.semakDraf) and the English sample-class recording (data/rakaman/, replayed with
// its teacher-note readings through mainRakaman, as the app's recorded panel does). Writes docs/bukti/j33/ringkasan.json with
// `bash scripts/ukur-semua.sh draf` (TULIS_BUKTI=1); without it the file must match. J34 runs the same command again.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import contohEn from '../data/contoh/kelas-4-amanah-english.json';
import { muatContoh } from '../src/kelas/repo';
import { mainRakaman } from '../src/rakaman/main';
import { semakDraf } from '../src/rakaman/pengukur';
import type { DrafRekod, SesiRakam } from '../src/rakaman/perakam';
import { SkemaRakaman, type Rakaman } from '../src/rakaman/skema';

const CONTOH = 'kelas-4-amanah-english';
const FAIL_RAKAMAN = 'data/rakaman/kelas-4-amanah.json';
/** EN recording replay before J33: docs/bukti/j20b/ringkasan.json at commit b1431a3 (the file is rewritten by this commit's code). */
const RAKAMAN_SEBELUM = { lulus: 24, sumber: 'docs/bukti/j20b/ringkasan.json at b1431a3' };
const nama = new Map((contohEn as { murid: { id: string; nama: string }[] }).murid.map((m) => [m.id, m.nama]));

type Ditolak = { muridId: string; nama: string; sebab_en: string[] };
const TIADA_DRAF = 'no stored draft (the model returned no draft for this pupil in that run)';
const sebabSahaja = (s: string[]) => (s.length === 0 ? [TIADA_DRAF] : s).map((x) => x.replace(/^The on-device EN draft was not used \((.*)\)\. The EN text comes from the kit phrase bank\.$/, '$1'));

async function setJ9(label: string) {
  const folder = `docs/bukti/j9/peranti-${label}`;
  const draf = readFileSync(`${folder}/draf.jsonl`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as DrafRekod);
  const sebelum = JSON.parse(readFileSync(`${folder}/pengesah.json`, 'utf8')) as { murid: number; lulus: number };
  const r = SkemaRakaman.parse(JSON.parse(readFileSync(FAIL_RAKAMAN, 'utf8')));
  const kelas = await muatContoh(CONTOH);
  const h = await semakDraf({ kelas, versi_prompt: r.versi_prompt } as unknown as SesiRakam, r.kit, draf);
  const ditolak: Ditolak[] = h.ditolak.map((d) => ({ muridId: d.muridId, nama: nama.get(d.muridId) ?? '', sebab_en: sebabSahaja(d.sebab_en) }));
  return { lulus: h.lulus, jumlah: h.murid, draf_tersimpan: draf.length, sebelum: sebelum.lulus, sumber: `${folder}/draf.jsonl`, ditolak };
}

async function setRakaman() {
  const r: Rakaman = SkemaRakaman.parse(JSON.parse(readFileSync(FAIL_RAKAMAN, 'utf8')));
  await muatContoh(CONTOH);
  const h = await mainRakaman(r.kelas, r);
  if (h.status !== 'siap') throw new Error(h.status);
  const ditolak: Ditolak[] = h.ulasan
    .filter((u) => u.sumber !== 'ON_DEVICE')
    .map((u) => ({ muridId: u.muridId, nama: nama.get(u.muridId) ?? '', sebab_en: sebabSahaja(u.bendera.filter((b) => b.kod === 'draf_ditolak' || b.kod === 'peranti_gagal').map((b) => b.mesej_en)) }));
  return { lulus: h.ulasan.length - ditolak.length, jumlah: h.ulasan.length, tarikh_draf: r.tarikh_draf, sebelum: RAKAMAN_SEBELUM.lulus, sumber: FAIL_RAKAMAN, sebelum_sumber: RAKAMAN_SEBELUM.sumber, ditolak };
}

describe('J33 (d): stored 25 Nov drafts re-checked with the current rules', () => {
  it('summary matches docs/bukti/j33/ringkasan.json', async () => {
    const ringkasan = {
      keterangan:
        'J33: stored Gemini Nano drafts of 25 Nov 2026 re-checked with the validator and draft rules of this commit; no new Nano run. lulus = drafts kept as the English comment; ditolak = pupils whose English comment now comes from the kit phrase bank, with the reason. sebelum = kept before J33.',
      perintah: 'bash scripts/ukur-semua.sh draf',
      lalai: await setJ9('lalai'),
      bendera: await setJ9('gemma4'),
      rakaman_en: await setRakaman(),
    };
    for (const s of [ringkasan.lalai, ringkasan.bendera, ringkasan.rakaman_en]) {
      expect(s.jumlah).toBe(30);
      expect(s.lulus + s.ditolak.length).toBe(s.jumlah);
      expect(s.lulus).toBeLessThanOrEqual(s.sebelum);
    }
    const fail = 'docs/bukti/j33/ringkasan.json';
    if (process.env.TULIS_BUKTI === '1') {
      mkdirSync('docs/bukti/j33', { recursive: true });
      writeFileSync(fail, `${JSON.stringify(ringkasan, null, 1)}\n`);
    }
    expect(JSON.parse(readFileSync(fail, 'utf8'))).toEqual(ringkasan);
  }, 60_000);
});
