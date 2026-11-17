// P5h (PRD §2.2): aliran UI penuh pada URL HIDUP dalam Google Chrome sebenar dengan model terbina (kontena deploy/chrome, profil
// `ulas-chrome-profil` yang sudah memuat model, tanpa bendera chrome://flags): kelas contoh EN → konteks → kit awan → "Generate on device"
// untuk semua murid → eksport CSV. Klik melalui CDP dengan gerak isyarat pengguna. Masa setiap draf TIDAK diukur di sini (diambil dari
// docs/MEASUREMENTS.md, J9); fail ini membuktikan aliran skrin, sumber setiap ulasan, permintaan rangkaian dan ralat konsol.
// Guna (di hos): KELUAR_HOS=$PWD/docs/bukti/p5h/nano SKRIP_NANO=e2e/nano/aliran.ts deploy/chrome/rakam.sh URL=https://… BENDERA=
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bukaChrome, log, tidur } from './chrome.ts';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const baca = <T>(f: string): T => JSON.parse(readFileSync(join(akar, f), 'utf8')) as T;
const en = baca<Record<string, string>>('src/i18n/en.json');
const ms = baca<Record<string, string>>('src/i18n/ms.json');
const keluarCfg = baca<{ url_awan: string; had_bait_permintaan: number }>('config/keluar.json');
const contohCfg = baca<{ kanari: { nilai: string }[] }>('config/contoh.json');
const kelasCfg = baca<{ contoh_ikut_bahasa: Record<string, string> }>('config/kelas.json');
const aiCfg = baca<{ model_awan: string[]; cuba_semula: number; had_masa_s: number }>('config/ai.json');
const URL_HIDUP = process.env.URL ?? readFileSync(join(akar, 'deploy/url-hantar.txt'), 'utf8').trim();
const KELUAR = process.env.KELUAR ?? '/keluar';
const PROFIL = process.env.PROFIL ?? '/profil';
const BENDERA = (process.env.BENDERA ?? '').split(',').filter(Boolean);
const HAD_DRAF_MINIT = Number(process.env.HAD_DRAF_MINIT ?? 40);
mkdirSync(KELUAR, { recursive: true });
const isi = (t: string, n: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(n[k]));
const murid = baca<{ murid: { nama: string }[] }>(`data/contoh/${kelasCfg.contoh_ikut_bahasa.en}.json`).murid.map((m) => m.nama);

const { versi, permintaan, konsol, buka, nilai, tangkap, tutup } = await bukaChrome({ profil: PROFIL, keluar: KELUAR, bendera: BENDERA });
const hasil: Record<string, unknown> = { url: URL_HIDUP, chrome: versi.product, bendera: BENDERA, mula: new Date().toISOString() };
const simpan = () => writeFileSync(join(KELUAR, 'aliran-nano.json'), `${JSON.stringify(hasil, null, 2)}\n`);

/** Klik butang/pautan pertama yang kelihatan dengan nama boleh capai (aria-label atau teks) bermula dengan `nama`, dengan gerak isyarat. */
const klik = (nama: string) =>
  nilai<boolean>(`(() => { const n = ${JSON.stringify(nama)}; const el = [...document.querySelectorAll('button, a')].find((e) => e.offsetParent !== null && !e.disabled && ((e.getAttribute('aria-label') || e.textContent || '').trim().startsWith(n))); if (!el) return false; el.click(); return true; })()`, true);
async function tunggu(ungkapan: string, hadS: number, nama: string) {
  const t0 = Date.now();
  while (Date.now() - t0 < hadS * 1000) {
    if (await nilai<boolean>(ungkapan).catch(() => false)) return (Date.now() - t0) / 1000;
    await tidur(1000);
  }
  throw new Error(`tamat masa ${hadS}s: ${nama}`);
}
async function klikTunggu(nama: string, hadS = 30) {
  await tunggu(`(() => [...document.querySelectorAll('button, a')].some((e) => e.offsetParent !== null && !e.disabled && ((e.getAttribute('aria-label') || e.textContent || '').trim().startsWith(${JSON.stringify(nama)}))))()`, hadS, nama);
  if (!(await klik(nama))) throw new Error(`tiada butang: ${nama}`);
}
const ada = (teks: string) => `document.body.innerText.includes(${JSON.stringify(teks)})`;

try {
  await buka(URL_HIDUP, 4000);
  await klikTunggu(ms['app.bahasa.en']!);
  hasil.LanguageModel = await nilai<string>('typeof LanguageModel === "undefined" ? "tiada" : LanguageModel.availability({ expectedInputs: [{ type: "text", languages: ["en"] }], expectedOutputs: [{ type: "text", languages: ["en"] }] })');
  await klikTunggu(en['laman.contoh']!);
  await tunggu('!!document.querySelector("table")', 30, 'jadual murid');
  // Setiap murid = satu <tbody> dalam jadual murid (baris data + baris semakan pilihan).
  hasil.baris_murid = await nilai<number>('document.querySelectorAll("table tbody").length');
  await klikTunggu(en['murid.seterusnya']!);
  await klikTunggu(en['konteks.simpan']!);
  await klikTunggu(en['konteks.tulis_kit']!);
  const hadKit = (aiCfg.cuba_semula + 1) * aiCfg.model_awan.length * aiCfg.had_masa_s + 60;
  hasil.saat_kit = await tunggu('!![...document.querySelectorAll("[data-sumber]")].find((e) => e.offsetParent !== null)', hadKit, 'kit');
  hasil.sumber_kit = await nilai<string>('[...document.querySelectorAll("[data-sumber]")].find((e) => e.offsetParent !== null).dataset.sumber');
  await tangkap(join(KELUAR, 'nano-kit.png'));
  await klikTunggu(isi(en['kit.jana_ulasan']!, { n: murid.length }));
  await tunggu(ada(en['ulasan.tajuk']!), 30, 'skrin ulasan');
  await tidur(3000);
  hasil.butang_jana = {
    peranti: await nilai<boolean>(ada(isi(en['ulasan.jana.peranti']!, { n: murid.length }))),
    templat: await nilai<boolean>(ada(isi(en['ulasan.jana.templat']!, { n: murid.length }))),
  };
  log('ulasan', JSON.stringify(hasil.butang_jana));
  await klikTunggu(isi(en['ulasan.jana.peranti']!, { n: murid.length }), 60);
  const t0 = Date.now();
  await tunggu(ada(isi(en['ulasan.kemajuan.siap']!, { selesai: murid.length, jumlah: murid.length })), HAD_DRAF_MINIT * 60, 'semua draf');
  hasil.minit_jana_peranti_dinding = Number(((Date.now() - t0) / 60_000).toFixed(1));
  await tangkap(join(KELUAR, 'nano-ulasan.png'));
  await klikTunggu(en['ulasan.ke_eksport']!);
  await tunggu(ada(en['eksport.tajuk']!), 30, 'skrin eksport');
  hasil.baris_eksport = await nilai<number>('document.querySelectorAll("table tbody tr").length');
  // Sumber setiap ulasan dari lajur "Source" jadual pratonton eksport (satu baris setiap murid).
  hasil.sumber_ulasan = await nilai<Record<string, number>>(`(() => {
    const t = document.querySelector('table'); const i = [...t.querySelectorAll('thead th')].findIndex((h) => h.textContent.trim() === ${JSON.stringify(en['eksport.lajur.sumber'])});
    const k = {}; for (const r of t.querySelectorAll('tbody tr')) { const v = r.children[i]?.textContent.trim() ?? '?'; k[v] = (k[v] ?? 0) + 1; } return k; })()`);
  await klikTunggu(en['eksport.csv']!);
  await tunggu(ada(en['eksport.csv_siap']!), 30, 'csv siap');
  hasil.csv = 'siap';
  await tangkap(join(KELUAR, 'nano-eksport.png'));
} catch (e) {
  hasil.ralat = String(e).slice(0, 500);
  await tangkap(join(KELUAR, 'nano-ralat.png')).catch(() => undefined);
}
await tidur(2000);
const hosApp = new URL(URL_HIDUP).host;
// Preflight CORS (OPTIONS, tiada badan) dikira berasingan; permintaan model = POST.
const ai = permintaan.filter((p) => new URL(p.url).hostname === keluarCfg.url_awan && p.method !== 'OPTIONS');
const preflight = permintaan.filter((p) => new URL(p.url).hostname === keluarCfg.url_awan && p.method === 'OPTIONS').length;
const semua = ai.map((p) => `${p.badan ?? ''} ${p.url}`).join('\n').toLowerCase();
Object.assign(hasil, {
  tamat: new Date().toISOString(),
  permintaan_ai_logic: ai.length,
  preflight_ai_logic: preflight,
  bait_badan_ai_logic: ai.map((p) => new TextEncoder().encode(p.badan ?? '').length),
  had_bait: keluarCfg.had_bait_permintaan,
  nama_murid_dalam_badan: murid.filter((n) => semua.includes(n.toLowerCase())).length,
  kanari_dalam_badan: contohCfg.kanari.filter((k) => semua.includes(k.nilai.toLowerCase())).length,
  hos: [...new Set(permintaan.filter((p) => /^https?:/.test(p.url)).map((p) => new URL(p.url).host))].sort(),
  ralat_konsol_aplikasi: konsol.filter((k) => k.url.includes(hosApp)),
  ralat_konsol_lain: konsol.filter((k) => !k.url.includes(hosApp)),
});
simpan();
log(JSON.stringify(hasil).slice(0, 1500));
await tutup();
