// R57h (juri J57, D128): ONE live cloud kit on the deployed URL from unmodified Google Chrome (container deploy/chrome, same harness as
// J31h/J32u: Xvfb, CDP only, no automation flags), recorded for the v7 video (R60). Juri path, English: Try the sample class -> Next:
// class context -> Check what leaves -> Write kit, then the log screen. Exactly one attempt per run, no reload, no retry: the project
// may make at most 2 live kit runs (PELAN rule 1), and the host wrapper scripts/kit-hidup-r57.sh writes the docs/bukti/r57/kit.jsonl row
// before this script starts.
//   host: bash scripts/kit-hidup-r57.sh <tag>        (runs this file in the container through deploy/chrome/rakam.sh)
// Writes to $KELUAR: hasil.json (sources, model, seconds, statuses; no tokens, no bodies), frames/*.jpg + frames.txt (CDP screencast,
// 1920x1080; the wrapper turns them into kit-hidup.mp4), kit-1920.png, keluar-1920.png, d-kit-hidup.png, d-keluar-hidup.png (1440x900 @2x
// full page, same size as the video stills in docs/media/video/work/aset).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bukaChrome, log, pembantuUi, tidur } from '../e2e/nano/chrome.ts';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..');
const baca = <T>(f: string): T => JSON.parse(readFileSync(join(akar, f), 'utf8')) as T;
const en = baca<Record<string, string>>('src/i18n/en.json');
const ai = baca<{ bajet_tunggu_awan_maks_s: number; sandaran_peranti: { had_masa_s: number } }>('config/ai.json');
const keluarCfg = baca<{ url_awan: string }>('config/keluar.json');
const contoh = baca<{ kanari: { nilai: string }[] }>('config/contoh.json');
const kelasCfg = baca<{ contoh_ikut_bahasa: Record<string, string> }>('config/kelas.json');
const nama = baca<{ murid: { nama: string }[] }>(`data/contoh/${kelasCfg.contoh_ikut_bahasa.en}.json`).murid.map((m) => m.nama.toLowerCase());
const URL_HIDUP = process.env.URL ?? readFileSync(join(akar, 'deploy/url-hantar.txt'), 'utf8').trim();
const KELUAR = process.env.KELUAR ?? '/keluar';
const BINGKAI = join(KELUAR, 'frames');
mkdirSync(BINGKAI, { recursive: true });

const c = await bukaChrome({ profil: process.env.PROFIL ?? '/profil', keluar: KELUAR, bendera: [] });
const { klik, klikTunggu, tunggu } = pembantuUi(c.nilai, { gulung: true });
log('chrome', c.versi.product);

// AI Logic + App Check POSTs: model, status, milliseconds, and whether a sample name or canary value was in the body (count only).
type Pgl = { jenis: 'ai' | 'appcheck'; model: string; http: number | null; t0: number; ms: number | null; teks: string };
const pgl = new Map<string, Pgl>();
// Screencast frames with their capture time (seconds, CDP clock), acknowledged one by one.
const bingkai: { fail: string; t: number }[] = [];
c.pada((m) => {
  if (m.method === 'Page.screencastFrame') {
    const p = m.params as { data: string; sessionId: number; metadata: { timestamp: number } };
    const fail = `f${String(bingkai.length).padStart(5, '0')}.jpg`;
    writeFileSync(join(BINGKAI, fail), Buffer.from(p.data, 'base64'));
    bingkai.push({ fail, t: p.metadata.timestamp });
    void c.cdp('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => undefined);
    return;
  }
  const p = m.params as { requestId: string; timestamp: number; request: { url: string; method: string; postData?: string }; response: { status: number } } | undefined;
  if (!p) return;
  if (m.method === 'Network.requestWillBeSent' && p.request.method === 'POST') {
    const u = new URL(p.request.url);
    const jenis = u.hostname === keluarCfg.url_awan ? 'ai' : u.hostname.endsWith('firebaseappcheck.googleapis.com') ? 'appcheck' : null;
    if (jenis) pgl.set(p.requestId, { jenis, model: /models\/([^:/]+):/.exec(u.pathname)?.[1] ?? '', http: null, t0: Number(p.timestamp), ms: null, teks: String(p.request.postData ?? '').toLowerCase() });
  }
  const x = pgl.get(p.requestId);
  if (!x) return;
  if (m.method === 'Network.responseReceived') x.http = p.response.status;
  if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') x.ms = Math.round((Number(p.timestamp) - x.t0) * 1000);
});

const pandang = (w: number, h: number, dpr: number) => c.cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false });
/** CDP call that gives up after `s` seconds (a capture during navigation can hang). */
const dalamMasa = <T>(p: Promise<T>, s: number, nama: string) =>
  Promise.race([p, new Promise<never>((_, g) => setTimeout(() => g(new Error(`tamat masa ${s}s: ${nama}`)), s * 1000))]);
async function penuh(fail: string, lebar: number) {
  // Full page = viewport as tall as the content, then a plain viewport capture (captureBeyondViewport hangs under Xvfb).
  await pandang(lebar, 1080, 1);
  await tidur(800);
  const tinggi = await c.nilai<number>('document.documentElement.scrollHeight');
  await pandang(lebar, Math.min(tinggi, 8000), 1);
  await tidur(1500);
  const { data } = await dalamMasa(c.cdp('Page.captureScreenshot', { format: 'png' }), 60, fail) as { data: string };
  writeFileSync(join(KELUAR, fail), Buffer.from(data, 'base64'));
  await pandang(lebar, 1080, 1);
}
// The app moves focus to <main> after each step change; the driver drops that ring before a still (no user would see it after a click).
const tanpaFokus = () => c.nilai('document.activeElement instanceof HTMLElement && document.activeElement.blur(), true');

const mula = new Date();
let saat: number | null = null;
let sumber: string | null = null;
let ralat = '';
let akhirVideo: number | null = null;
await pandang(1920, 1080, 1);
await c.cdp('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: 1920, maxHeight: 1080 });
try {
  await c.buka(URL_HIDUP, 4000);
  await klikTunggu(en['app.bahasa.en']!);
  await klikTunggu(en['laman.contoh']!);
  await tunggu('!!document.querySelector("table")', 30, 'jadual murid');
  await tidur(1500);
  await klikTunggu(en['murid.seterusnya']!);
  await tidur(1500);
  if (await klik(en['keluar.panel_buka']!)) await tidur(3500);
  await klikTunggu(en['konteks.simpan']!);
  await tidur(800);
  await klikTunggu(en['konteks.tulis_kit']!);
  const hadS = ai.bajet_tunggu_awan_maks_s + ai.sandaran_peranti.had_masa_s + 60;
  saat = Math.round((await tunggu('!![...document.querySelectorAll("[data-sumber]")].find((e) => e.offsetParent !== null)', hadS, 'kit')) * 10) / 10;
  sumber = await c.nilai<string>('[...document.querySelectorAll("[data-sumber]")].find((e) => e.offsetParent !== null).dataset.sumber');
  log('kit', sumber, saat);
  await tanpaFokus();
  await tidur(4000);
  await c.tangkap(join(KELUAR, 'kit-1920.png'));
  await c.nilai('window.scrollBy({ top: 700, behavior: "smooth" })');
  await tidur(3000);
  await c.nilai('window.scrollTo({ top: 0 })');
  await klikTunggu(en['nav.keluar']!);
  await tanpaFokus();
  await tidur(3500);
  await c.tangkap(join(KELUAR, 'keluar-1920.png'));
  // The screencast keeps running during the full-page stills (without it, captures hang under Xvfb); the video ends here.
  akhirVideo = bingkai.length;
  // Video stills at the size of docs/media/video/work/aset (1440x900 @2x, full page).
  await penuh('keluar-penuh-1920.png', 1920);
  // The log screen has no step bar; the browser Back button returns to the kit screen (state kept in memory).
  await dalamMasa(c.nilai('history.back(), true'), 20, 'kembali');
  await tunggu('!![...document.querySelectorAll("[data-sumber]")].find((e) => e.offsetParent !== null)', 30, 'kit semula');
  await tidur(2500);
  await tanpaFokus();
  await penuh('kit-penuh-1920.png', 1920);
  await c.cdp('Page.stopScreencast');
} catch (e) {
  ralat = String(e).split('\n')[0]!.slice(0, 200);
  await c.cdp('Page.stopScreencast').catch(() => undefined);
  await c.tangkap(join(KELUAR, 'ralat-1920.png')).catch(() => undefined);
}
await tidur(1000);
const semua = [...pgl.values()];
const aiP = semua.filter((p) => p.jenis === 'ai');
const teks = aiP.map((p) => p.teks).join('\n');
const jawab = aiP.find((p) => p.http === 200);
const hasil = {
  t: mula.toISOString(), url: URL_HIDUP, chrome: c.versi.product, bahasa: 'en',
  sumber, saat, ok: sumber === 'IN_CLOUD', model: jawab?.model ?? aiP.at(-1)?.model ?? null,
  ai_logic: aiP.map((p) => ({ model: p.model, http: p.http, ms: p.ms })),
  app_check_http: semua.filter((p) => p.jenis === 'appcheck').map((p) => p.http),
  nama_murid_dalam_badan: nama.filter((n) => teks.includes(n)).length,
  kanari_dalam_badan: contoh.kanari.filter((k) => teks.includes(k.nilai.toLowerCase())).length,
  bingkai: bingkai.length, ralat_konsol: c.konsol.map((k) => k.teks).slice(0, 10), ralat,
};
writeFileSync(join(KELUAR, 'frames.txt'), bingkai.slice(0, akhirVideo ?? bingkai.length).map((b, i) => `file 'frames/${b.fail}'\nduration ${Math.max(0.01, ((bingkai[i + 1]?.t ?? b.t + 0.5) - b.t)).toFixed(3)}\n`).join(''));
writeFileSync(join(KELUAR, 'hasil.json'), `${JSON.stringify(hasil, null, 1)}\n`);
log('hasil', JSON.stringify(hasil));
await c.tutup();
