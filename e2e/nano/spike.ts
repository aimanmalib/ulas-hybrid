// Spike Nano P1 (PRD §2.1). Dijalankan DALAM kontena deploy/chrome (lihat deploy/chrome/spike.sh):
// Xvfb → Google Chrome (profil kekal /profil) → halaman localhost → CDP: availability, create (gerak isyarat), 120 permintaan.
// Output ke $KELUAR: status.json, hasil.jsonl (boleh disambung), rangkaian.json (log permintaan halaman, bentuk HAR), ringkasan.json.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cariKanari, promptMurid, promptSistem, ringkas, semak, skemaPilihan } from './ukur.ts';
import type { Jawapan, Kelas, Murid, Semakan, SpikeConfig, Varian } from './ukur.ts';

const sini = dirname(fileURLToPath(import.meta.url));
const akar = join(sini, '..', '..');
const KELUAR = process.env.KELUAR ?? '/keluar';
const PROFIL = process.env.PROFIL ?? '/profil';
const BENDERA = process.env.NANO_BENDERA === '1';
const FASA = process.env.FASA ?? 'penuh';
const VARIAN = (process.env.VARIAN ?? 'nano_pilih') as Varian;
const HAD = Number(process.env.HAD_PERMINTAAN ?? Infinity);
const cfg = JSON.parse(readFileSync(join(akar, 'config/spike-nano.json'), 'utf8')) as SpikeConfig & {
  kelas: string[]; bahasa_nota: ('ms' | 'en')[]; tunggu_tersedia_minit: number; had_masa_permintaan_s: number };
const opsyenBahasa = { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] };
const tidur = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);
mkdirSync(KELUAR, { recursive: true });

// 1. Bendera chrome://flags ditulis ke Local State sebelum Chrome bermula (hanya bila NANO_BENDERA=1).
if (BENDERA) {
  const f = join(PROFIL, 'Local State');
  const ls = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
  ls.browser = { ...(ls.browser ?? {}), enabled_labs_experiments: ['optimization-guide-on-device-model@2', 'prompt-api-for-gemini-nano@1'] };
  writeFileSync(f, JSON.stringify(ls));
}

// 2. Pelayan halaman (localhost = konteks selamat).
const pelayan = createServer((req, res) => {
  const nama = req.url === '/halaman.js' ? 'halaman.js' : 'halaman.html';
  res.setHeader('content-type', nama.endsWith('.js') ? 'text/javascript' : 'text/html');
  res.end(readFileSync(join(sini, nama)));
}).listen(8123, '127.0.0.1');

// 3. Xvfb + Chrome tanpa bendera automasi. Kunci profil dari kontena lama (nama hos lain) dibuang dahulu.
for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) rmSync(join(PROFIL, f), { force: true });
const xvfb = spawn('Xvfb', [':99', '-screen', '0', '1280x800x24', '-nolisten', 'tcp'], { stdio: 'ignore' });
await tidur(1500);
const chrome = spawn('google-chrome', [`--user-data-dir=${PROFIL}`, '--remote-debugging-port=9222', '--no-first-run',
  '--no-default-browser-check', '--no-sandbox', '--disable-dev-shm-usage', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
chrome.stderr.on('data', (d: Buffer) => appendFileSync(join(KELUAR, 'chrome.log'), d));
let ws = '';
for (let i = 0; i < 60 && !ws; i++) {
  await tidur(500);
  ws = await fetch('http://127.0.0.1:9222/json/version').then((r) => r.json() as Promise<{ webSocketDebuggerUrl: string }>)
    .then((j) => j.webSocketDebuggerUrl, () => '');
}
if (!ws) throw new Error('Chrome tidak membuka port CDP');

// 4. Klien CDP kecil.
const sock = new WebSocket(ws);
await new Promise((r) => sock.addEventListener('open', r, { once: true }));
let idSeterus = 1;
const menunggu = new Map<number, (v: { result?: unknown; error?: { message: string } }) => void>();
const permintaan: { url: string; method: string; badan?: string; masa: string }[] = [];
sock.addEventListener('message', (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id && menunggu.has(m.id)) { menunggu.get(m.id)?.(m); menunggu.delete(m.id); }
  if (m.method === 'Network.requestWillBeSent') {
    const r = m.params.request;
    permintaan.push({ url: r.url, method: r.method, badan: r.postData, masa: new Date().toISOString() });
  }
});
async function cdp(method: string, params: object = {}, sessionId?: string): Promise<Record<string, unknown>> {
  const id = idSeterus++;
  const jawab = new Promise<{ result?: unknown; error?: { message: string } }>((r) => menunggu.set(id, r));
  sock.send(JSON.stringify({ id, method, params, sessionId }));
  const j = await jawab;
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result as Record<string, unknown>;
}
const versi = await cdp('Browser.getVersion');
const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' }) as { targetId: string };
const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true }) as { sessionId: string };
await cdp('Network.enable', {}, sessionId);
await cdp('Page.enable', {}, sessionId);
await cdp('Page.navigate', { url: 'http://localhost:8123/' }, sessionId);
await tidur(1500);
async function nilai<T>(ungkapan: string, gerak = false, hadS = 60): Promise<T> {
  const r = cdp('Runtime.evaluate', { expression: ungkapan, awaitPromise: true, returnByValue: true, userGesture: gerak }, sessionId);
  const masa = tidur(hadS * 1000).then(() => { throw new Error(`tamat masa ${hadS}s: ${ungkapan.slice(0, 40)}`); });
  const x = await Promise.race([r, masa]) as { result: { value: T }; exceptionDetails?: { text: string } };
  if (x.exceptionDetails) throw new Error(JSON.stringify(x.exceptionDetails).slice(0, 300));
  return x.result.value;
}
const simpan = (f: string, o: unknown) => writeFileSync(join(KELUAR, f), `${JSON.stringify(o, null, 2)}\n`);

// 5. Status + muat turun model.
const O = JSON.stringify(opsyenBahasa);
const status: Record<string, unknown> = { chrome: versi.product, bendera: BENDERA, mula: new Date().toISOString() };
status.awal = await nilai(`statusNano(${O})`);
log('status awal', status.awal);
const sejarah: { t_s: number; status: string; muat: unknown }[] = [];
if ((status.awal as { status: string }).status !== 'tiada-api' && (status.awal as { status: string }).status !== 'unavailable') {
  const t0 = Date.now();
  status.create = await nilai(`sediakan(${O})`, true);
  for (;;) {
    const s = await nilai<{ status: string }>(`statusNano(${O})`);
    const muat = await nilai('window.__muat');
    sejarah.push({ t_s: Math.round((Date.now() - t0) / 1000), status: s.status, muat });
    status.sejarah = sejarah;
    simpan('status.json', status);
    if (s.status === 'available') { status.tersedia_s = Math.round((Date.now() - t0) / 1000); break; }
    if (Date.now() - t0 > cfg.tunggu_tersedia_minit * 60_000 || s.status === 'unavailable') break;
    if (sejarah.length % 6 === 1) log('menunggu model', s.status, muat);
    await tidur(10_000);
  }
  status.create_akhir = await nilai('window.__create ?? null');
}
status.akhir = await nilai(`statusNano(${O})`);
simpan('status.json', status);
log('status akhir', status.akhir, 'tersedia_s', status.tersedia_s);

// 6. Permintaan: kelas × murid × bahasa nota.
type Baris = Semakan & { kunci: string; kelas: string; murid: string; bahasa_nota: string; ralat?: string; mentah?: string };
const failHasil = join(KELUAR, 'hasil.jsonl');
const siap = new Map<string, Baris>();
if (existsSync(failHasil)) for (const l of readFileSync(failHasil, 'utf8').split('\n').filter(Boolean)) {
  const b = JSON.parse(l) as Baris; siap.set(b.kunci, b);
}
const kanari: string[] = [];
if (FASA === 'penuh' && (status.akhir as { status: string }).status === 'available') {
  let dibuat = 0;
  for (const fail of cfg.kelas) {
    const d = JSON.parse(readFileSync(join(akar, 'data/contoh', fail), 'utf8')) as { kelas: Kelas; murid: Murid[]; kanari: string[] };
    kanari.push(...d.kanari);
    const sistem = promptSistem(d.kelas, cfg, VARIAN);
    const skema = skemaPilihan(d.kelas, cfg);
    for (const m of d.murid) for (const bn of cfg.bahasa_nota) {
      const kunci = `${d.kelas.id}|${m.id}|${bn}`;
      if (siap.has(kunci) || dibuat >= HAD) continue;
      const arg = JSON.stringify({ createOptions: opsyenBahasa, sistem, teks: promptMurid(m, d.kelas, bn, VARIAN, cfg), skema });
      let j: Jawapan;
      try { j = await nilai<Jawapan>(`ujiSatu(${arg})`, false, cfg.had_masa_permintaan_s); }
      catch (e) { j = { ok: false, ralat: { name: 'TamatMasa', message: String(e) }, ms: cfg.had_masa_permintaan_s * 1000 }; }
      const b: Baris = { ...semak(j, m, d.kelas, cfg), kunci, kelas: d.kelas.id, murid: m.id, bahasa_nota: bn,
        ralat: j.ralat?.name, mentah: j.ok ? undefined : j.ralat?.message };
      if (j.ok && !b.json_sah) b.mentah = j.teks?.slice(0, 600);
      appendFileSync(failHasil, `${JSON.stringify(b)}\n`);
      siap.set(kunci, b);
      dibuat++;
      log(kunci, b.json_sah ? `${b.band}/${b.band_jangka}` : `GAGAL ${b.ralat ?? 'json'}`, `${(b.ms / 1000).toFixed(1)}s`);
    }
  }
}

// 7. Ringkasan + kanari dalam rangkaian halaman.
const semua = [...siap.values()];
const jumpa = cariKanari(permintaan, kanari);
simpan('rangkaian.json', { log: { version: '1.2', creator: { name: 'ulas-spike-cdp', version: '1' },
  entries: permintaan.map((p) => ({ startedDateTime: p.masa, request: { method: p.method, url: p.url,
    postData: p.badan ? { mimeType: 'text/plain', text: p.badan } : undefined } })) } });
simpan('ringkasan.json', { chrome: versi.product, bendera: BENDERA, varian: VARIAN, status: status.akhir, tersedia_s: status.tersedia_s ?? null,
  ...ringkas(semua), permintaan_rangkaian: permintaan.length, kanari_jumpa: jumpa, kanari_diuji: kanari.length,
  tamat: new Date().toISOString() });
log('siap', semua.length, 'permintaan; rangkaian halaman', permintaan.length, 'kanari', jumpa.length);
await cdp('Browser.close').catch(() => undefined);
await new Promise((r) => { chrome.once('exit', r); setTimeout(r, 10_000); });
sock.close(); xvfb.kill(); pelayan.close();
process.exit(0);
