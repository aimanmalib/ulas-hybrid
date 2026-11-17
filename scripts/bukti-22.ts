// Bukti P5h (PRD §2.2): aliran penuh pada URL HIDUP dalam pelayar tanpa model peranti, setiap enjin dalam konteks baharu.
//   chromium (Desktop Chrome 1440, EN): tampal jadual (import) → konteks → kit awan sebenar → jana templat 30 murid → eksport CSV,
//     kemudian kelas contoh → konteks → skrin Kit → "Play the recorded run" (laluan rakaman J3, tanpa awan) → eksport.
//   webkit (iPhone 13, BM): kelas contoh → konteks → kit awan sebenar → jana templat → eksport CSV.
// Direkod setiap enjin: ralat konsol + pageerror dengan hos asal (aplikasi lawan pihak ketiga), permintaan ke hos AI Logic (bilangan,
// bait, nama murid/kanari dalam badan), saat jana templat 30 murid, baris CSV + BOM. Tiada awan dipalsukan; data sintetik sahaja.
// Guna (di hos): node scripts/bukti-22.ts [url] [folder-keluar]
import { chromium, devices, webkit, type Browser, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import ms from '../src/i18n/ms.json' with { type: 'json' };
import en from '../src/i18n/en.json' with { type: 'json' };
import kelasCfg from '../config/kelas.json' with { type: 'json' };
import keluarCfg from '../config/keluar.json' with { type: 'json' };
import contoh from '../config/contoh.json' with { type: 'json' };
import aiCfg from '../config/ai.json' with { type: 'json' };

type Kamus = typeof en;
const url = process.argv[2] ?? readFileSync(new URL('../deploy/url-hantar.txt', import.meta.url), 'utf8').trim();
const keluar = process.argv[3] ?? 'docs/bukti/p5h';
mkdirSync(keluar, { recursive: true });
const hosApp = new URL(url).host;
const isi = (teks: string, n: Record<string, string | number>) => teks.replace(/\{(\w+)\}/g, (_, k: string) => String(n[k]));
const re = (s: string) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

interface Murid {
  nama: string;
  markah: Record<string, number>;
  kehadiran: { hadir: number; jumlah: number };
  nota: string;
}
interface Kelas {
  kelas: { subjek: string; tahap: string; penggal: string; topik: string; komponen: { kod: string; nama: string }[] };
  murid: Murid[];
}
const bacaKelas = (b: 'ms' | 'en') => JSON.parse(readFileSync(new URL(`../data/contoh/${kelasCfg.contoh_ikut_bahasa[b]}.json`, import.meta.url), 'utf8')) as Kelas;

/** Pemerhati satu halaman: ralat konsol (dengan hos asal) dan badan permintaan ke hos AI Logic. */
function perhati(page: Page) {
  const ralat: { teks: string; hos: string; jenis: 'console' | 'pageerror' }[] = [];
  const ai: { status: number | null; bait: number; badan: string }[] = [];
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const u = m.location().url;
    ralat.push({ teks: m.text().slice(0, 300), hos: u ? new URL(u).host : '', jenis: 'console' });
  });
  page.on('pageerror', (e) => ralat.push({ teks: String(e).slice(0, 300), hos: hosApp, jenis: 'pageerror' }));
  page.on('requestfinished', async (req) => {
    if (new URL(req.url()).hostname !== keluarCfg.url_awan) return;
    const badan = req.postData() ?? '';
    const res = await req.response().catch(() => null);
    ai.push({ status: res?.status() ?? null, bait: new TextEncoder().encode(badan).length, badan: badan + ' ' + req.url() });
  });
  return { ralat, ai };
}

async function konteks(page: Page, t: Kamus, k: Kelas['kelas'] | null) {
  await page.getByRole('link', { name: t['murid.seterusnya'] }).click();
  if (k) {
    await page.getByLabel(t['konteks.subjek'], { exact: true }).fill(k.subjek);
    await page.getByLabel(t['konteks.tahap'], { exact: true }).fill(k.tahap);
    await page.getByLabel(t['konteks.penggal'], { exact: true }).fill(k.penggal);
  }
  await page.getByLabel(t['konteks.topik']).fill(k?.topik ?? 'Puisi');
  await page.getByRole('button', { name: t['konteks.simpan'] }).click();
}

// Had tunggu kit = semua model × cubaan × had masa config/ai.json + jarak cuba semula (awan "high demand" = 500 berulang, J2).
const tungguKit = (aiCfg.cuba_semula + 1) * aiCfg.model_awan.length * aiCfg.had_masa_s * 1000 + 60_000;

async function konteksKit(page: Page, t: Kamus, k: Kelas['kelas'] | null) {
  await konteks(page, t, k);
  await page.getByRole('button', { name: t['konteks.tulis_kit'] }).click();
  await page.getByRole('heading', { level: 1, name: t['kit.tajuk'] }).waitFor();
  const mula = Date.now();
  await page.locator('[data-sumber]:visible').first().waitFor({ timeout: tungguKit });
  return { sumber_kit: await page.locator('[data-sumber]:visible').first().getAttribute('data-sumber'), saat_kit: (Date.now() - mula) / 1000 };
}

async function janaTemplat(page: Page, t: Kamus, n: number) {
  await page.getByRole('link', { name: isi(t['kit.jana_ulasan'], { n }) }).click();
  await page.getByRole('heading', { level: 1, name: t['ulasan.tajuk'] }).waitFor();
  const mula = Date.now();
  await page.getByRole('button', { name: isi(t['ulasan.jana.templat'], { n }) }).click();
  await page.getByText(isi(t['ulasan.kemajuan.siap'], { selesai: n, jumlah: n })).waitFor({ timeout: 60_000 });
  return (Date.now() - mula) / 1000;
}

async function eksport(page: Page, t: Kamus) {
  await page.getByRole('link', { name: t['ulasan.ke_eksport'] }).click();
  await page.getByRole('heading', { level: 1, name: t['eksport.tajuk'] }).waitFor();
  const muat = page.waitForEvent('download');
  await page.getByRole('button', { name: t['eksport.csv'] }).click();
  const csv = readFileSync((await (await muat).path())!);
  const l = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
  return { csv_bom: csv[0] === 0xef && csv[1] === 0xbb && csv[2] === 0xbf, csv_baris: csv.toString('utf8').trimEnd().split('\r\n').length, limpahan: l[0]! > l[1]! };
}

function nilai(nama: string[], o: ReturnType<typeof perhati>) {
  const semua = o.ai.map((a) => a.badan).join('\n').toLowerCase();
  return {
    permintaan_ai_logic: o.ai.length,
    status_ai_logic: o.ai.map((a) => a.status),
    bait_badan_ai_logic: o.ai.map((a) => a.bait),
    had_bait: keluarCfg.had_bait_permintaan,
    nama_murid_dalam_badan: nama.filter((n) => semua.includes(n.toLowerCase())).length,
    kanari_dalam_badan: contoh.kanari.filter((k) => semua.includes(k.nilai.toLowerCase())).length,
    ralat_konsol_aplikasi: o.ralat.filter((r) => r.hos === hosApp),
    ralat_konsol_pihak_ketiga: o.ralat.filter((r) => r.hos !== hosApp),
  };
}

async function aliran<T>(pelayar: Browser, opsyen: Parameters<Browser['newContext']>[0], nama: string, kerja: (page: Page) => Promise<T>) {
  const konteks = await pelayar.newContext({ ...opsyen, acceptDownloads: true });
  const page = await konteks.newPage();
  const o = perhati(page);
  const mula = new Date().toISOString();
  let hasil: T | null = null;
  let ralat = '';
  try {
    hasil = await kerja(page);
  } catch (e) {
    ralat = String(e).slice(0, 500);
  }
  await page.screenshot({ path: `${keluar}/${nama}.png` }).catch(() => undefined);
  await page.waitForTimeout(1500);
  await konteks.close();
  return { mula, hasil, ralat, o };
}

// ALIRAN=<nama,...> menjalankan semula sebahagian sahaja; laporan sedia ada dikekalkan untuk aliran lain.
const pilih = (process.env.ALIRAN ?? '').split(',').filter(Boolean);
const jalan = (nama: string) => pilih.length === 0 || pilih.includes(nama);
const lama = (() => {
  try {
    return JSON.parse(readFileSync(`${keluar}/aliran.json`, 'utf8')) as Record<string, unknown>;
  } catch {
    return {};
  }
})();
const laporan: Record<string, unknown> = { ...(pilih.length ? lama : {}), url };

// Chromium: import tampal + kit awan + templat + eksport.
const kelasEn = bacaKelas('en');
const namaEn = kelasEn.murid.map((m) => m.nama);
const tsv = [
  ['Name', ...kelasEn.kelas.komponen.map((k) => k.nama), 'Attendance', 'Note'].join('\t'),
  ...kelasEn.murid.map((m) => [m.nama, ...kelasEn.kelas.komponen.map((k) => m.markah[k.kod]), `${m.kehadiran.hadir}/${m.kehadiran.jumlah}`, m.nota].join('\t')),
].join('\n');
const cr = jalan('chromium_import_templat') || jalan('chromium_rakaman') ? await chromium.launch({ channel: process.env.SALURAN_CHROME || undefined }) : null;
const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } };
if (cr && jalan('chromium_import_templat')) {
const a = await aliran(cr, desktop, 'chromium-import-templat', async (page) => {
  await page.goto(url);
  await page.getByRole('button', { name: ms['app.bahasa.en'] }).click();
  const model = await page.evaluate(() => typeof (globalThis as { LanguageModel?: unknown }).LanguageModel);
  await page.getByRole('button', { name: en['laman.mula'] }).click();
  await page.getByLabel(en['kelas.nama']).fill('3 Amanah');
  // Kelas baharu tanpa murid membuka panel import sendiri; butang "Paste or upload" hanya bila panel tertutup.
  const buka = page.getByRole('button', { name: en['import.buka'] });
  if (await buka.isVisible()) await buka.click();
  await page.getByLabel(en['import.tampal']).fill(tsv);
  await page.getByRole('button', { name: en['import.baca'] }).click();
  await page.getByText(isi(en['import.dikesan'], { n: namaEn.length })).waitFor();
  await page.getByRole('button', { name: en['import.masukkan'] }).click();
  await page.getByRole('table').waitFor();
  // Setiap murid = satu <tbody> (baris data + baris semakan pilihan), jadi kira tbody, bukan tr.
  const baris = await page.getByRole('table').locator('tbody').count();
  const kit = await konteksKit(page, en, kelasEn.kelas);
  const saat = await janaTemplat(page, en, namaEn.length);
  await page.screenshot({ path: `${keluar}/chromium-ulasan-templat.png` });
  return { LanguageModel: model, baris_diimport: baris, ...kit, saat_jana_templat_30: saat, ...(await eksport(page, en)) };
});
laporan.chromium_import_templat = { mula: a.mula, ...a.hasil, ralat: a.ralat, ...nilai(namaEn, a.o) };
}

// Chromium: laluan rakaman J3 (tiada Nano) pada kelas contoh EN.
if (cr && jalan('chromium_rakaman')) {
const b = await aliran(cr, desktop, 'chromium-rakaman', async (page) => {
  await page.goto(url);
  await page.getByRole('button', { name: ms['app.bahasa.en'] }).click();
  await page.getByRole('button', { name: re(en['laman.contoh']) }).click();
  await page.getByRole('table').waitFor();
  // Tanpa menulis kit: skrin Kit menawarkan larian rakaman bila belum ada kit awan (J3), tiada permintaan awan dalam aliran ini.
  await konteks(page, en, null);
  await page.getByRole('navigation', { name: en['kelas.langkah'] }).getByRole('link', { name: en['kit.tajuk'] }).click();
  await page.getByRole('button', { name: en['rakaman.main'] }).click();
  await page.waitForURL(/\/ulasan$/);
  await page.getByText(en['ulasan.status.rakaman'], { exact: true }).first().waitFor();
  const labelRakaman = await page.getByText(en['ulasan.status.rakaman'], { exact: true }).count();
  const labelPeranti = await page.getByText(en['ulasan.sumber.ON_DEVICE'], { exact: true }).count();
  await page.screenshot({ path: `${keluar}/chromium-ulasan-rakaman.png` });
  return { label_recorded: labelRakaman, label_on_device_sahaja: labelPeranti, ...(await eksport(page, en)) };
});
laporan.chromium_rakaman = { mula: b.mula, ...b.hasil, ralat: b.ralat, ...nilai(namaEn, b.o) };
}
await cr?.close();

// WebKit iPhone 13: kelas contoh BM + kit awan + templat + eksport.
const kelasMs = bacaKelas('ms');
const namaMs = kelasMs.murid.map((m) => m.nama);
if (jalan('webkit_iphone13_templat')) {
const wk = await webkit.launch();
const c = await aliran(wk, devices['iPhone 13'], 'webkit-iphone13-templat', async (page) => {
  await page.goto(url);
  await page.getByRole('button', { name: ms['app.bahasa.ms'] }).click();
  await page.getByRole('button', { name: re(ms['laman.contoh']) }).click();
  await page.getByRole('table').waitFor();
  const kit = await konteksKit(page, ms, null);
  const saat = await janaTemplat(page, ms, namaMs.length);
  await page.screenshot({ path: `${keluar}/webkit-iphone13-ulasan.png` });
  return { ...kit, saat_jana_templat_30: saat, ...(await eksport(page, ms)) };
});
laporan.webkit_iphone13_templat = { mula: c.mula, ...c.hasil, ralat: c.ralat, ...nilai(namaMs, c.o) };
await wk.close();
}

writeFileSync(`${keluar}/aliran.json`, JSON.stringify(laporan, null, 2) + '\n');
console.log(JSON.stringify(laporan, null, 1).slice(0, 4000));
