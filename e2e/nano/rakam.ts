// J3h langkah 2 (D59). Dijalankan DALAM kontena deploy/chrome (deploy/chrome/rakam.sh): pelayan dev Vite (mod e2e, konfigurasi Firebase
// sintetik; ONLY_ON_DEVICE tidak memanggil rangkaian) → Google Chrome sebenar dengan bendera Gemma 4 → halaman e2e/nano/rakam.html →
// CDP: sediakan model (gerak isyarat), kemudian SATU panggilan `tulis()` aplikasi setiap murid kelas contoh, atas kit awan yang dirakam
// langkah 1 (state/rakaman/kit-<kelas>.json). Output $KELUAR: <kelas>.json (nama = id kelas, format data/rakaman, disahkan SkemaRakaman), draf-<kelas>.jsonl
// (boleh disambung), status.json, rangkaian.json (semua permintaan halaman), ringkasan.json (kanari, hos bukan localhost).
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { SkemaRakaman } from '../../src/rakaman/skema.ts';
import { bukaChrome, log, tidur } from './chrome.ts';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const KELUAR = process.env.KELUAR ?? '/keluar';
const PROFIL = process.env.PROFIL ?? '/profil';
const baca = <T>(f: string): T => JSON.parse(readFileSync(join(akar, f), 'utf8')) as T;
const kelasCfg = baca<{ contoh_ikut_bahasa: Record<string, string> }>('config/kelas.json');
const ulasanCfg = baca<{ bahasa_peranti: string[]; had_masa_peranti_s: number }>('config/ulasan.json');
const contohCfg = baca<{ kanari: { nilai: string }[] }>('config/contoh.json');
const KELAS = (process.env.KELAS ?? Object.values(kelasCfg.contoh_ikut_bahasa).join(',')).split(',');
// Bendera chrome://flags `nama@pilihan` (Local State). Lalai = Gemma 4 for Built-in AI hidup (PELAN J3h). BENDERA= kosong = tanpa bendera.
const BENDERA = (process.env.BENDERA ?? 'gemma4-for-built-in-ai@1').split(',').filter(Boolean);
const TUNGGU_MINIT = Number(process.env.TUNGGU_MINIT ?? 30);
const PORT = 8124;
mkdirSync(KELUAR, { recursive: true });
const simpan = (f: string, o: unknown) => writeFileSync(join(KELUAR, f), `${JSON.stringify(o, null, 2)}\n`);

const vite = await createServer({
  root: akar, mode: 'e2e', configLoader: 'runner', cacheDir: '/tmp/vite-rakam', logLevel: 'warn', clearScreen: false,
  server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false },
});
await vite.listen();
const { versi, permintaan, buka, nilai, tutup } = await bukaChrome({ profil: PROFIL, keluar: KELUAR, bendera: BENDERA });
const status: Record<string, unknown> = { chrome: versi.product, bendera: BENDERA, mula: new Date().toISOString() };

// Baris arahan Chrome sebenar (bukti bendera Local State dipakai: --enable-features=...).
await buka('chrome://version', 2000);
status.baris_arahan = await nilai<string>(`document.getElementById('command_line')?.innerText ?? ''`);

async function bukaPerakam() {
  await buka(`http://localhost:${PORT}/e2e/nano/rakam.html`, 3000);
  for (let i = 0; i < 90; i++) {
    if (await nilai<boolean>('window.perakamSedia === true').catch(() => false)) return;
    await tidur(2000);
    if (i === 30) await buka(`http://localhost:${PORT}/e2e/nano/rakam.html`, 3000); // pra-bundel Vite kali pertama memuat semula
  }
  throw new Error('halaman perakam tidak sedia');
}
await bukaPerakam();

const O = JSON.stringify({ expectedInputs: [{ type: 'text', languages: ulasanCfg.bahasa_peranti }], expectedOutputs: [{ type: 'text', languages: ulasanCfg.bahasa_peranti }] });
const ketersediaan = () => nilai<string>(`typeof LanguageModel === 'undefined' ? 'tiada-api' : LanguageModel.availability(${O})`);
status.awal = await ketersediaan();
log('status awal', status.awal);
simpan('status.json', status);

const hasil: Record<string, unknown>[] = [];
for (const nama of KELAS) {
  const { kit } = baca<{ kit: unknown }>(`state/rakaman/kit-${nama}.json`);
  const sesi = await nilai<{ kelas: string; n: number }>(
    `perakam.sediakanRakam(${JSON.stringify(nama)}, ${JSON.stringify(kit)}).then((s) => { window.sesi = s; return { kelas: s.kelas.id, n: s.murid.length }; })`, false, 120);
  log('kelas', sesi.kelas, 'murid', sesi.n);

  // Model belum ada = initializeDeviceModel (SDK) dengan gerak isyarat, tunggu `available`.
  let s = await ketersediaan();
  if (s !== 'available') {
    const t0 = Date.now();
    await nilai(`(window.__muat = 0, window.sesi.penulis.sediakan((p) => { window.__muat = p; }).then(() => { window.__siap = 'ok'; }, (e) => { window.__siap = String(e); }), 'dimulakan')`, true);
    const sejarah: unknown[] = [];
    while (s !== 'available' && Date.now() - t0 < TUNGGU_MINIT * 60_000) {
      await tidur(10_000);
      s = await ketersediaan();
      sejarah.push({ t_s: Math.round((Date.now() - t0) / 1000), status: s, muat: await nilai('window.__muat'), siap: await nilai('window.__siap ?? null') });
      if (sejarah.length % 6 === 1) log('menunggu model', JSON.stringify(sejarah.at(-1)));
      if (s === 'unavailable') break;
    }
    status.muat_turun = { saat: Math.round((Date.now() - t0) / 1000), akhir: s, sejarah };
    simpan('status.json', status);
  }
  if (s !== 'available') throw new Error(`model peranti tidak tersedia: ${s}`);

  const failDraf = join(KELUAR, `draf-${nama}.jsonl`);
  const siap = new Map<string, { muridId: string; teks: string; masa_ms: number }>();
  if (existsSync(failDraf)) for (const l of readFileSync(failDraf, 'utf8').split('\n').filter(Boolean)) {
    const d = JSON.parse(l); if (d.teks !== undefined) siap.set(d.muridId, d);
  }
  const ralat: { i: number; ralat: string }[] = [];
  for (let i = 0; i < sesi.n; i++) {
    const id = await nilai<string>(`window.sesi.murid[${i}].id`);
    if (siap.has(id)) continue;
    try {
      const d = await nilai<{ muridId: string; teks: string; masa_ms: number }>(`perakam.tulisDraf(window.sesi, ${i})`, false, ulasanCfg.had_masa_peranti_s);
      siap.set(id, d);
      appendFileSync(failDraf, `${JSON.stringify(d)}\n`);
      log(nama, i + 1, '/', sesi.n, `${(d.masa_ms / 1000).toFixed(1)}s`);
    } catch (e) {
      ralat.push({ i, ralat: String(e).slice(0, 300) });
      log(nama, i + 1, 'GAGAL', String(e).slice(0, 120));
      if (String(e).includes('tamat masa')) await bukaPerakam().then(() => nilai(`perakam.sediakanRakam(${JSON.stringify(nama)}, ${JSON.stringify(kit)}).then((s) => { window.sesi = s; })`, false, 120));
    }
  }
  const versi_prompt = await nilai<{ kit: string; ulasan: string }>('window.sesi.versi_prompt');
  hasil.push({ nama, kelasId: sesi.kelas, kit, versi_prompt, draf: [...siap.values()], ralat });
}

// Nama model dari halaman dalaman Chrome (teks mentah disimpan; nama dipilih dari corak, tiada = "not exposed").
await buka('chrome://on-device-internals', 4000);
const dalaman = await nilai<string>(`(() => { const t = []; const jalan = (n) => { if (n.shadowRoot) jalan(n.shadowRoot); for (const c of n.children ?? []) jalan(c); if (!n.children?.length && n.textContent) t.push(n.textContent.trim()); }; jalan(document.body); return t.filter(Boolean).join('\\n'); })()`).catch((e) => `ralat ${e}`);
writeFileSync(join(KELUAR, 'on-device-internals.txt'), dalaman);
const model = process.env.MODEL_NANO || (/Gemma[\w .-]*\d[\w.-]*/i.exec(dalaman)?.[0] ?? 'not exposed').trim();

const tarikh = new Date().toISOString().slice(0, 10);
const versiChrome = versi.product.replace(/^[^/]*\//, '');
for (const h of hasil) {
  const r = SkemaRakaman.parse({ versi: 1, sintetik: true, kelas: h.kelasId, versi_prompt: h.versi_prompt, kit: h.kit,
    nano: { tarikh, versi_chrome: versiChrome, model, bendera_chrome: BENDERA.map((b) => b.replace(/@\d+$/, '')), draf: h.draf } });
  simpan(`${h.kelasId}.json`, r);
}

const kanari = contohCfg.kanari.map((k) => k.nilai);
const jumpa = permintaan.flatMap((p) => kanari.filter((c) => `${p.url}\n${p.badan ?? ''}`.includes(c) || p.url.includes(encodeURIComponent(c))).map((c) => `${c} @ ${p.url}`));
// Hos rangkaian = permintaan http(s) sahaja; chrome:// (halaman dalaman yang dibuka pemandu ini) dikira berasingan.
const http = permintaan.filter((p) => /^https?:/.test(p.url));
const hos = [...new Set(http.map((p) => new URL(p.url).host))].sort();
simpan('rangkaian.json', permintaan.map((p) => ({ masa: p.masa, method: p.method, url: p.url.slice(0, 200), bait_badan: p.badan?.length ?? 0 })));
simpan('ringkasan.json', { chrome: versi.product, bendera: BENDERA, model, status_awal: status.awal, muat_turun_s: (status.muat_turun as { saat?: number } | undefined)?.saat ?? null,
  kelas: hasil.map((h) => ({ kelas: h.nama, draf: (h.draf as unknown[]).length, ralat: (h.ralat as unknown[]).length,
    masa_s: (h.draf as { masa_ms: number }[]).map((d) => Math.round(d.masa_ms / 100) / 10) })),
  permintaan_http: http.length, permintaan_dalaman_chrome: permintaan.length - http.length, hos, kanari_diuji: kanari.length, kanari_jumpa: jumpa, tamat: new Date().toISOString() });
log('siap; permintaan http', http.length, 'hos', hos.join(' '), 'kanari', jumpa.length);
await tutup();
await vite.close();
process.exit(0);
