// Shared CDP steps for rakam.ts (J3h, D59) and ukurSemua.ts (J9, D60), inside the deploy/chrome container: open the recorder page,
// make sure the built-in model is `available` (initializeDeviceModel with a user gesture, then poll), and write one app `tulis()` draft
// per student of a sample class (resumable from a jsonl file). The page is e2e/nano/rakam.html served by the Vite dev server (mode e2e).
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { log, tidur, type bukaChrome } from './chrome.ts';

/** Vite dev server in mode `e2e` (synthetic Firebase config; ONLY_ON_DEVICE never calls the network) serving the recorder page. */
export async function mulaVite(akar: string, port: number) {
  const vite = await createServer({
    root: akar, mode: 'e2e', configLoader: 'runner', cacheDir: '/tmp/vite-rakam', logLevel: 'warn', clearScreen: false,
    server: { host: '127.0.0.1', port, strictPort: true, hmr: false },
  });
  await vite.listen();
  return vite;
}

type Chrome = Pick<Awaited<ReturnType<typeof bukaChrome>>, 'buka' | 'nilai'>;
export type Draf = { muridId: string; teks: string; masa_ms: number };

export function sesiNano(c: Chrome, o: { port: number; bahasa: string[]; hadDrafS: number; tungguMinit: number }) {
  const halaman = `http://localhost:${o.port}/e2e/nano/rakam.html`;
  async function bukaPerakam() {
    await c.buka(halaman, 3000);
    for (let i = 0; i < 90; i++) {
      if (await c.nilai<boolean>('window.perakamSedia === true').catch(() => false)) return;
      await tidur(2000);
      if (i === 30) await c.buka(halaman, 3000); // the first Vite pre-bundle reloads the page
    }
    throw new Error('halaman perakam tidak sedia');
  }
  const O = JSON.stringify({ expectedInputs: [{ type: 'text', languages: o.bahasa }], expectedOutputs: [{ type: 'text', languages: o.bahasa }] });
  const ketersediaan = () => c.nilai<string>(`typeof LanguageModel === 'undefined' ? 'tiada-api' : LanguageModel.availability(${O})`);

  /** Prepare the session `window.sesi` for one sample class on top of a recorded cloud kit. */
  const sediakan = (nama: string, kit: unknown) => c.nilai<{ kelas: string; n: number }>(
    `perakam.sediakanRakam(${JSON.stringify(nama)}, ${JSON.stringify(kit)}).then((s) => { window.sesi = s; return { kelas: s.kelas.id, n: s.murid.length }; })`, false, 120);

  /** Model not `available` = SDK initializeDeviceModel with a gesture, poll every 10 s; returns the download record (null = was ready). */
  async function pastikanModel() {
    let s = await ketersediaan();
    if (s === 'available') return { akhir: s, muat_turun: null };
    const t0 = Date.now();
    await c.nilai(`(window.__muat = 0, window.sesi.penulis.sediakan((p) => { window.__muat = p; }).then(() => { window.__siap = 'ok'; }, (e) => { window.__siap = String(e); }), 'dimulakan')`, true);
    const sejarah: unknown[] = [];
    while (s !== 'available' && Date.now() - t0 < o.tungguMinit * 60_000) {
      await tidur(10_000);
      s = await ketersediaan();
      sejarah.push({ t_s: Math.round((Date.now() - t0) / 1000), status: s, muat: await c.nilai('window.__muat'), siap: await c.nilai('window.__siap ?? null') });
      if (sejarah.length % 6 === 1) log('menunggu model', JSON.stringify(sejarah.at(-1)));
      if (s === 'unavailable') break;
    }
    return { akhir: s, muat_turun: { saat: Math.round((Date.now() - t0) / 1000), akhir: s, sejarah } };
  }

  /** One draft per student; drafts already in `failDraf` are kept (resume). Errors are recorded, never replaced by fake drafts. */
  async function tulisSemua(nama: string, kit: unknown, n: number, failDraf: string) {
    const siap = new Map<string, Draf>();
    if (existsSync(failDraf)) for (const l of readFileSync(failDraf, 'utf8').split('\n').filter(Boolean)) {
      const d = JSON.parse(l); if (d.teks !== undefined) siap.set(d.muridId, d);
    }
    const ralat: { i: number; ralat: string }[] = [];
    for (let i = 0; i < n; i++) {
      const id = await c.nilai<string>(`window.sesi.murid[${i}].id`);
      if (siap.has(id)) continue;
      try {
        const d = await c.nilai<Draf>(`perakam.tulisDraf(window.sesi, ${i})`, false, o.hadDrafS);
        siap.set(id, d);
        appendFileSync(failDraf, `${JSON.stringify(d)}\n`);
        log(nama, i + 1, '/', n, `${(d.masa_ms / 1000).toFixed(1)}s`);
      } catch (e) {
        ralat.push({ i, ralat: String(e).slice(0, 300) });
        log(nama, i + 1, 'GAGAL', String(e).slice(0, 120));
        if (String(e).includes('tamat masa')) await bukaPerakam().then(() => sediakan(nama, kit));
      }
    }
    return { draf: [...siap.values()], ralat };
  }

  /** Model name from chrome://on-device-internals (raw text kept); Chrome stable disables that page, so usually "not exposed". */
  async function namaModel(keluar: string, tulis: (f: string, t: string) => void) {
    await c.buka('chrome://on-device-internals', 4000);
    const dalaman = await c.nilai<string>(`(() => { const t = []; const jalan = (n) => { if (n.shadowRoot) jalan(n.shadowRoot); for (const c of n.children ?? []) jalan(c); if (!n.children?.length && n.textContent) t.push(n.textContent.trim()); }; jalan(document.body); return t.filter(Boolean).join('\\n'); })()`).catch((e) => `ralat ${e}`);
    tulis(join(keluar, 'on-device-internals.txt'), dalaman);
    return { dalaman, model: (/Gemma[\w .-]*\d[\w.-]*|Gemini Nano[\w .-]*/i.exec(dalaman)?.[0] ?? 'not exposed').trim() };
  }

  /** Real Chrome command line (proof that a Local State flag was applied: --enable-features=...). */
  async function barisArahan() {
    await c.buka('chrome://version', 2000);
    return c.nilai<string>(`document.getElementById('command_line')?.innerText ?? ''`);
  }

  return { bukaPerakam, ketersediaan, sediakan, pastikanModel, tulisSemua, namaModel, barisArahan };
}

/** Canary values found in any request URL or body (page network log from bukaChrome). */
export function cariKanari(permintaan: { url: string; badan?: string }[], kanari: string[]): string[] {
  return permintaan.flatMap((p) => kanari.filter((k) => `${p.url}\n${p.badan ?? ''}`.includes(k) || p.url.includes(encodeURIComponent(k))).map((k) => `${k} @ ${p.url}`));
}
