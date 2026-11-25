// Chrome sebenar dalam kontena deploy/chrome untuk spike.ts (P1) dan rakam.ts (J3h): bendera chrome://flags dalam Local State, Xvfb,
// Google Chrome TANPA bendera automasi (bendera itu mematikan rangkaian latar yang memuat turun model) dan klien CDP kecil.
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const tidur = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);
export type Permintaan = { url: string; method: string; badan?: string; masa: string };

export async function bukaChrome(o: { profil: string; keluar: string; bendera: string[] }) {
  // 1. Bendera ditulis sebelum Chrome bermula (senarai kosong = buang bendera dari larian lepas, profil dikongsi).
  const fls = join(o.profil, 'Local State');
  const ls = existsSync(fls) ? JSON.parse(readFileSync(fls, 'utf8')) : {};
  ls.browser = { ...(ls.browser ?? {}), enabled_labs_experiments: o.bendera };
  writeFileSync(fls, JSON.stringify(ls));

  // 2. Xvfb + Chrome. Kunci profil dari kontena lama (nama hos lain) dibuang dahulu.
  for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) rmSync(join(o.profil, f), { force: true });
  const xvfb = spawn('Xvfb', [':99', '-screen', '0', '1280x800x24', '-nolisten', 'tcp'], { stdio: 'ignore' });
  await tidur(1500);
  const chrome = spawn('google-chrome', [`--user-data-dir=${o.profil}`, '--remote-debugging-port=9222', '--no-first-run',
    '--no-default-browser-check', '--no-sandbox', '--disable-dev-shm-usage', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  chrome.stderr.on('data', (d: Buffer) => appendFileSync(join(o.keluar, 'chrome.log'), d));
  let ws = '';
  for (let i = 0; i < 60 && !ws; i++) {
    await tidur(500);
    ws = await fetch('http://127.0.0.1:9222/json/version').then((r) => r.json() as Promise<{ webSocketDebuggerUrl: string }>)
      .then((j) => j.webSocketDebuggerUrl, () => '');
  }
  if (!ws) throw new Error('Chrome tidak membuka port CDP');

  // 3. Klien CDP; setiap permintaan rangkaian halaman direkod (kanari).
  const sock = new WebSocket(ws);
  await new Promise((r) => sock.addEventListener('open', r, { once: true }));
  let idSeterus = 1;
  const menunggu = new Map<number, (v: { result?: unknown; error?: { message: string } }) => void>();
  const permintaan: Permintaan[] = [];
  // P5h: ralat konsol halaman (Runtime + Log), dengan URL asal supaya ralat aplikasi dipisah dari bingkai pihak ketiga.
  const konsol: { teks: string; url: string; sumber: string }[] = [];
  // P5h semakan: amaran konsol (cth `draf peranti gagal`) direkod berasingan supaya setiap jatuhan ke templat boleh dikira dengan sebabnya.
  const amaran: { teks: string; url: string }[] = [];
  // J31h: extra CDP event listeners (cloud measurement reads Network.* responses); the app is not touched.
  const pendengar: ((m: { method?: string; params?: Record<string, unknown> }) => void)[] = [];
  sock.addEventListener('message', (e) => {
    const m = JSON.parse(String(e.data));
    for (const f of pendengar) f(m);
    if (m.id && menunggu.has(m.id)) { menunggu.get(m.id)?.(m); menunggu.delete(m.id); }
    if (m.method === 'Network.requestWillBeSent') {
      const r = m.params.request;
      permintaan.push({ url: r.url, method: r.method, badan: r.postData, masa: new Date().toISOString() });
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      const f = m.params.stackTrace?.callFrames?.[0];
      konsol.push({ teks: m.params.args.map((a: { value?: unknown; description?: string }) => String(a.value ?? a.description ?? '')).join(' ').slice(0, 300), url: f?.url ?? '', sumber: 'console' });
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'warning') {
      const f = m.params.stackTrace?.callFrames?.[0];
      amaran.push({ teks: m.params.args.map((a: { value?: unknown; description?: string }) => String(a.value ?? a.description ?? '')).join(' ').slice(0, 300), url: f?.url ?? '' });
    }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      konsol.push({ teks: String(d.exception?.description ?? d.text).slice(0, 300), url: d.url ?? '', sumber: 'exception' });
    }
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      konsol.push({ teks: String(m.params.entry.text).slice(0, 300), url: m.params.entry.url ?? '', sumber: `log:${m.params.entry.source}` });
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
  const versi = await cdp('Browser.getVersion') as { product: string };
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' }) as { targetId: string };
  const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true }) as { sessionId: string };
  await cdp('Network.enable', {}, sessionId);
  await cdp('Page.enable', {}, sessionId);
  await cdp('Runtime.enable', {}, sessionId);
  await cdp('Log.enable', {}, sessionId);

  async function buka(url: string, tungguMs = 1500) {
    await cdp('Page.navigate', { url }, sessionId);
    await tidur(tungguMs);
  }
  async function nilai<T>(ungkapan: string, gerak = false, hadS = 60): Promise<T> {
    const r = cdp('Runtime.evaluate', { expression: ungkapan, awaitPromise: true, returnByValue: true, userGesture: gerak }, sessionId);
    let pemasa: ReturnType<typeof setTimeout> | undefined;
    const masa = new Promise<never>((_, gagal) => { pemasa = setTimeout(() => gagal(new Error(`tamat masa ${hadS}s: ${ungkapan.slice(0, 40)}`)), hadS * 1000); });
    try {
      const x = await Promise.race([r, masa]) as { result: { value: T }; exceptionDetails?: { text: string } };
      if (x.exceptionDetails) throw new Error(JSON.stringify(x.exceptionDetails).slice(0, 300));
      return x.result.value;
    } finally {
      clearTimeout(pemasa);
    }
  }
  /** Skrip yang dijalankan sebelum skrip halaman pada setiap dokumen baharu (pemerhati pemandu sahaja; apl tidak diubah). */
  async function skripAwal(sumber: string) {
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: sumber }, sessionId);
  }
  async function tutup() {
    await cdp('Browser.close').catch(() => undefined);
    await new Promise((r) => { chrome.once('exit', r); setTimeout(r, 10_000); });
    sock.close();
    xvfb.kill();
  }
  async function tangkap(fail: string) {
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' }, sessionId) as { data: string };
    writeFileSync(fail, Buffer.from(data, 'base64'));
  }
  /** Raw CDP command on the page session (P8 video: device metrics, offline emulation). */
  const cdpHalaman = (method: string, params: object = {}) => cdp(method, params, sessionId);
  const pada = (f: (typeof pendengar)[number]) => { pendengar.push(f); };
  return { versi, permintaan, konsol, amaran, skripAwal, buka, nilai, tangkap, tutup, cdp: cdpHalaman, pada };
}

type Nilai = <T>(ungkapan: string, gerak?: boolean, hadS?: number) => Promise<T>;
/** UI helpers shared by the drivers that click through the app (aliran.ts P5h, video.ts P8): click the first visible enabled
 *  button/link whose accessible name starts with `nama` (with a user gesture), and poll an expression until it is true. */
export function pembantuUi(nilai: Nilai, o: { gulung?: boolean } = {}) {
  const gulung = o.gulung ? "el.scrollIntoView({ block: 'center' }); " : '';
  const klik = (nama: string) =>
    nilai<boolean>(`(() => { const n = ${JSON.stringify(nama)}; const el = [...document.querySelectorAll('button, a')].find((e) => e.offsetParent !== null && !e.disabled && ((e.getAttribute('aria-label') || e.textContent || '').trim().startsWith(n))); if (!el) return false; ${gulung}el.click(); return true; })()`, true);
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
  return { klik, tunggu, klikTunggu, ada };
}
