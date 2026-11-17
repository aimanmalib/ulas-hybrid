// Bukti P3b + J1h (PRD §2.2, §4.3): kit sebenar dari URL hidup dalam konteks pelayar baharu (inkognito). Merekod HAR, mengira permintaan ke
// hos AI Logic, saiz badan dan medan murid, dan mengambil tangkapan skrin Kit. Tiada awan dipalsukan: ini memanggil projek Firebase sebenar.
// Guna (di hos): node scripts/bukti-kit-hidup.ts [url] [folder-keluar]
// HAR yang disimpan ditapis: pengepala token (App Check, kuki) dan nilai kunci dalam URL (`key=`, `k=`) dibuang dan badan jawapan dikekalkan hanya untuk permintaan AI Logic.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import ms from '../src/i18n/ms.json' with { type: 'json' };
import kelasCfg from '../config/kelas.json' with { type: 'json' };
import keluarCfg from '../config/keluar.json' with { type: 'json' };
import contoh from '../config/contoh.json' with { type: 'json' };
import { tapisKunciHar } from './tapis-har.ts';

const url = process.argv[2] ?? readFileSync(new URL('../deploy/url-hantar.txt', import.meta.url), 'utf8').trim();
const keluar = process.argv[3] ?? 'docs/bukti/p3b';
mkdirSync(keluar, { recursive: true });
const harMentah = `${process.env.TMPDIR ?? '/tmp'}/ulas-kit-hidup-${process.pid}.har`;

const fail = new URL(`../data/contoh/${kelasCfg.contoh_ikut_bahasa.ms}.json`, import.meta.url);
const nama = (JSON.parse(readFileSync(fail, 'utf8')) as { murid: { nama: string }[] }).murid.map((m) => m.nama);

const pelayar = await chromium.launch({ channel: process.env.SALURAN_CHROME || undefined });
const konteks = await pelayar.newContext({ viewport: { width: 1440, height: 900 }, recordHar: { path: harMentah, content: 'embed' } });
const page = await konteks.newPage();
const konsol: string[] = [];
page.on('console', (m) => m.type() === 'error' && konsol.push(m.text()));
const mula = Date.now();
let ralat = '';
let saatKit: number | null = null;
try {
  await page.goto(url);
  await page.getByRole('button', { name: ms['app.bahasa.ms'] }).click();
  await page.getByRole('button', { name: ms['laman.contoh'] }).click();
  await page.getByRole('table').waitFor();
  await page.getByRole('link', { name: ms['murid.seterusnya'] }).click();
  await page.getByLabel(ms['konteks.topik']).fill('Puisi');
  await page.getByRole('button', { name: ms['konteks.simpan'] }).click();
  await page.getByRole('button', { name: ms['konteks.tulis_kit'] }).click();
  await page.getByRole('heading', { level: 1, name: ms['kit.tajuk'] }).waitFor();
  await page.locator('[data-sumber]:visible').first().waitFor({ timeout: 150_000 });
  saatKit = Math.round((Date.now() - mula) / 1000);
  await page.waitForTimeout(3000);
} catch (e) {
  ralat = String(e);
}
const sumber = await page.locator('[data-sumber]:visible').first().getAttribute('data-sumber').catch(() => null);
await page.screenshot({ path: `${keluar}/kit-hidup-1440.png`, fullPage: true });
await konteks.close();
await pelayar.close();

interface Entri {
  request: { url: string; method: string; headers: { name: string; value: string }[]; cookies: unknown[]; postData?: { text?: string } };
  response: { status: number; headers: { name: string; value: string }[]; cookies: unknown[]; content: { text?: string; size: number } };
}
const har = JSON.parse(readFileSync(harMentah, 'utf8')) as { log: { entries: Entri[] } };
const ai = har.log.entries.filter((e) => new URL(e.request.url).hostname === keluarCfg.url_awan);
// J1h: pertukaran token App Check (reCAPTCHA Enterprise) dan bundle utama yang dihidang (versi deploy).
const appCheck = har.log.entries.filter((e) => new URL(e.request.url).hostname.endsWith('firebaseappcheck.googleapis.com'));
const bundle = [...new Set(har.log.entries.map((e) => new URL(e.request.url)).filter((u) => u.href.startsWith(new URL('/assets/index-', url).href) && u.pathname.endsWith('.js')).map((u) => u.pathname))];
const sulit = /^(x-firebase-appcheck|cookie|set-cookie|authorization|x-goog-api-key)$/i;
for (const e of har.log.entries) {
  e.request.headers = e.request.headers.map((h) => (sulit.test(h.name) ? { ...h, value: '[dibuang]' } : h));
  e.response.headers = e.response.headers.map((h) => (sulit.test(h.name) ? { ...h, value: '[dibuang]' } : h));
  e.request.cookies = [];
  e.response.cookies = [];
  if (new URL(e.request.url).hostname !== keluarCfg.url_awan) {
    delete e.response.content.text;
    if (e.request.postData) e.request.postData.text = '[dibuang]';
  }
}
tapisKunciHar(har);
writeFileSync(`${keluar}/kit-hidup.har`, JSON.stringify(har, null, 1) + '\n');

const semua = ai.map((e) => (e.request.postData?.text ?? '') + ' ' + e.request.url).join('\n').toLowerCase();
const ringkasan = {
  url,
  masa: new Date(mula).toISOString(),
  sumber_kit: sumber,
  // J9: wall time from opening the URL to the first kit cell on screen (page load + sample class + cloud kit).
  saat_ke_kit: saatKit,
  bundle_utama: bundle,
  status_app_check: appCheck.map((e) => `${e.request.method} ${new URL(e.request.url).pathname.split(':').pop()} ${e.response.status}`),
  permintaan_jumlah: har.log.entries.length,
  hos: [...new Set(har.log.entries.map((e) => new URL(e.request.url).hostname))].sort(),
  permintaan_ai_logic: ai.length,
  status_ai_logic: ai.map((e) => e.response.status),
  bait_badan_ai_logic: ai.map((e) => new TextEncoder().encode(e.request.postData?.text ?? '').length),
  had_bait: keluarCfg.had_bait_permintaan,
  medan_murid_dalam_badan: nama.filter((n) => semua.includes(n.toLowerCase())).length,
  kanari_dalam_badan: contoh.kanari.filter((k) => semua.includes(k.nilai.toLowerCase())).length,
  ralat_konsol: konsol,
  ralat,
};
writeFileSync(`${keluar}/kit-hidup.json`, JSON.stringify(ringkasan, null, 2) + '\n');
console.log(JSON.stringify(ringkasan, null, 2));
