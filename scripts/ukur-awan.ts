// J2h (D65): timed cloud measurement. One attempt per call, so the shared browser slot is released between attempts:
//   node scripts/ukur-awan.ts cubaan <file.jsonl> [url]   one fresh browser context, sample class, one real cloud kit; appends one line
//   node scripts/ukur-awan.ts tulis <file.jsonl> <out.json>  writes { cubaan: [...] } (D60 §3 shape) plus the success rate
// Driver: bash scripts/ukur-semua.sh awan20 (20 attempts, 3 minutes apart, only inside the 17:00 to 19:00 UTC window).
// J31h (D88): `chrome` = unmodified Google Chrome in the deploy/chrome container = scripts/ukur-awan-chrome.ts, driven by bash scripts/ukur-semua.sh awan-chrome.
// No request bodies, headers or keys are stored: only status, model name from the URL path, byte counts and the field/canary checks.
// App Check: by default the attempt goes through reCAPTCHA Enterprise like any visitor. reCAPTCHA can score this headless host browser
// as automated ("App attestation failed", HTTP 403, then AI Logic 401): that is recorded as such (app_check_http), not hidden. An App
// Check debug token registered by the owner in the Firebase console (Firebase's documented route for automated tests) may be given in
// env ULAS_APPCHECK_DEBUG_TOKEN; it is injected into the page only, never stored, and the line records app_check = "debug_token".
import { chromium } from '@playwright/test';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import ai from '../config/ai.json' with { type: 'json' };
import kelasCfg from '../config/kelas.json' with { type: 'json' };
import keluarCfg from '../config/keluar.json' with { type: 'json' };
import contoh from '../config/contoh.json' with { type: 'json' };
import { bukaKitContoh } from './aliran-kit.ts';

const [langkah, fail, arg3] = process.argv.slice(2);
if (!fail || (langkah !== 'cubaan' && langkah !== 'tulis')) {
  console.error('guna: ukur-awan.ts cubaan <fail.jsonl> [url] | tulis <fail.jsonl> <keluar.json>');
  process.exit(2);
}

// Longest the app itself can take: every model, every retry, each with its own time limit, plus the largest backoff between tries.
const tiapModel = ai.cuba_semula + 1;
const hadMs = ai.model_awan.length * tiapModel * (ai.had_masa_s * 1000 + ai.undur.maks_ms) + 30_000;

if (langkah === 'tulis') {
  const cubaan = readFileSync(fail, 'utf8').trim().split('\n').filter(Boolean).map((b) => JSON.parse(b) as { http: number | null });
  const berjaya = cubaan.filter((c) => c.http === 200).length;
  const hasil = {
    keterangan: 'J2h (D65): fresh Chromium context per attempt on the live URL, sample class, one cloud kit each. http = status of the last AI Logic request in the attempt; cubaan_ke = number of AI Logic requests (1 = first try succeeded).',
    url: readFileSync(new URL('../deploy/url-hantar.txt', import.meta.url), 'utf8').trim(),
    model_awan: ai.model_awan,
    kadar_kejayaan: { berjaya, jumlah: cubaan.length },
    cubaan,
  };
  writeFileSync(arg3, JSON.stringify(hasil, null, 1) + '\n');
  console.log(`${arg3}: ${berjaya}/${cubaan.length} http 200`);
  process.exit(0);
}

const url = arg3 ?? readFileSync(new URL('../deploy/url-hantar.txt', import.meta.url), 'utf8').trim();
const murid = JSON.parse(readFileSync(new URL(`../data/contoh/${kelasCfg.contoh_ikut_bahasa.ms}.json`, import.meta.url), 'utf8')) as { murid: { nama: string }[] };
const nama = murid.murid.map((m) => m.nama.toLowerCase());

interface Panggilan { model: string; http: number | null; bait: number; bait_jawapan: number | null; badan: string }
const panggilan: Panggilan[] = [];
const pelayar = await chromium.launch({ channel: process.env.SALURAN_CHROME || undefined });
const konteks = await pelayar.newContext({ viewport: { width: 1440, height: 900 } });
const tokenDebug = process.env.ULAS_APPCHECK_DEBUG_TOKEN ?? '';
if (tokenDebug) await konteks.addInitScript((t) => { (globalThis as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN: string }).FIREBASE_APPCHECK_DEBUG_TOKEN = t; }, tokenDebug);
const page = await konteks.newPage();
const appCheck: number[] = [];
page.on('response', (res) => {
  if (new URL(res.url()).hostname.endsWith('firebaseappcheck.googleapis.com') && res.request().method() === 'POST') appCheck.push(res.status());
});
page.on('requestfinished', async (req) => {
  const u = new URL(req.url());
  if (u.hostname !== keluarCfg.url_awan) return;
  const badan = req.postData() ?? '';
  const res = await req.response().catch(() => null);
  const jawapan = res ? await res.body().catch(() => null) : null;
  panggilan.push({ model: /models\/([^:/]+):/.exec(u.pathname)?.[1] ?? '', http: res?.status() ?? null, bait: Buffer.byteLength(badan), bait_jawapan: jawapan?.length ?? null, badan: badan.toLowerCase() });
});
page.on('requestfailed', (req) => {
  const u = new URL(req.url());
  if (u.hostname !== keluarCfg.url_awan) return;
  panggilan.push({ model: /models\/([^:/]+):/.exec(u.pathname)?.[1] ?? '', http: null, bait: Buffer.byteLength(req.postData() ?? ''), bait_jawapan: null, badan: (req.postData() ?? '').toLowerCase() });
});

const mula = Date.now();
let ralat = '';
let saat: number | null = null;
let sumber: string | null = null;
try {
  await bukaKitContoh(page, url);
  const sel = page.locator('[data-sumber]:visible').first();
  await sel.waitFor({ timeout: hadMs });
  saat = Math.round((Date.now() - mula) / 100) / 10;
  sumber = await sel.getAttribute('data-sumber');
  await page.waitForTimeout(1000);
} catch (e) {
  ralat = String(e).split('\n')[0];
}
await konteks.close();
await pelayar.close();

const akhir = panggilan.at(-1);
const semua = panggilan.map((p) => p.badan).join('\n');
const baris = {
  masa: new Date(mula).toISOString(),
  model: akhir?.model ?? null,
  cubaan_ke: panggilan.length,
  http: akhir?.http ?? null,
  http_semua: panggilan.map((p) => p.http),
  saat,
  bait: akhir?.bait ?? null,
  bait_jawapan: akhir?.bait_jawapan ?? null,
  sumber_kit: sumber,
  app_check: tokenDebug ? 'debug_token' : 'recaptcha_enterprise',
  app_check_http: appCheck,
  medan_murid_dalam_badan: nama.filter((n) => semua.includes(n)).length,
  kanari_dalam_badan: contoh.kanari.filter((k) => semua.includes(k.nilai.toLowerCase())).length,
  ralat,
};
appendFileSync(fail, JSON.stringify(baris) + '\n');
console.log(JSON.stringify(baris));
