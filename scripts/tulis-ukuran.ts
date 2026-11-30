// J9 (D60): docs/MEASUREMENTS.md is GENERATED from raw evidence files (never typed by hand). Every number links to its raw file.
// Usage: node scripts/tulis-ukuran.ts > docs/MEASUREMENTS.md   (or: bash scripts/ukur-semua.sh tulis)
// Inputs: config/ukuran.json (flag sets), docs/bukti/j9/peranti-<label>/ (scripts/ukur-semua.sh peranti), docs/bukti/j9/awan/kit-hidup.json
// (… awan), docs/bukti/j2/awan-20.json (J2h, optional), earlier live kit evidence (p3b, j1, j3h), docs/bukti/j9/gpu.json (S10, optional),
// docs/bukti/j38/<label>/ or else docs/bukti/j19/<label>/ (labelled notes per flag set, `bash scripts/ukur-semua.sh nota`; J19h = 60 notes, J38 = the larger set) , config/pemerhatian.json (`dilumpuh`) and docs/bukti/j28/ringkasan-bait.json (J28).
// J31h (D93): docs/bukti/j31/cuba.jsonl (cloud kit from unmodified Google Chrome, two UTC windows from config/ukuran.json `awan_chrome`).
// docs/bukti/j19/ringkasan.json = the J19h record (60 notes), written by `ringkasJ19` at J19h; J38 measures into docs/bukti/j38/ instead.
// `node scripts/tulis-ukuran.ts --ringkas-j38` prints docs/bukti/j38/ringkasan.json (J38: total false codes, exact readings, the two new codes).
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
  /** Validator result from pengesah.json; `sebab` = per rejected draft: student id and the validator's reasons (J19h, English). */
  pengesah?: { murid: number; lulus: number; ditolak: number; sebab?: { murid: string; sebab: string }[] };
  /**
   * J39 (D111): the same stored drafts re-checked by the validator of THIS commit (`bash scripts/ukur-semua.sh draf` ->
   * docs/bukti/j33/ringkasan.json). The run-day result above stays as history; the "current validator" row and the template list use this.
   */
  semasa?: { lulus: number; jumlah: number; sebab: { murid: string; sebab: string }[] };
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
/** One J31h attempt (docs/bukti/j31/cuba.jsonl, scripts/ukur-awan-chrome.ts). `http` = status of every AI Logic POST (null = no answer). */
export type CubaanChrome = { masa: string; tetingkap: string | null; http: (number | null)[]; sumber_kit: string | null; saat: number | null; bait_hantar: number | null };
export type Gpu = {
  peranti: string; chrome: string; murid: number; median_s: number; maks_s: number;
  /** D147: whole-class time, drafts kept by the validator, template rows, app version, run window, per-pupil gaps, first setup. */
  jumlah_s?: number; lulus_pengesah?: number; templat?: number; versi_laman?: string; masa_utc?: string;
  saat_setiap_murid?: number[]; muat_turun_pertama_s?: number; nota_muat_turun?: string;
};
/** J19h: one labelled note read on device. `ramalan` = codes the app keeps after the note-evidence filter; null = error. */
export type BacaanNota = { id: string; label: string[]; ramalan: string[] | null; bahasa?: string };
/** `dir` = evidence folder under docs/bukti (J38: `j38/<label>`); missing = `j19/<label>`. */
export type Nota = { chrome: string; hasil: BacaanNota[]; dir?: string };
/** J28 (PRAHANTAR 6.16): serialised class summary per sample class, the value the outbound gate compares with its limit. */
export type Ringkasan = { had_bait: number; kelas: { kelas: string; bahasa_contoh: string | null; murid: number; bait_ringkasan: number; medan_murid: number }[] };
export interface Input {
  bendera: Bendera[];
  /** J19h note readings per flag label (docs/bukti/j19/<label>/); null = not measured. */
  nota?: Record<string, Nota | null>;
  /** Observation codes switched off in config/pemerhatian.json (`dilumpuh`). */
  dilumpuh?: string[];
  peranti: Record<string, Peranti | null>;
  awan: KitHidup | null;
  awan20: CubaanAwan[] | null;
  /** Earlier live kit calls kept as evidence: file → HTTP statuses. */
  awanLain: { fail: string; status: number[] }[];
  gpu: Gpu | null;
  /** docs/bukti/j28/ringkasan-bait.json (tests/ringkasan-bait.test.ts); optional. */
  ringkasan?: Ringkasan | null;
  /** J31h attempts + the UTC window hours they were taken in (config/ukuran.json `awan_chrome.tetingkap`); optional. */
  awanChrome?: { cubaan: CubaanChrome[]; tetingkap: Record<string, [number, number]>; jarak_s: number } | null;
  /** J32u (D106): docs/bukti/j32/hasil.json (scripts/j32u.ts); optional. */
  puncakJ32?: HasilJ32 | null;
  /** R57h (D128): live kit runs after the time limit change (docs/bukti/r57/kit.jsonl + hidup.json) and the limit in config/ai.json; optional. */
  hidupR57?: { larian: LarianR57[]; hidup: HidupR57 | null; had_masa_s: number; cuba_semula: number } | null;
}
export type LarianR57 = { t: string; tag: string; sumber: string; model: string; saat: number; ok: boolean };
export type HidupR57 = { tag: string; kit: { ms_panggilan_ai_logic: number; http_ai_logic: number[]; app_check_http: number[]; nama_murid_dalam_badan: number; kanari_dalam_badan: number } };
export type HasilJ32 = { tetingkap: Record<string, { n: number; k: number; median_s?: number | null; model_menjawab: Record<string, number>; http: Record<string, Record<string, number>>; dari: string; hingga: string }> };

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
      ? pautan(p.dipasang.map((x) => `\`${x.asas}\` ${x.versi_asas} (component ${x.komponen})`).join('; '), `${d}/model-manifest.json`)
      // J19h: an empty manifest list = the flag stored its model outside the folder this run reads, so the model is not identified.
      : p.dipasang ? pautan('none in the component folder this run reads; model not identified', `${d}/model-manifest.json`) : 'not recorded'} |`,
    `| Model availability at start | ${pautan(`\`${r.status_awal}\``, `${d}/ringkasan.json`)}${p.muat_turun_s === null ? '' : `, model download took ${pautan(`${p.muat_turun_s} s`, `${d}/muat-turun.json`)}`} |`];
  if (p.draf_ms?.length && p.pengesah) {
    const kp = p.kit;
    const ms = p.draf_ms;
    out.push(
      `| Students in the class | ${pautan(r.murid ?? 0, `${d}/ringkasan.json`)} |`,
      `| Drafts written on device / errors | ${pautan(ms.length, `${d}/draf.jsonl`)} / ${pautan(r.ralat?.length ?? 0, `${d}/ringkasan.json`)} |`,
      `| Drafts that passed the validator on the day of the run | ${pautan(`${p.pengesah.lulus} of ${p.pengesah.murid}`, `${d}/pengesah.json`)} |`,
      ...(p.semasa ? [`| Drafts that pass the current validator (the same stored drafts, re-checked by this version) | ${pautan(`${p.semasa.lulus} of ${p.semasa.jumlah}`, 'j33/ringkasan.json')} |`] : []),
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
  if (p.semasa?.sebab.length) {
    out.push('Students whose English text comes from the kit phrase bank with the current validator, and why (validator reasons, or no draft):', '',
      ...p.semasa.sebab.map((x) => `- ${pautan(`${x.murid}: ${x.sebab}`, 'j33/ringkasan.json')}`), '');
  } else if (p.pengesah?.sebab?.length) {
    out.push('Students whose English text comes from the kit phrase bank, and why (validator reasons, or no draft):', '',
      ...p.pengesah.sebab.map((x) => `- ${pautan(`${x.murid}: ${x.sebab}`, `${d}/pengesah.json`)}`), '');
  }
  return out;
}

/** J19h counts over one note run: exact readings and readings that kept a code the label does not support (false code). */
export function kiraNota(h: BacaanNota[]): { jumlah: number; tepat: number; palsu: number; ralat: number } {
  const sama = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  return { jumlah: h.length, tepat: h.filter((x) => x.ramalan && sama(x.ramalan, x.label)).length,
    palsu: h.filter((x) => x.ramalan?.some((k) => !x.label.includes(k))).length, ralat: h.filter((x) => !x.ramalan).length };
}

/** [84, " (42 English, 42 Malay)"] from the first measured flag set; the language split only when every reading carries one. */
function kiraSet(i: Input): [number, string] {
  const h = Object.values(i.nota ?? {}).find((n) => n)?.hasil ?? [];
  const en = h.filter((x) => x.bahasa === 'en').length;
  const ms = h.filter((x) => x.bahasa === 'ms').length;
  return [h.length, en + ms === h.length && h.length ? ` (${en} English, ${ms} Malay)` : ''];
}

/** J38: docs/bukti/j38/ringkasan.json. `kod_palsu` = notes with a kept code the label does not support, summed over flag sets (gate: 0). */
export function ringkasJ38(i: Input, kodBaharu: string[]): { kod_palsu: number; tepat: Record<string, number>; bendera: Record<string, unknown> } {
  const bendera: Record<string, unknown> = {};
  let palsu = 0;
  const tepat: Record<string, number> = {};
  for (const b of i.bendera) {
    const n = i.nota?.[b.label];
    if (!n) continue;
    const k = kiraNota(n.hasil);
    palsu += k.palsu;
    tepat[b.label] = k.tepat;
    bendera[b.label] = { ...k, chrome: n.chrome, kod: Object.fromEntries(kodBaharu.map((c) => [c, {
      label: n.hasil.filter((x) => x.label.includes(c)).length,
      dikekal: n.hasil.filter((x) => x.label.includes(c) && x.ramalan?.includes(c)).length,
      palsu: n.hasil.filter((x) => !x.label.includes(c) && x.ramalan?.includes(c)).length,
    }])) };
  }
  return { kod_palsu: palsu, tepat, bendera };
}

function seksyenNota(i: Input): string[] {
  if (!i.nota) return [];
  const out = ['## Reading teacher notes on device (observation codes)', '',
    `Each of the ${kiraSet(i)[0]} labelled synthetic notes in \`tests/fixtures/nota-berlabel.json\`${kiraSet(i)[1]} is read once by the built-in`,
    'model; the app keeps a code only when the note\'s own words support it. A false code = a kept code the label does not support.', '',
    '| Flag set | Chrome | Notes | Exact | False codes | Errors |', '| --- | --- | --- | --- | --- | --- |'];
  for (const b of i.bendera) {
    const n = i.nota[b.label];
    if (!n) { out.push(`| ${b.nama} | not measured | | | | |`); continue; }
    const d = n.dir ?? `j19/${b.label}`;
    const k = kiraNota(n.hasil);
    out.push(`| ${b.nama} | ${pautan(n.chrome, `${d}/ringkasan.json`)} | ${pautan(k.jumlah, `${d}/hasil.jsonl`)} | ${pautan(k.tepat, `${d}/hasil.jsonl`)}`
      + ` | ${pautan(k.palsu, `${d}/hasil.jsonl`)} | ${pautan(k.ralat, `${d}/hasil.jsonl`)} |`);
  }
  out.push('', i.dilumpuh?.length
    ? `Codes switched off because the model kept them without support: ${i.dilumpuh.map((x) => `\`${x}\``).join(', ')} (\`config/pemerhatian.json\`, \`dilumpuh\`).`
    : 'No observation code is switched off (`config/pemerhatian.json`).', '');
  return out;
}

/** docs/bukti/j19/ringkasan.json: per flag set, note counts plus the drafts that passed the validator in the 30-student run. */
export function ringkasJ19(i: Input): Record<string, { palsu: number; jumlah: number; tepat: number; ralat: number; draf_lulus: number | null; murid: number | null }> {
  return Object.fromEntries(i.bendera.filter((b) => i.nota?.[b.label]).map((b) => {
    const p = i.peranti[b.label];
    return [b.label, { ...kiraNota(i.nota![b.label]!.hasil), draf_lulus: p?.pengesah?.lulus ?? null, murid: p?.pengesah?.murid ?? null }];
  }));
}

const J31 = 'j31/cuba.jsonl';
const jam = (h: number) => `${String(h).padStart(2, '0')}:00`;
/** J31h (D93): one row per timed window. Success = kit shown with source IN_CLOUD; every other kit source is counted by name. */
function seksyenChrome(i: Input): string[] {
  const a = i.awanChrome;
  if (!a?.cubaan.length) return [];
  const out = ['### Timed windows from unmodified Google Chrome', '',
    'Google Chrome stable in a container, no automation flags, one profile per window, the live URL, the English sample class,',
    `one "Write kit" per attempt, attempts ${a.jarak_s} s apart. Every AI Logic call of every attempt is kept with its HTTP status.`, '',
    '| Window (UTC) | Dates | Attempts | Kit from the cloud | Median s, cloud kits | Other kit sources | HTTP statuses of all calls | Request body bytes, median |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |'];
  for (const [nama, [dari, hingga]] of Object.entries(a.tetingkap)) {
    const b = a.cubaan.filter((c) => c.tetingkap === nama);
    if (!b.length) continue;
    const ok = b.filter((c) => c.sumber_kit === 'IN_CLOUD');
    const kira = (x: (string | number)[]) => [...x.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string | number, number>())]
      .sort((p, q) => String(p[0]).localeCompare(String(q[0]))).map(([k, n]) => `${k} × ${n}`).join(', ');
    const lain = kira(b.filter((c) => c.sumber_kit !== 'IN_CLOUD').map((c) => c.sumber_kit ?? 'none'));
    const http = kira(b.flatMap((c) => c.http).map((h) => (h === null ? 'no answer' : h)));
    const bait = b.map((c) => c.bait_hantar).filter((x): x is number => x !== null);
    const tarikh = [...new Set(b.map((c) => c.masa.slice(0, 10)))].join(', ');
    out.push(`| ${jam(dari)} to ${jam(hingga)} | ${tarikh} | ${pautan(b.length, J31)} | ${pautan(ok.length, J31)} | `
      + `${ok.length ? pautan(s1(median(ok.map((c) => c.saat ?? 0))), J31) : 'none'} | ${lain || 'none'} | ${pautan(http, J31)} | `
      + `${bait.length ? pautan(median(bait), J31) : 'not measured'} |`);
  }
  out.push('', 'A call with no answer was cancelled by the app at its time limit (`config/ai.json` `had_masa_s`). Only kits with source',
    '`IN_CLOUD` count as from the cloud; when the cloud fails the app falls back and the kit screen names the source.', '');
  return out;
}

const J32 = 'j32/cuba.jsonl';
/** J32u (D106): same harness on a day with no earlier builder calls to the two cloud models; one row per date and window. */
function seksyenJ32(i: Input): string[] {
  const t = Object.entries(i.puncakJ32?.tetingkap ?? {});
  if (!t.length) return [];
  const out = ['### Peak window with no earlier calls that day', '',
    'Same browser and harness as above, at most 6 attempts, on a day when my measurements had sent no earlier call to the two cloud models.', '',
    '| Date and window | Attempts | Kit from the cloud | Median s, cloud kits | Model that answered | HTTP statuses per model |', '| --- | --- | --- | --- | --- | --- |'];
  for (const [kunci, w] of t) {
    const model = Object.entries(w.model_menjawab).map(([m, n]) => `\`${m}\` × ${n}`).join(', ') || 'none';
    const http = Object.entries(w.http).map(([m, k]) => `\`${m}\`: ${Object.entries(k).map(([s, n]) => `${s} × ${n}`).join(', ')}`).join('; ');
    out.push(`| ${kunci.replace(' puncak', ', peak').replace(' luar', ', off-peak')}, ${w.dari.slice(11, 16)} to ${w.hingga.slice(11, 16)} UTC | ${pautan(w.n, J32)} | ${pautan(w.k, J32)} | ${w.median_s != null ? pautan(s1(w.median_s), J32) : 'none'} | ${model} | ${pautan(http || 'none', J32)} |`);
  }
  out.push('');
  return out;
}

const R57 = 'r57/kit.jsonl';
const R57H = 'r57/hidup.json';
/** R61 (D130): the live kit runs of R57h, one row per kit.jsonl line; request details only for the run hidup.json describes. */
function seksyenR57(i: Input): string[] {
  const r = i.hidupR57;
  if (!r?.larian.length) return [];
  const out = ['### Live app after the time limit change', '',
    `Each cloud attempt now has ${r.had_masa_s} s and ${r.cuba_semula ? `${r.cuba_semula} retry` : 'no retry'} on the same model (\`config/ai.json\`). Kit runs on the live app after the deploy,`,
    'unmodified Google Chrome, the judge path. A run that is not `IN_CLOUD` is listed with the source the kit screen named.', '',
    '| Time (UTC) | Tag | Kit source | Model | Seconds, click to kit | AI Logic call, ms | HTTP | App Check HTTP | Pupil names and canary values in the request |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |'];
  for (const l of r.larian) {
    const k = r.hidup && r.hidup.tag === l.tag && l.ok ? r.hidup.kit : null;
    const butir = k ? [k.ms_panggilan_ai_logic, k.http_ai_logic.join(', '), k.app_check_http.join(', '), k.nama_murid_dalam_badan + k.kanari_dalam_badan]
      .map((x) => pautan(x, R57H)) : Array<string>(4).fill('not kept');
    out.push(`| ${pautan(l.t.slice(0, 16).replace('T', ' '), R57)} | ${pautan(l.tag, R57)} | ${pautan(`\`${l.sumber}\``, R57)} | \`${l.model}\` | ${pautan(s1(l.saat), R57)} | ${butir.join(' | ')} |`);
  }
  out.push('');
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
    // J26 (D89): the flag sets of one `peranti` run share one Chrome profile, so an equal manifest can be the earlier set's model left
    // in the profile (D82). It does not show that the flags used the same model, so no such claim is written.
    out.push('The flag sets above share one Chrome profile in a run, so their component manifests are the same folder. A later flag set',
      'can store its model outside that folder (seen with a fresh profile), so the manifest does not identify the model each set used.', '');
  }

  out.push(...seksyenNota(i));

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
      ...(i.ringkasan?.kelas.filter((k) => k.bahasa_contoh === 'en') ?? []).map((k) =>
        `| Class summary bytes (limit ${i.ringkasan?.had_bait}), English sample class of ${k.murid} | ${pautan(k.bait_ringkasan, 'j28/ringkasan-bait.json')} |`),
      `| Request body bytes, summary + prompt (${a.masa.slice(0, 10)}) | ${pautan(a.bait_badan_ai_logic.join(', '), 'j9/awan/kit-hidup.json')} |`,
      `| Student names found in the request body | ${pautan(a.medan_murid_dalam_badan, 'j9/awan/kit-hidup.json')} |`,
      `| Canary values found in the request body | ${pautan(a.kanari_dalam_badan, 'j9/awan/kit-hidup.json')} |`);
    if (a.saat_ke_kit != null) out.push(`| Seconds from opening the URL to the kit on screen | ${pautan(a.saat_ke_kit, 'j9/awan/kit-hidup.json')} |`);
    out.push('', 'The outbound gate blocks a class summary over the limit before any request is made. The request body adds the kit'
      + ' prompt and the response schema around that summary, so it is larger and is not what the limit measures.', '');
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

  out.push(...seksyenChrome(i));
  out.push(...seksyenJ32(i));
  out.push(...seksyenR57(i));

  out.push('## GPU', '', ...seksyenGpu(i.gpu));
  return out.join('\n');
}

/** `207.9` → `3 min 28 s`. */
const minSaat = (s: number) => `${Math.floor(Math.round(s) / 60)} min ${Math.round(s) % 60} s`;

/** GPU run (docs/bukti/j9/gpu.json). Every number the README gives for it is printed here (D147). */
export function seksyenGpu(g: Gpu | null): string[] {
  if (!g) return ['Not measured on GPU. All device numbers above are CPU-only.', ''];
  const f = 'j9/gpu.json';
  const kepala = `${g.peranti}, Chrome ${g.chrome}${g.versi_laman ? `, app ${g.versi_laman}` : ''}${g.masa_utc ? `, ${g.masa_utc}` : ''}`;
  const kelas = g.jumlah_s != null ? ` in ${pautan(`${s1(g.jumlah_s)} s`, f)} (${minSaat(g.jumlah_s)})` : '';
  const lulus = g.lulus_pengesah != null
    ? ` ${pautan(g.lulus_pengesah, f)} passed the validator${g.templat ? `; the other ${g.templat} rows use kit phrases` : ''}.`
    : '';
  const jurang = g.saat_setiap_murid?.length
    ? `, from the ${g.saat_setiap_murid.length} gaps between the app's ${g.murid} progress updates`
    : '';
  const out = [
    `${kepala}: ${g.murid} drafts${kelas}.${lulus} Per pupil: median ${pautan(`${s1(g.median_s)} s`, f)}, max ${pautan(`${s1(g.maks_s)} s`, f)}${jurang}.`,
    '',
  ];
  if (g.muat_turun_pertama_s != null) {
    out.push(`First setup and model download: ${pautan(`${Math.round(g.muat_turun_pertama_s)} s`, f)} (${Math.round(g.muat_turun_pertama_s / 60)} min).`
      + (g.nota_muat_turun ? ` ${g.nota_muat_turun}` : ''), '');
  }
  return out;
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
    if (pg) {
      p.pengesah = { murid: pg.murid, lulus: pg.lulus, ditolak: pg.ditolak.length };
      // Older runs have no `sebab_en` (validator messages); they list nothing here rather than guess a reason.
      const sebab = pg.ditolak.filter((x): x is { muridId: string; sebab_en: string[] } => !!x && typeof x === 'object' && Array.isArray((x as { sebab_en?: unknown }).sebab_en))
        .map((x) => ({ murid: x.muridId, sebab: x.sebab_en.map((m) => /\(([^)]*)\)/.exec(m)?.[1] ?? m).join('; ') || 'no draft from the model (error)' }));
      if (sebab.length) p.pengesah.sebab = sebab;
    }
    // J39 (D111): j33 keys = lalai (Chrome default) and bendera (the flag run); config/ukuran.json labels = lalai, gemma4.
    const j33 = baca<Record<string, { lulus: number; jumlah: number; ditolak: { muridId: string; sebab_en: string[] }[] }>>('docs/bukti/j33/ringkasan.json');
    const s33 = j33?.[b.label === 'lalai' ? 'lalai' : 'bendera'];
    if (s33) p.semasa = { lulus: s33.lulus, jumlah: s33.jumlah, sebab: s33.ditolak.map((x) => ({ murid: x.muridId, sebab: x.sebab_en.join('; ') })) };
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
  const nota = Object.fromEntries(bendera.map((b): [string, Nota | null] => {
    // J38 (D104): the larger labelled set is measured into j38/; j19/ stays as the J19h record.
    const dir = [`j38/${b.label}`, `j19/${b.label}`].find((x) => existsSync(join(akar, 'docs/bukti', x, 'hasil.jsonl')));
    const r = dir ? baca<{ chrome: string }>(`docs/bukti/${dir}/ringkasan.json`) : null;
    if (!dir || !r) return [b.label, null];
    return [b.label, { chrome: r.chrome, dir, hasil: readFileSync(join(akar, 'docs/bukti', dir, 'hasil.jsonl'), 'utf8').split('\n').filter((x) => x.trim()).map((x) => JSON.parse(x) as BacaanNota) }];
  }));
  const j31 = join(akar, 'docs/bukti', J31);
  const awanChrome = existsSync(j31) ? {
    cubaan: readFileSync(j31, 'utf8').split('\n').filter((x) => x.trim()).map((x) => JSON.parse(x) as CubaanChrome),
    ...(({ tetingkap, jarak_s }) => ({ tetingkap, jarak_s }))(baca<{ awan_chrome: { tetingkap: Record<string, [number, number]>; jarak_s: number } }>('config/ukuran.json')!.awan_chrome),
  } : null;
  const dilumpuh = (baca<{ kod: { kod: string; dilumpuh?: boolean }[] }>('config/pemerhatian.json')?.kod ?? []).filter((k) => k.dilumpuh).map((k) => k.kod);
  return { bendera, peranti, nota, dilumpuh, awan: baca<KitHidup>('docs/bukti/j9/awan/kit-hidup.json'), awan20: a20 ? (Array.isArray(a20) ? a20 : a20.cubaan) : null,
    awanLain, gpu: baca<Gpu>('docs/bukti/j9/gpu.json'), ringkasan: baca<Ringkasan>('docs/bukti/j28/ringkasan-bait.json'), awanChrome,
    puncakJ32: baca<HasilJ32>('docs/bukti/j32/hasil.json'), hidupR57: bacaR57(akar, baca) };
}

function bacaR57(akar: string, baca: <T>(f: string) => T | null): Input['hidupR57'] {
  const f = join(akar, 'docs/bukti', R57);
  if (!existsSync(f)) return null;
  const ai = baca<{ had_masa_s: number; cuba_semula: number }>('config/ai.json')!;
  return { larian: readFileSync(f, 'utf8').split('\n').filter((x) => x.trim()).map((x) => JSON.parse(x) as LarianR57),
    hidup: baca<HidupR57>(`docs/bukti/${R57H}`), had_masa_s: ai.had_masa_s, cuba_semula: ai.cuba_semula };
}

if (import.meta.main) {
  const i = bacaInput(new URL('..', import.meta.url).pathname);
  const j38 = () => ringkasJ38({ ...i, nota: Object.fromEntries(Object.entries(i.nota ?? {}).map(([k, n]) => [k, n?.dir?.startsWith('j38/') ? n : null])) },
    ['writes_well', 'short_sentences']);
  process.stdout.write(process.argv.includes('--ringkas-j38') ? `${JSON.stringify(j38(), null, 2)}\n` : `${janaUkuran(i)}\n`);
}
