// J49 (D115): fifth pass of `frasa_dilarang`. The 26 Nov recorded kit (data/rakaman/kelas-4-amanah.json, the run judges without Gemini
// Nano play) still gave TP4 pupils phrases a Year 3 mark cannot show, and three template comments in the recorded run said "very mature".
// The phrases below are copied from that kit as test text. Replayed with the new patterns, the recorded run shows none of them and keeps
// the same number of Gemini Nano drafts (19 of 30 English, 8 of 30 Malay), because the patterns only change kit phrases and the template
// rows built from them. Mutant check: removing the J49 line from `config/kit.json` turns the replay test red.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { muatContoh } from '../src/kelas/repo';
import { kitConfig, kitLalai, padanDilarang } from '../src/kit/config';
import { mainRakaman } from '../src/rakaman/main';
import { SkemaRakaman } from '../src/rakaman/skema';

/** TP4 and TP6 cells of the 26 Nov recorded kit, English and Malay as the cloud wrote them. */
const PETIKAN = [
  '{nama} consistently shows outstanding and stable performance in all tests.',
  'Reading shows very mature and detailed text interpretation skills.',
  'Writing reflects perfection in spelling aspects and sentence structures.',
  'Participate in speech contests or school-level event hosting.',
  'Study various writing styles of world-renowned authors deeply.',
  '{nama} sentiasa menunjukkan prestasi luar biasa dan konsisten dalam semua ujian.',
  'Bacaan menunjukkan kemahiran tafsiran teks yang sangat matang dan terperinci.',
  'Penulisan mencerminkan kesempurnaan dalam aspek ejaan dan struktur ayat.',
  'Sertai pertandingan pidato atau pengacaraan majlis peringkat sekolah.',
  'Kaji pelbagai gaya penulisan penulis tersohor dunia secara mendalam.',
];
const POLA_J49 = [
  'perfection', 'very mature', 'outstanding and stable', 'in all tests', 'speech contest', 'event hosting', 'world-renowned',
  'dalam semua ujian', 'pertandingan pidato', 'tersohor dunia',
];
/** What the replay must no longer display anywhere (EN + BM), including the two Malay twins that were already blocked. */
const DIPAPAR = [...POLA_J49, 'sangat matang', 'pengacaraan majlis'];

const contoh = new Map(
  readdirSync('data/contoh')
    .filter((f) => f.endsWith('.json'))
    .map((f) => [JSON.parse(readFileSync(`data/contoh/${f}`, 'utf8')).kelas.id as string, f.replace(/\.json$/, '')]),
);
const j35 = JSON.parse(readFileSync('docs/bukti/j35/ringkasan.json', 'utf8')) as { rakaman_baharu: Record<string, { dikekalkan: number }> };

describe('J49: fifth pass of frasa_dilarang (TP4 phrases of the 26 Nov recorded kit)', () => {
  it.each(PETIKAN)('quoted "%s" matches a pattern', (f) => {
    expect(padanDilarang(f)).not.toBeNull();
  });

  it.each(POLA_J49)('pattern "%s" is in config', (p) => {
    expect(kitConfig.frasa_dilarang).toContain(p);
  });

  it('no built-in template phrase uses a J49 pattern', () => {
    const lalai = JSON.stringify(kitLalai).toLocaleLowerCase();
    expect(POLA_J49.filter((p) => lalai.includes(p))).toEqual([]);
  });

  it('recorded run: none of the phrases is displayed, and the kept Gemini Nano drafts are unchanged', async () => {
    for (const f of readdirSync('data/rakaman').filter((x) => x.endsWith('.json')).sort()) {
      const r = SkemaRakaman.parse(JSON.parse(readFileSync(`data/rakaman/${f}`, 'utf8')));
      await muatContoh(contoh.get(r.kelas)!);
      const h = await mainRakaman(r.kelas, r);
      expect(h.status, f).toBe('siap');
      if (h.status !== 'siap') continue;
      const dipapar = h.ulasan.flatMap((u) => DIPAPAR.filter((p) => `${u.teks.en} ${u.teks.ms}`.toLocaleLowerCase().includes(p)));
      expect(dipapar, f).toEqual([]);
      expect(h.ulasan.filter((u) => u.sumber === 'ON_DEVICE').length, f).toBe(j35.rakaman_baharu[r.kelas]!.dikekalkan);
    }
  }, 120_000);
});
