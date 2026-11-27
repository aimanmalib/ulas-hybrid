// J32u (D106): peak-window cloud kit evidence in the J32u format, from the raw rows that scripts/ukur-awan-chrome.ts writes
// (the J31h harness, unmodified Google Chrome, the live URL). One row per attempt in docs/bukti/j32/cuba.jsonl:
//   masa, tetingkap, http (model -> HTTP status of every call to it, null = no answer), model_menjawab (model of the first HTTP 200,
//   null when none), sumber_kit, tempoh_s, had_harian ([{model, limit}] read from a 429 message only when the stored message names it),
//   app_check_http, nama_murid_dalam_badan, kanari_dalam_badan. No tokens, no headers, no request bodies.
// docs/bukti/j32/hasil.json = per window: attempts, kits from the cloud, which model answered, daily limits seen.
//   node scripts/j32u.ts <raw cuba.jsonl> <docs/bukti/j32/cuba.jsonl> <docs/bukti/j32/hasil.json>   (appends, then rewrites hasil.json)
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface Mentah {
  masa: string; tetingkap: string | null; http: (number | null)[]; model_setiap: string[]; badan: string[];
  saat: number | null; sumber_kit: string | null; app_check_http: number[]; nama_murid_dalam_badan: number; kanari_dalam_badan: number;
}
export interface CubaJ32 {
  masa: string; tetingkap: string | null; http: Record<string, (number | null)[]>; model_menjawab: string | null; sumber_kit: string | null;
  tempoh_s: number | null; had_harian: { model: string; limit: number }[]; app_check_http: number[];
  nama_murid_dalam_badan: number; kanari_dalam_badan: number;
}

/** "limit: 20, model: gemini-3.8-flash" in a quota message; nothing is assumed when the stored message is cut before it. */
export function hadHarian(badan: string[]): { model: string; limit: number }[] {
  const out = new Map<string, number>();
  for (const b of badan) for (const m of b.matchAll(/limit:\s*(\d+),\s*model:\s*([\w.-]+)/g)) out.set(m[2]!, Number(m[1]));
  return [...out].map(([model, limit]) => ({ model, limit }));
}

export function tukar(m: Mentah): CubaJ32 {
  const http: Record<string, (number | null)[]> = {};
  m.model_setiap.forEach((model, i) => (http[model] ??= []).push(m.http[i] ?? null));
  const i200 = m.http.indexOf(200);
  return {
    masa: m.masa, tetingkap: m.tetingkap, http, model_menjawab: i200 >= 0 ? m.model_setiap[i200] ?? null : null, sumber_kit: m.sumber_kit,
    tempoh_s: m.saat, had_harian: hadHarian(m.badan), app_check_http: m.app_check_http,
    nama_murid_dalam_badan: m.nama_murid_dalam_badan, kanari_dalam_badan: m.kanari_dalam_badan,
  };
}

/** Per (date, window): attempts n, kits from the cloud k, median seconds of those kits, answering models and the daily limits seen. */
export function ringkasJ32(baris: CubaJ32[]) {
  const tetingkap: Record<string, { n: number; k: number; median_s: number | null; model_menjawab: Record<string, number>; had_harian: { model: string; limit: number }[];
    http: Record<string, Record<string, number>>; dari: string; hingga: string }> = {};
  for (const b of baris) {
    const kunci = `${b.masa.slice(0, 10)} ${b.tetingkap ?? 'none'}`;
    const t = (tetingkap[kunci] ??= { n: 0, k: 0, median_s: null, model_menjawab: {}, had_harian: [], http: {}, dari: b.masa, hingga: b.masa });
    t.n++;
    if (b.sumber_kit === 'IN_CLOUD') t.k++;
    if (b.model_menjawab) t.model_menjawab[b.model_menjawab] = (t.model_menjawab[b.model_menjawab] ?? 0) + 1;
    for (const h of b.had_harian) if (!t.had_harian.some((x) => x.model === h.model)) t.had_harian.push(h);
    for (const [model, kod] of Object.entries(b.http)) {
      const m = (t.http[model] ??= {});
      for (const s of kod) m[String(s ?? 'no answer')] = (m[String(s ?? 'no answer')] ?? 0) + 1;
    }
    t.hingga = b.masa;
  }
  for (const [kunci, t] of Object.entries(tetingkap)) {
    const s = baris.filter((b) => `${b.masa.slice(0, 10)} ${b.tetingkap ?? 'none'}` === kunci && b.sumber_kit === 'IN_CLOUD' && b.tempoh_s !== null)
      .map((b) => b.tempoh_s!).sort((a, b) => a - b);
    t.median_s = s.length ? (s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2) : null;
  }
  return {
    keterangan: 'J32u (D106): unmodified Google Chrome stable in a container, the live URL, English sample class, one cloud kit per attempt,'
      + ' at most 6 attempts per date and window. k = kits shown with source IN_CLOUD.',
    tetingkap,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [, , masuk, cuba, hasil] = process.argv;
  const baru = readFileSync(masuk!, 'utf8').split('\n').filter((x) => x.trim()).map((x) => tukar(JSON.parse(x) as Mentah));
  if (baru.length) appendFileSync(cuba!, baru.map((b) => `${JSON.stringify(b)}\n`).join(''));
  const semua = existsSync(cuba!) ? readFileSync(cuba!, 'utf8').split('\n').filter((x) => x.trim()).map((x) => JSON.parse(x) as CubaJ32) : [];
  writeFileSync(hasil!, `${JSON.stringify(ringkasJ32(semua), null, 1)}\n`);
  console.log(`${cuba}: +${baru.length}, ${semua.filter((b) => b.sumber_kit === 'IN_CLOUD').length}/${semua.length} IN_CLOUD`);
}
