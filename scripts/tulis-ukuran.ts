// J9 (D60): docs/MEASUREMENTS.md is GENERATED from raw evidence files (never typed by hand). Every number links to its raw file.
// Usage: node scripts/tulis-ukuran.ts > docs/MEASUREMENTS.md   (or: bash scripts/ukur-semua.sh tulis)
// Inputs: config/ukuran.json (flag sets), docs/bukti/j9/peranti-<label>/ (scripts/ukur-semua.sh peranti), docs/bukti/j9/awan/kit-hidup.json
// (… awan), docs/bukti/j2/awan-20.json (J2h, optional), earlier live kit evidence (p3b, j1, j3h), docs/bukti/j9/gpu.json (S10, optional).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Bendera = { label: string; chrome: string[]; nama: string };
export type Dipasang = { komponen?: string; asas: string | null; versi_asas: string | null };
/** One device run. Every field below `ringkasan` is read from the file its table cell links to (bacaInput); `ringkasan.json` only
 *  supplies the cells that link to it (Chrome, command line, availability, students, errors, limit, canaries). */
export type Peranti = {
  ringkasan: { chrome: string; baris_arahan: string; status_awal: string; status_akhir: string;
    murid?: number; ralat?: unknown[]; kit_peranti?: { had_s: number }; kanari_diuji: number; kanari_jumpa: string[];
    pemerhatian?: { murid_bernota: number; ralat: unknown[] } };
  /** Per-draft milliseconds from draf.jsonl (not the rounded copy in ringkasan.json). */
  draf_ms?: number[];
  /** J11 note classifier from pemerhatian.jsonl: milliseconds per call and whether the answer parsed to a code list. */
  pemerhatian?: { masa_ms: number; sah: boolean }[];
  /** Validator result from pengesah.json. */
  pengesah?: { murid: number; lulus: number; ditolak: number };
  /** Device kit fallback from kit-peranti.json. */
  kit?: { siap: number; jumlah: number; henti: string | null; masa_ms: number };
  /** Template runs from templat.json. */
  templat: { murid: number; masa_ms: number }[];
  /** From rangkaian.json: http(s) requests and their unique hosts. */
  http: number;
  hos: string[];
  /** From on-device-internals.txt (namaModelDari). */
  model: string;
  /** From model-manifest.json (Chrome's component manifest in the profile); null = file missing. */
  dipasang: Dipasang[] | null;
  /** From muat-turun.json; null = no download in this run. */
  muat_turun_s: number | null;
};
export type KitHidup = { url: string; masa: string; sumber_kit: string | null; saat_ke_kit?: number | null; status_ai_logic: number[];
  bait_badan_ai_logic: number[]; had_bait: number; medan_murid_dalam_badan: number; kanari_dalam_badan: number };
/** app_check_http (D65): status of the App Check token exchange in the attempt; any non-200 = the attempt was stopped by App Check
 *  (reCAPTCHA Enterprise scoring the host browser), so it says nothing about the cloud model and is counted apart (D67). */
export type CubaanAwan = { masa: string; model: string; http: number; saat: number; bait: number; app_check_http?: number[] };
export type Gpu = { peranti: string; chrome: string; murid: number; median_s: number; maks_s: number };
export interface Input {
  bendera: Bendera[];
  peranti: Record<string, Peranti | null>;
  awan: KitHidup | null;
  awan20: CubaanAwan[] | null;
  /** Earlier live kit calls kept as evidence: file → HTTP statuses. */
  awanLain: { fail: string; status: number[] }[];
  gpu: Gpu | null;
}

const B = 'bukti'; // links are relative to docs/
const pautan = (teks: string | number, fail: string) => `[${teks}](${B}/${fail})`;
export const median = (x: number[]): number => {
  const s = [...x].sort((a, b) => a - b);
  const t = Math.floor(s.length / 2);
  return s.length % 2 ? s[t] : (s[t - 1] + s[t]) / 2;
};
/** Device kit fallback stop reasons (J7 `HentiPeranti`) in plain English. */
const HENTI: Record<string, string> = { tamat: 'time limit reached', batal: 'cancelled', gagal: 'model error' };
const s1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
/** Model name in the raw chrome://on-device-internals text (Chrome stable disables that page: "not exposed"). */
export const namaModelDari = (dalaman: string): string =>
  (/Gemma[\w .-]*\d[\w.-]*|Gemini Nano[\w .-]*/i.exec(dalaman)?.[0] ?? 'not exposed').trim();
const ciriBendera = (baris: string) => /AIApiFoundationalModel[^\s,]*/.exec(baris)?.[0] ?? 'none';

function seksyenPeranti(b: Bendera, p: Peranti | null): string[] {
  const d = `j9/peranti-${b.label}`;
  if (!p) return [`### ${b.nama}`, '', `Not measured: no files in \`docs/${B}/${d}/\`. Run \`bash scripts/ukur-semua.sh peranti\`.`, ''];
  const r = p.ringkasan;
  const model = p.model === 'not exposed' ? 'not exposed (`chrome://on-device-internals` is disabled in Chrome stable)' : p.model;
  const out = [`### ${b.nama}`, '',
    '| Measure | Value |', '| --- | --- |',
    `| Chrome | ${pautan(r.chrome, `${d}/ringkasan.json`)} |`,
    `| Flags (chrome://flags) | ${b.chrome.length ? b.chrome.map((x) => `\`${x}\``).join(', ') : 'none'} |`,
    `| Model feature on the Chrome command line | ${pautan(`\`${ciriBendera(r.baris_arahan)}\``, `${d}/ringkasan.json`)} |`,
    `| Model name from Chrome | ${pautan(model, `${d}/on-device-internals.txt`)} |`,
    `| Base model installed in the Chrome profile (component manifest) | ${p.dipasang?.length
      ? pautan(p.dipasang.map((x) => `\`${x.asas}\` ${x.versi_asas} (component ${x.komponen})`).join('; '), `${d}/model-manifest.json`) : 'not recorded'} |`,
    `| Model availability at start | ${pautan(`\`${r.status_awal}\``, `${d}/ringkasan.json`)}${p.muat_turun_s === null ? '' : `, downloaded in ${pautan(`${p.muat_turun_s} s`, `${d}/muat-turun.json`)}`} |`];
  if (p.draf_ms?.length && p.pengesah) {
    const kp = p.kit;
    const ms = p.draf_ms;
    out.push(
      `| Students in the class | ${pautan(r.murid ?? 0, `${d}/ringkasan.json`)} |`,
      `| Drafts written on device / errors | ${pautan(ms.length, `${d}/draf.jsonl`)} / ${pautan(r.ralat?.length ?? 0, `${d}/ringkasan.json`)} |`,
      `| Drafts that pass the current validator | ${pautan(`${p.pengesah.lulus} of ${p.pengesah.murid}`, `${d}/pengesah.json`)} |`,
      `| Seconds per draft, median / max | ${pautan(`${s1(median(ms) / 1000)} / ${s1(Math.max(...ms) / 1000)}`, `${d}/draf.jsonl`)} |`,
      `| Seconds for all ${ms.length} drafts (sum) | ${pautan(Math.round(ms.reduce((a, x) => a + x, 0) / 1000), `${d}/draf.jsonl`)} |`);
    const pm = p.pemerhatian;
    if (pm?.length) {
      const pms = pm.map((x) => x.masa_ms);
      const [sd, sp] = [ms.reduce((a, x) => a + x, 0) / 1000, pms.reduce((a, x) => a + x, 0) / 1000];
      out.push(
        `| Note classifier calls (J11): students with a note / answers / errors | ${pautan(r.pemerhatian?.murid_bernota ?? pm.length, `${d}/ringkasan.json`)} / ${pautan(pm.length, `${d}/pemerhatian.jsonl`)} / ${pautan(r.pemerhatian?.ralat.length ?? 0, `${d}/ringkasan.json`)} |`,
        `| Note classifier answers that parse to observation codes | ${pautan(`${pm.filter((x) => x.sah).length} of ${pm.length}`, `${d}/pemerhatian.jsonl`)} |`,
        `| Seconds per note classifier call, median / max | ${pautan(`${s1(median(pms) / 1000)} / ${s1(Math.max(...pms) / 1000)}`, `${d}/pemerhatian.jsonl`)} |`,
        // Each part links to its own file; the total is plain arithmetic of the two linked numbers.
        `| On-device time for the class: drafts + note classifier (sum) | ${pautan(`${Math.round(sd)} s`, `${d}/draf.jsonl`)} + ${pautan(`${Math.round(sp)} s`, `${d}/pemerhatian.jsonl`)}`
        + ` = ${Math.round(sd + sp)} s (${s1((sd + sp) / 60)} minutes) |`);
    } else {
      out.push('| Note classifier calls (J11) | not measured in this run |');
    }
    if (kp) out.push(`| Device kit fallback (J7): bands done / bands, seconds, limit | ${pautan(`${kp.siap} / ${kp.jumlah}, ${s1(kp.masa_ms / 1000)} s${kp.henti ? ` (stopped: ${HENTI[kp.henti] ?? kp.henti})` : ''}`, `${d}/kit-peranti.json`)}`
      + `${r.kit_peranti ? `, ${pautan(`${r.kit_peranti.had_s} s`, `${d}/ringkasan.json`)}` : ''} |`);
  } else {
    out.push(`| Drafts | none: model status \`${r.status_akhir}\` |`);
  }
  out.push(
    `| Page requests (http) / hosts | ${pautan(`${p.http} / ${p.hos.join(', ') || 'none'}`, `${d}/rangkaian.json`)} |`,
    `| Canary values found in any request | ${pautan(`${r.kanari_jumpa.length} of ${r.kanari_diuji}`, `${d}/ringkasan.json`)} |`, '');
  return out;
}

export function janaUkuran(i: Input): string {
  const out: string[] = [
    '# Measurements', '',
    'Generated by `node scripts/tulis-ukuran.ts` from the raw files under `docs/bukti/`. Do not edit by hand: rerun',
    '`bash scripts/ukur-semua.sh awan`, `bash scripts/ukur-semua.sh peranti` and `bash scripts/ukur-semua.sh tulis`.',
    'Device runs: real Google Chrome in a container on a 4-core CPU host with no GPU, English sample class, Firebase AI Logic',
    '`ONLY_ON_DEVICE`. All student data is synthetic.', '',
    '## Built-in model in Chrome (student reviews)', ''];
  for (const b of i.bendera) out.push(...seksyenPeranti(b, i.peranti[b.label] ?? null));
  const dipasang = i.bendera.map((b) => JSON.stringify(i.peranti[b.label]?.dipasang ?? null));
  if (i.bendera.length > 1 && dipasang[0] !== 'null' && dipasang.every((x) => x === dipasang[0])) {
    out.push('All flag sets above ran on the same installed base model (same component manifest), so the flags did not install',
      'another model on this host. Differences between the runs are run-to-run variation of the same model, not a model change.', '');
  }

  out.push('## Template mode (no model)', '');
  const bt = i.bendera.find((b) => i.peranti[b.label]?.templat.length);
  const templat = bt ? i.peranti[bt.label]!.templat : [];
  if (bt) {
    out.push(`All ${templat[0].murid} reviews built and saved from the class kit in ${pautan(`${s1(median(templat.map((x) => x.masa_ms)) / 1000)} s`, `j9/peranti-${bt.label}/templat.json`)}`
      + ` (median of ${templat.length} runs, same CPU host).`, '');
  } else out.push('Not measured.', '');

  out.push('## Cloud kit (Firebase AI Logic, `PREFER_IN_CLOUD`)', '');
  if (i.awan) {
    const a = i.awan;
    out.push('| Measure | Value |', '| --- | --- |',
      `| URL, time (UTC) | ${pautan(`${a.url}, ${a.masa}`, 'j9/awan/kit-hidup.json')} |`,
      `| Kit source shown | ${pautan(`\`${a.sumber_kit}\``, 'j9/awan/kit-hidup.json')} |`,
      `| AI Logic requests and HTTP status | ${pautan(a.status_ai_logic.join(', '), 'j9/awan/kit-hidup.json')} |`,
      `| Request body bytes (limit ${a.had_bait}) | ${pautan(a.bait_badan_ai_logic.join(', '), 'j9/awan/kit-hidup.json')} |`,
      `| Student names found in the request body | ${pautan(a.medan_murid_dalam_badan, 'j9/awan/kit-hidup.json')} |`,
      `| Canary values found in the request body | ${pautan(a.kanari_dalam_badan, 'j9/awan/kit-hidup.json')} |`);
    if (a.saat_ke_kit != null) out.push(`| Seconds from opening the URL to the kit on screen | ${pautan(a.saat_ke_kit, 'j9/awan/kit-hidup.json')} |`);
    out.push('');
  } else out.push('Not measured: run `bash scripts/ukur-semua.sh awan`.', '');

  if (i.awan20?.length) {
    const ditolak = i.awan20.filter((c) => (c.app_check_http ?? []).some((s) => s !== 200));
    const sampai = i.awan20.filter((c) => !ditolak.includes(c));
    const ok = sampai.filter((c) => c.http === 200);
    if (ditolak.length) {
      const kod = [...new Set(ditolak.flatMap((c) => c.app_check_http ?? []).filter((s) => s !== 200))].join(', ');
      out.push(`App Check rejected ${pautan(`${ditolak.length} of ${i.awan20.length}`, 'j2/awan-20.json')} timed attempts at the token exchange `
        + `(HTTP ${kod}): reCAPTCHA Enterprise scored the headless host browser as automated, the app received HTTP 401 and fell back to the template kit. `
        + 'These attempts never reached the cloud model and are not counted as model failures.', '');
    }
    out.push(sampai.length
      ? `Success rate over ${sampai.length} timed attempts that passed App Check: ${pautan(`${ok.length} of ${sampai.length} (${Math.round((100 * ok.length) / sampai.length)}%)`, 'j2/awan-20.json')}`
        + (ok.length ? `, median ${pautan(`${s1(median(ok.map((c) => c.saat)))} s`, 'j2/awan-20.json')} for successful attempts.` : '.')
      : 'No timed attempt passed App Check, so no cloud model success rate is claimed from this run.', '');
  }
  if (i.awanLain.length) {
    const semua = i.awanLain.flatMap((x) => x.status);
    const ok = semua.filter((s) => s === 200).length;
    out.push(`Live cloud kit calls kept as evidence: ${ok} of ${semua.length} returned HTTP 200 (${i.awanLain.map((x) => pautan(x.fail, x.fail)).join(', ')}).`);
  }
  if (!i.awan20?.length) out.push('The timed 20-attempt run (`docs/bukti/j2/awan-20.json`) has not been recorded yet, so no success rate is claimed here.');
  if (i.awanLain.length || !i.awan20?.length) out.push('');

  out.push('## GPU', '');
  out.push(i.gpu
    ? `${i.gpu.peranti}, Chrome ${i.gpu.chrome}: ${i.gpu.murid} drafts, median ${pautan(`${s1(i.gpu.median_s)} s`, 'j9/gpu.json')}, max ${pautan(`${s1(i.gpu.maks_s)} s`, 'j9/gpu.json')}.`
    : 'Not measured on GPU. All device numbers above are CPU-only.', '');
  return out.join('\n');
}

/** Read the evidence tree (paths relative to the repo root). Missing files = null, never invented values. */
export function bacaInput(akar: string): Input {
  const baca = <T>(f: string): T | null => (existsSync(join(akar, f)) ? (JSON.parse(readFileSync(join(akar, f), 'utf8')) as T) : null);
  const bendera = (baca<{ bendera: Bendera[] }>('config/ukuran.json') ?? { bendera: [] }).bendera;
  const peranti = Object.fromEntries(bendera.map((b): [string, Peranti | null] => {
    const d = `docs/bukti/j9/peranti-${b.label}`;
    const ringkasan = baca<Peranti['ringkasan']>(`${d}/ringkasan.json`);
    if (!ringkasan) return [b.label, null];
    // Every number comes from the file its cell links to, so editing a linked file changes the table (per-link drift test).
    const teks = (f: string) => (existsSync(join(akar, d, f)) ? readFileSync(join(akar, d, f), 'utf8') : null);
    const rangkaian = baca<{ url: string }[]>(`${d}/rangkaian.json`) ?? [];
    const http = rangkaian.filter((x) => /^https?:/.test(x.url));
    const manifest = baca<{ version?: string; BaseModelSpec?: { name: string; version: string } }[]>(`${d}/model-manifest.json`);
    const p: Peranti = { ringkasan,
      templat: baca<Peranti['templat']>(`${d}/templat.json`) ?? [],
      http: http.length, hos: [...new Set(http.map((x) => new URL(x.url).host))].sort(),
      model: namaModelDari(teks('on-device-internals.txt') ?? ''),
      dipasang: manifest && manifest.map((x) => ({ komponen: x.version, asas: x.BaseModelSpec?.name ?? null, versi_asas: x.BaseModelSpec?.version ?? null })),
      muat_turun_s: baca<{ saat: number }>(`${d}/muat-turun.json`)?.saat ?? null };
    const draf = teks('draf.jsonl');
    if (draf !== null) p.draf_ms = draf.split('\n').filter((x) => x.trim()).map((x) => Number((JSON.parse(x) as { masa_ms: number }).masa_ms));
    const pem = teks('pemerhatian.jsonl');
    if (pem !== null) p.pemerhatian = pem.split('\n').filter((x) => x.trim()).map((x) => JSON.parse(x) as { masa_ms: number; kod: string[] | null })
      .map((x) => ({ masa_ms: Number(x.masa_ms), sah: Array.isArray(x.kod) }));
    const pg = baca<{ murid: number; lulus: number; ditolak: unknown[] }>(`${d}/pengesah.json`);
    if (pg) p.pengesah = { murid: pg.murid, lulus: pg.lulus, ditolak: pg.ditolak.length };
    const kp = baca<{ siap: number; jumlah: number; henti: string | null; masa_ms: number }>(`${d}/kit-peranti.json`);
    if (kp) p.kit = { siap: kp.siap, jumlah: kp.jumlah, henti: kp.henti, masa_ms: Number(kp.masa_ms) };
    return [b.label, p];
  }));
  const a20 = baca<{ cubaan: CubaanAwan[] } | CubaanAwan[]>('docs/bukti/j2/awan-20.json');
  const awanLain: Input['awanLain'] = [];
  for (const f of ['p3b/kit-hidup.json', 'j1/kit-hidup.json', 'j9/awan/kit-hidup.json']) {
    const k = baca<KitHidup>(`docs/bukti/${f}`);
    if (k) awanLain.push({ fail: f, status: k.status_ai_logic });
  }
  const j3h = baca<Record<string, { status_ai_logic: number[] }>>('docs/bukti/j3h/kit-awan.json');
  if (j3h) awanLain.push({ fail: 'j3h/kit-awan.json', status: Object.values(j3h).flatMap((k) => k.status_ai_logic) });
  return { bendera, peranti, awan: baca<KitHidup>('docs/bukti/j9/awan/kit-hidup.json'), awan20: a20 ? (Array.isArray(a20) ? a20 : a20.cubaan) : null,
    awanLain, gpu: baca<Gpu>('docs/bukti/j9/gpu.json') };
}

if (import.meta.main) process.stdout.write(`${janaUkuran(bacaInput(new URL('..', import.meta.url).pathname))}\n`);
