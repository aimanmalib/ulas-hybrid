// @vitest-environment node
// J9 (D60): docs/MEASUREMENTS.md is generated from raw files; every number links to evidence; missing measurements are said plainly.
import { describe, expect, it } from 'vitest';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bacaInput, janaUkuran, kiraNota, median, namaModelDari, ringkasJ19, ringkasJ38, type Input, type Peranti } from '../../scripts/tulis-ukuran.ts';

const ringkasan = (o: Partial<Peranti> = {}, draf_ms = [30000, 10000, 20000]): Peranti => ({ draf_ms, pengesah: { murid: 3, lulus: 2, ditolak: 1 },
  ringkasan: { chrome: 'Chrome/1.2.3', baris_arahan: '--enable-features=AIApiFoundationalModel:model_version/v4,X', status_awal: 'available',
    status_akhir: 'available', murid: 3, ralat: [], kit_peranti: { had_s: 90 }, kanari_diuji: 6, kanari_jumpa: [] },
  kit: { siap: 2, jumlah: 3, henti: 'tamat', masa_ms: 90200 },
  templat: [{ murid: 3, masa_ms: 400 }, { murid: 3, masa_ms: 200 }, { murid: 3, masa_ms: 300 }],
  http: 5, hos: ['localhost:8124'], model: 'not exposed', dipasang: [{ komponen: '2025.1.1', asas: 'v3Nano', versi_asas: '2025.01.01' }], muat_turun_s: null, ...o });
const asas = (o: Partial<Input> = {}): Input => ({
  bendera: [{ label: 'lalai', chrome: [], nama: 'Default' }, { label: 'gemma4', chrome: ['gemma4-for-built-in-ai@1'], nama: 'Gemma' }],
  peranti: { lalai: ringkasan(), gemma4: null },
  awan: { url: 'https://u', masa: 't', sumber_kit: 'IN_CLOUD', saat_ke_kit: 36, status_ai_logic: [200], bait_badan_ai_logic: [5221], had_bait: 8192,
    medan_murid_dalam_badan: 0, kanari_dalam_badan: 0 },
  awan20: null, awanLain: [{ fail: 'p3b/kit-hidup.json', status: [200] }, { fail: 'j1/kit-hidup.json', status: [500] }], gpu: null, ...o });

describe('MEASUREMENTS.md generator (J9)', () => {
  it('J28: class summary bytes and request body bytes are two separate rows, the limit sits on the summary', () => {
    const t = janaUkuran(asas({ ringkasan: { had_bait: 8192, kelas: [
      { kelas: 'a', bahasa_contoh: 'en', murid: 30, bait_ringkasan: 466, medan_murid: 0 },
      { kelas: 'b', bahasa_contoh: 'ms', murid: 30, bait_ringkasan: 482, medan_murid: 0 }] } }));
    expect(t).toContain('| Class summary bytes (limit 8192), English sample class of 30 | [466](bukti/j28/ringkasan-bait.json) |');
    expect(t).toContain('| Request body bytes, summary + prompt (t) | [5221](bukti/j9/awan/kit-hidup.json) |');
    expect(t).not.toMatch(/Request body bytes \(limit/);
    expect(t).not.toContain('482');
  });

  it('J32u: one row per date and window, from docs/bukti/j32/hasil.json; absent file = no section', () => {
    const t = janaUkuran(asas({ puncakJ32: { tetingkap: { '2026-11-27 puncak': { n: 6, k: 2, median_s: 23.1, model_menjawab: { m1: 2 },
      http: { m1: { 200: 2, 500: 4 }, m2: { 429: 1 } }, dari: '2026-11-27T17:30:04Z', hingga: '2026-11-27T17:47:00Z' } } } }));
    expect(t).toContain('| 2026-11-27, peak, 17:30 to 17:47 UTC | [6](bukti/j32/cuba.jsonl) | [2](bukti/j32/cuba.jsonl) | [23.1](bukti/j32/cuba.jsonl) | `m1` × 2 |');
    expect(t).toContain('`m1`: 200 × 2, 500 × 4; `m2`: 429 × 1');
    expect(janaUkuran(asas())).not.toContain('Peak window with no earlier calls');
  });

  it('median of even and odd lists', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it('device numbers come from the raw run and link to evidence files', () => {
    const t = janaUkuran(asas());
    expect(t).toContain('[2 of 3](bukti/j9/peranti-lalai/pengesah.json)');
    expect(t).toContain('[20.0 / 30.0](bukti/j9/peranti-lalai/draf.jsonl)');
    expect(t).toContain('`AIApiFoundationalModel:model_version/v4`');
    expect(t).toContain('(stopped: time limit reached)');
    expect(t).toContain('[0.3 s](bukti/j9/peranti-lalai/templat.json) (median of 3 runs');
    expect(t).toContain('not exposed (`chrome://on-device-internals`');
    expect(t).toContain('[`v3Nano` 2025.01.01 (component 2025.1.1)](bukti/j9/peranti-lalai/model-manifest.json)');
    // A flag set without files is reported as not measured, never as numbers.
    expect(t).toMatch(/### Gemma\n\nNot measured: no files in `docs\/bukti\/j9\/peranti-gemma4\/`/);
    expect(t).not.toMatch(/TBD/);
    expect(t).not.toContain('share one Chrome profile'); // only one flag set has files
    // J26 (D89): an equal manifest across flag sets is a shared profile, never a claim that the flags used the same model.
    const sama = janaUkuran(asas({ peranti: { lalai: ringkasan(), gemma4: ringkasan() } }));
    expect(sama).toContain('the manifest does not identify the model each set used');
    expect(sama).not.toMatch(/same installed base model|did not install/);
    const lain = ringkasan({ dipasang: [{ komponen: '2026.1.1', asas: 'v4', versi_asas: '2026.01.01' }] });
    expect(janaUkuran(asas({ peranti: { lalai: ringkasan(), gemma4: lain } }))).not.toContain('share one Chrome profile');
  });

  it('per-draft median comes from unrounded milliseconds (no double rounding)', () => {
    const t = janaUkuran(asas({ peranti: { lalai: ringkasan({}, [23756, 23890]), gemma4: null } }));
    expect(t).toContain('[23.8 / 23.9](bukti/j9/peranti-lalai/draf.jsonl)');
  });

  it('device numbers are read from the linked files, not from ringkasan.json', () => {
    const akar = join(import.meta.dirname, '..', '..');
    const tmp = mkdtempSync(join(tmpdir(), 'ukur-'));
    try {
      cpSync(join(akar, 'config/ukuran.json'), join(tmp, 'config/ukuran.json'));
      cpSync(join(akar, 'docs/bukti/j9/peranti-lalai'), join(tmp, 'docs/bukti/j9/peranti-lalai'), { recursive: true });
      const f = join(tmp, 'docs/bukti/j9/peranti-lalai/pengesah.json');
      const pg = JSON.parse(readFileSync(f, 'utf8')) as { murid: number; lulus: number };
      const asal = janaUkuran(bacaInput(tmp));
      expect(asal).toContain(`[${pg.lulus} of ${pg.murid}](bukti/j9/peranti-lalai/pengesah.json)`);
      writeFileSync(f, JSON.stringify({ ...pg, lulus: pg.lulus - 5 }));
      expect(janaUkuran(bacaInput(tmp))).toContain(`[${pg.lulus - 5} of ${pg.murid}](bukti/j9/peranti-lalai/pengesah.json)`);
      const fd = join(tmp, 'docs/bukti/j9/peranti-lalai/draf.jsonl');
      const baris = readFileSync(fd, 'utf8').split('\n').filter((x) => x.trim());
      writeFileSync(fd, baris.slice(1).join('\n'));
      expect(janaUkuran(bacaInput(tmp))).toContain(`[${baris.length - 1}](bukti/j9/peranti-lalai/draf.jsonl) / `);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('every number in a device table changes when the one file its cell links to changes (per-link drift)', () => {
    const akar = join(import.meta.dirname, '..', '..');
    const label = (JSON.parse(readFileSync(join(akar, 'config/ukuran.json'), 'utf8')) as { bendera: { label: string }[] }).bendera
      .map((b) => b.label).filter((l) => existsSync(join(akar, `docs/bukti/j9/peranti-${l}/draf.jsonl`)));
    expect(label.length).toBeGreaterThan(0);
    // Distorts every value of one file: numbers x3+7, strings prefixed (an http URL stops being http, the command line gains another
    // model feature), every list gains one item (a count of errors changes even when it is not zero), a jsonl file loses its first line, plain text = another model name.
    const ubah = (v: unknown): unknown => (typeof v === 'number' ? v * 3 + 7 : typeof v === 'string' ? `AIApiFoundationalModelZ X${v}` : Array.isArray(v) ? [...v.map(ubah), 'Z']
      : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ubah(x)])) : v);
    const rosak = (f: string, t: string) => (f.endsWith('.jsonl') ? t.split('\n').filter((x) => x.trim()).slice(1).map((x) => JSON.stringify(ubah(JSON.parse(x)))).join('\n')
      : f.endsWith('.json') ? JSON.stringify(ubah(JSON.parse(t))) : 'Gemini Nano Z9');
    // Cells (table cell or template sentence) per linked file: the text of each link [..](bukti/<d>/<file>) in the section of this flag set.
    const sel = (t: string, d: string, f: string) => [...t.matchAll(new RegExp(`\\[([^\\]]*)\\]\\(bukti/${d}/${f.replace('.', '\\.')}\\)`, 'g'))].map((m) => m[1]);
    const tmp = mkdtempSync(join(tmpdir(), 'ukur-'));
    try {
      cpSync(join(akar, 'config/ukuran.json'), join(tmp, 'config/ukuran.json'));
      cpSync(join(akar, 'docs/bukti/j9'), join(tmp, 'docs/bukti/j9'), { recursive: true });
      for (const d of label.map((l) => `j9/peranti-${l}`)) {
      const asal = janaUkuran(bacaInput(tmp));
      const fail = [...new Set([...asal.matchAll(new RegExp(`\\]\\(bukti/${d}/([^)]+)\\)`, 'g'))].map((m) => m[1]))];
      // The template sentence is written once, from the first measured flag set.
      for (const f of ['templat.json', 'kit-peranti.json', 'rangkaian.json', 'draf.jsonl', 'on-device-internals.txt', 'model-manifest.json', 'pengesah.json', 'pemerhatian.jsonl']
        .filter((x) => d === `j9/peranti-${label[0]}` || x !== 'templat.json')) {
        expect(fail, f).toContain(f);
      }
      for (const f of fail) {
        const laluan = join(tmp, `docs/bukti/${d}/${f}`);
        const simpan = readFileSync(laluan, 'utf8');
        writeFileSync(laluan, rosak(f, simpan));
        const baru = janaUkuran(bacaInput(tmp));
        const [s0, s1] = [sel(asal, d, f), sel(baru, d, f)];
        expect(s0.length, f).toBeGreaterThan(0);
        // Every cell linked to this file changed; no cell linked to another file changed.
        s0.forEach((x, k) => expect(s1[k], `${f}: ${x}`).not.toBe(x));
        for (const g of fail.filter((x) => x !== f)) expect(sel(baru, d, g), `${f} -> ${g}`).toEqual(sel(asal, d, g));
        writeFileSync(laluan, simpan);
      }
      }
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('J11 note classifier time is added to the drafts; a run without it says not measured (no number)', () => {
    const tanpa = janaUkuran(asas());
    expect(tanpa).toContain('| Note classifier calls (J11) | not measured in this run |');
    expect(tanpa).not.toContain('drafts + note classifier');
    const pemerhatian = [{ masa_ms: 4000, sah: true }, { masa_ms: 2000, sah: false }, { masa_ms: 6000, sah: true }];
    const r = ringkasan();
    const dengan = janaUkuran(asas({ peranti: { lalai: { ...ringkasan({ pemerhatian }),
      ringkasan: { ...r.ringkasan, pemerhatian: { murid_bernota: 3, ralat: [] } } }, gemma4: null } }));
    expect(dengan).toContain('[2 of 3](bukti/j9/peranti-lalai/pemerhatian.jsonl)');
    expect(dengan).toContain('[4.0 / 6.0](bukti/j9/peranti-lalai/pemerhatian.jsonl)');
    // drafts 60 s + classifier 12 s
    expect(dengan).toContain('[60 s](bukti/j9/peranti-lalai/draf.jsonl) + [12 s](bukti/j9/peranti-lalai/pemerhatian.jsonl) = 72 s (1.2 minutes)');
  });

  it('model name parser matches the raw page text and says "not exposed" otherwise', () => {
    expect(namaModelDari('Internal debugging pages are currently disabled.')).toBe('not exposed');
    expect(namaModelDari('Base model\nGemini Nano v3 \nx')).toBe('Gemini Nano v3');
  });

  it('every evidence link in MEASUREMENTS.md points to a file that git keeps (not ignored)', () => {
    const akar = join(import.meta.dirname, '..', '..');
    const abai = readFileSync(join(akar, '.gitignore'), 'utf8').split('\n').map((x) => /^\*(\.[\w.]+)$/.exec(x.trim())?.[1]).filter(Boolean) as string[];
    const t = readFileSync(join(akar, 'docs/MEASUREMENTS.md'), 'utf8');
    const fail = [...t.matchAll(/\]\((bukti\/[^)]+)\)/g)].map((m) => m[1]);
    expect(fail.length).toBeGreaterThan(0);
    for (const f of fail) {
      expect(abai.some((e) => f.endsWith(e)), f).toBe(false);
      expect(existsSync(join(akar, 'docs', f)), f).toBe(true);
    }
  });

  it('cloud success rate only from the 20-attempt file; without it no rate is claimed', () => {
    const tanpa = janaUkuran(asas());
    expect(tanpa).toContain('1 of 2 returned HTTP 200');
    expect(tanpa).toContain('no success rate is claimed');
    expect(tanpa).not.toMatch(/Success rate/);
    const cubaan = Array.from({ length: 20 }, (_, k) => ({ masa: 't', model: 'm', http: k < 17 ? 200 : 503, saat: k + 1, bait: 1 }));
    const dengan = janaUkuran(asas({ awan20: cubaan }));
    expect(dengan).toContain('[17 of 20 (85%)](bukti/j2/awan-20.json)');
    expect(dengan).toContain('median [9.0 s](bukti/j2/awan-20.json)');
    expect(dengan).not.toMatch(/App Check rejected/);
  });

  it('attempts rejected by App Check are counted apart, never as cloud model failures (D67)', () => {
    const cubaan = Array.from({ length: 20 }, (_, k) => ({ masa: 't', model: 'm', http: k < 15 ? 401 : 200, saat: k + 1, bait: 1,
      app_check_http: k < 15 ? [403] : [200] }));
    const separa = janaUkuran(asas({ awan20: cubaan }));
    expect(separa).toContain('App Check rejected [15 of 20](bukti/j2/awan-20.json) timed attempts at the token exchange (HTTP 403)');
    expect(separa).toContain('that passed App Check: [5 of 5 (100%)](bukti/j2/awan-20.json)');
    const semua = janaUkuran(asas({ awan20: cubaan.map((c) => ({ ...c, http: 401, app_check_http: [403] })) }));
    expect(semua).toContain('No timed attempt passed App Check, so no cloud model success rate is claimed');
    expect(semua).not.toMatch(/Success rate|\(0%\)/);
    const lain = janaUkuran(asas({ awan20: cubaan, awanLain: [{ fail: 'p3b/kit.json', status: [200, 200] }] }));
    expect(lain).toContain('Live cloud kit calls kept as evidence: 2 of 2 returned HTTP 200 ([p3b/kit.json](bukti/p3b/kit.json)).');
    expect(lain).not.toMatch(/has not been recorded yet/);
  });

  it('J31h (D93): one row per measured window from cuba.jsonl; success = IN_CLOUD only; no row for an unmeasured window', () => {
    const c = (masa: string, tetingkap: string, http: (number | null)[], sumber_kit: string, saat: number) =>
      ({ masa, tetingkap, http, sumber_kit, saat, bait_hantar: 7000 + saat });
    const tetingkap = { puncak: [17, 19] as [number, number], luar: [4, 12] as [number, number] };
    const t = janaUkuran(asas({ awanChrome: { jarak_s: 200, tetingkap, cubaan: [
      c('2026-11-25T05:00:00Z', 'luar', [200], 'IN_CLOUD', 20), c('2026-11-25T05:04:00Z', 'luar', [null, 429], 'TEMPLAT', 60),
      c('2026-11-25T05:08:00Z', 'luar', [200], 'IN_CLOUD', 30)] } }));
    expect(t).toContain('| 04:00 to 12:00 | 2026-11-25 | [3](bukti/j31/cuba.jsonl) | [2](bukti/j31/cuba.jsonl) | [25.0](bukti/j31/cuba.jsonl) | TEMPLAT × 1 | [200 × 2, 429 × 1, no answer × 1](bukti/j31/cuba.jsonl) | [7030](bukti/j31/cuba.jsonl) |');
    expect(t).toContain('attempts 200 s apart');
    expect(t).not.toContain('17:00 to 19:00');
    const semuaGagal = janaUkuran(asas({ awanChrome: { jarak_s: 200, tetingkap, cubaan: [c('2026-11-25T17:00:00Z', 'puncak', [500, 500], 'TEMPLAT', 50)] } }));
    expect(semuaGagal).toContain('| 17:00 to 19:00 | 2026-11-25 | [1](bukti/j31/cuba.jsonl) | [0](bukti/j31/cuba.jsonl) | none | TEMPLAT × 1 | [500 × 2](bukti/j31/cuba.jsonl)');
    expect(janaUkuran(asas())).not.toContain('Timed windows from unmodified Google Chrome');
  });

  it('R61 (D130): one row per live kit run after the time limit change; request details only for the run hidup.json describes', () => {
    const larian = (saat: number, ok: boolean, sumber = 'IN_CLOUD') => ({ t: '2026-11-29T19:16:12Z', tag: 'v1.0.6', sumber, model: 'gemini-x', saat, ok });
    const hidup = { tag: 'v1.0.6', kit: { ms_panggilan_ai_logic: 22272, http_ai_logic: [200], app_check_http: [200], nama_murid_dalam_badan: 0, kanari_dalam_badan: 0 } };
    const t = janaUkuran(asas({ hidupR57: { larian: [larian(24.1, true)], hidup, had_masa_s: 50, cuba_semula: 0 } }));
    expect(t).toContain('Each cloud attempt now has 50 s and no retry on the same model');
    expect(t).toContain('| [2026-11-29 19:16](bukti/r57/kit.jsonl) | [v1.0.6](bukti/r57/kit.jsonl) | [`IN_CLOUD`](bukti/r57/kit.jsonl) | `gemini-x` | [24.1](bukti/r57/kit.jsonl) | [22272](bukti/r57/hidup.json) | [200](bukti/r57/hidup.json) | [200](bukti/r57/hidup.json) | [0](bukti/r57/hidup.json) |');
    const gagal = janaUkuran(asas({ hidupR57: { larian: [larian(100, false, 'TEMPLAT')], hidup, had_masa_s: 50, cuba_semula: 0 } }));
    expect(gagal).toContain('| [`TEMPLAT`](bukti/r57/kit.jsonl) | `gemini-x` | [100.0](bukti/r57/kit.jsonl) | not kept | not kept | not kept | not kept |');
    expect(janaUkuran(asas())).not.toContain('Live app after the time limit change');
  });

  it('J19h note readings: false code = a kept code the label does not support; errors and exact readings counted apart', () => {
    const hasil = [
      { id: 'a', label: ['confident'], ramalan: ['confident'] },
      { id: 'b', label: [], ramalan: ['confident'] }, // false code
      { id: 'c', label: ['shy', 'helps'], ramalan: ['shy'] }, // missed a code: not exact, not false
      { id: 'd', label: [], ramalan: null }, // error
      { id: 'e', label: ['shy'], ramalan: ['shy', 'confident'] }, // one right code plus a false one = false
    ];
    expect(kiraNota(hasil)).toEqual({ jumlah: 5, tepat: 1, palsu: 2, ralat: 1 });
    const i = asas({ nota: { lalai: { chrome: 'Chrome/9', hasil }, gemma4: null }, dilumpuh: ['rushed_work'] });
    const t = janaUkuran(i);
    expect(t).toContain('| Default | [Chrome/9](bukti/j19/lalai/ringkasan.json) | [5](bukti/j19/lalai/hasil.jsonl) | [1](bukti/j19/lalai/hasil.jsonl) | [2](bukti/j19/lalai/hasil.jsonl) | [1](bukti/j19/lalai/hasil.jsonl) |');
    expect(t).toContain('| Gemma | not measured |');
    expect(t).toContain('switched off because the model kept them without support: `rushed_work`');
    expect(janaUkuran(asas({ nota: { lalai: null, gemma4: null } }))).toContain('No observation code is switched off');
    expect(janaUkuran(asas())).not.toContain('Reading teacher notes');
    expect(ringkasJ19(i)).toEqual({ lalai: { jumlah: 5, tepat: 1, palsu: 2, ralat: 1, draf_lulus: 2, murid: 3 } });
  });

  it('J38 note readings: j38 folder linked, set size counted from the readings, kod_palsu summed over flag sets', () => {
    const hasil = [
      { id: 'a', bahasa: 'en', label: ['writes_well'], ramalan: ['writes_well'] },
      { id: 'b', bahasa: 'ms', label: ['short_sentences'], ramalan: [] }, // missed, not false
      { id: 'c', bahasa: 'ms', label: [], ramalan: ['short_sentences'] }, // false code
    ];
    const i = asas({ nota: { lalai: { chrome: 'Chrome/9', hasil, dir: 'j38/lalai' }, gemma4: null } });
    const t = janaUkuran(i);
    expect(t).toContain('Each of the 3 labelled synthetic notes in `tests/fixtures/nota-berlabel.json` (1 English, 2 Malay) is read');
    expect(t).toContain('| Default | [Chrome/9](bukti/j38/lalai/ringkasan.json) | [3](bukti/j38/lalai/hasil.jsonl) | [1](bukti/j38/lalai/hasil.jsonl) | [1](bukti/j38/lalai/hasil.jsonl)');
    const r = ringkasJ38(i, ['writes_well', 'short_sentences']);
    expect(r.kod_palsu).toBe(1);
    expect(r.tepat).toEqual({ lalai: 1 });
    expect(r.bendera.lalai).toMatchObject({ jumlah: 3, kod: { writes_well: { label: 1, dikekal: 1, palsu: 0 }, short_sentences: { label: 1, dikekal: 0, palsu: 1 } } });
    expect(ringkasJ38(asas({ nota: { lalai: { chrome: 'Chrome/9', hasil: hasil.slice(0, 2), dir: 'j38/lalai' }, gemma4: null } }), ['writes_well']).kod_palsu).toBe(0);
  });

  it('rejected drafts are listed with the validator reasons; runs without reasons list nothing', () => {
    const p = ringkasan({ pengesah: { murid: 3, lulus: 2, ditolak: 1, sebab: [{ murid: 'm22', sebab: 'strong praise for a low band' }] } });
    expect(janaUkuran(asas({ peranti: { lalai: p, gemma4: null } }))).toContain('- [m22: strong praise for a low band](bukti/j9/peranti-lalai/pengesah.json)');
    expect(janaUkuran(asas())).not.toContain('kit phrase bank, and why');
    const akar = join(import.meta.dirname, '..', '..');
    const tmp = mkdtempSync(join(tmpdir(), 'ukur-'));
    try {
      cpSync(join(akar, 'config/ukuran.json'), join(tmp, 'config/ukuran.json'));
      const d = join(tmp, 'docs/bukti/j9/peranti-lalai');
      cpSync(join(akar, 'docs/bukti/j9/peranti-lalai'), d, { recursive: true });
      writeFileSync(join(d, 'pengesah.json'), JSON.stringify({ murid: 2, lulus: 0, ditolak: [
        { muridId: 'm1', kod: ['draf_ditolak'], sebab_en: ['The on-device EN draft was not used (absolute claim, strong praise). The EN text comes from the kit phrase bank.'] },
        { muridId: 'm2', kod: ['draf_ditolak'] }, { muridId: 'm3', kod: [], sebab_en: [] }] }));
      const t = janaUkuran(bacaInput(tmp));
      expect(t).toContain('- [m1: absolute claim, strong praise](bukti/j9/peranti-lalai/pengesah.json)');
      expect(t).not.toContain('- [m2');
      expect(t).toContain('- [m3: no draft from the model (error)](bukti/j9/peranti-lalai/pengesah.json)');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('GPU line says not measured until the owner laptop file exists', () => {
    expect(janaUkuran(asas())).toContain('Not measured on GPU.');
    expect(janaUkuran(asas({ gpu: { peranti: 'Laptop', chrome: '157', murid: 30, median_s: 4.25, maks_s: 9 } }))).toContain('median [4.3 s](bukti/j9/gpu.json)');
  });

  it('D147: every GPU number the README quotes (class time, drafts kept, first download) is printed from gpu.json', () => {
    const t = janaUkuran(asas({ gpu: {
      peranti: 'Laptop', chrome: '158', murid: 30, median_s: 6.4, maks_s: 8.5, jumlah_s: 207.9, lulus_pengesah: 26, templat: 4,
      versi_laman: 'v1.0.11', saat_setiap_murid: Array(29).fill(6.4), muat_turun_pertama_s: 1884, nota_muat_turun: 'Home connection.',
    } }));
    expect(t).toContain('30 drafts in [207.9 s](bukti/j9/gpu.json) (3 min 28 s).');
    expect(t).toContain('[26](bukti/j9/gpu.json) passed the validator; the other 4 rows use kit phrases.');
    expect(t).toContain("from the 29 gaps between the app's 30 progress updates");
    expect(t).toContain('First setup and model download: [1884 s](bukti/j9/gpu.json) (31 min). Home connection.');
  });

  it('the committed docs/MEASUREMENTS.md equals the generator output over the committed evidence (no hand edits)', () => {
    const akar = join(import.meta.dirname, '..', '..');
    expect(readFileSync(join(akar, 'docs/MEASUREMENTS.md'), 'utf8')).toBe(`${janaUkuran(bacaInput(akar))}\n`);
  });
});
