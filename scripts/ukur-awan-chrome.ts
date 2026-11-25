// J31h (D88): cloud kit measured from unmodified Google Chrome stable, the browser this app is built for, on the owner's own Firebase
// project. Runs inside the deploy/chrome container (Xvfb, no automation flags, no stealth plugin, no navigator.webdriver patch, no
// proxy, no fingerprint change); the driver only talks CDP. ONE profile for the whole window; the page is reloaded ONCE in the window
// if the first App Check exchange returns 403. Each attempt = the English sample class, "Write kit", wait until the kit is shown.
//   in the container:  node scripts/ukur-awan-chrome.ts            (env N, JARAK_S, KELUAR; via bash scripts/ukur-semua.sh awan-chrome)
//   on the host:       node scripts/ukur-awan-chrome.ts tulis <cuba.jsonl> <hasil.json>
// J32: SKEMA_MODEL=<model> (bash scripts/ukur-semua.sh skema) = ONE kit attempt, any hour, on the live URL with every AI Logic call
// sent to that one model (CDP Fetch rewrites the model segment of the request URL; App Check, headers and body are untouched), to
// check the model accepts the kit JSON schema before it joins config/ai.json. Writes $KELUAR/skema.json (no tokens, no bodies).
// J20b (D90): RAKAM_KIT=en,ms (bash scripts/ukur-semua.sh rakam-kit) records ONE cloud kit per sample class from the same browser
// instead of measuring: the raw Firebase AI Logic answer of the successful call is written to $KELUAR/kit-<class>.json (same format as
// scripts/rakam-kit.ts; deploy/chrome/rakam.sh step 2 reads it). Up to RAKAM_CUBA attempts per class, JARAK_S apart; nothing is written
// unless the kit source is IN_CLOUD and no sample name or canary value appeared in any request body.
// Stored per attempt: status of every AI Logic call, a short error message (no headers, no tokens, no request bodies), request body
// byte count, kit source, App Check statuses, and how many sample names or canary values appeared in any request body (must be 0).
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bukaChrome, log, pembantuUi, tidur } from '../e2e/nano/chrome.ts';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..');
const baca = <T>(f: string): T => JSON.parse(readFileSync(join(akar, f), 'utf8')) as T;
const ai = baca<{ model_awan: string[]; bajet_tunggu_awan_maks_s: number; sandaran_peranti: { had_masa_s: number } }>('config/ai.json');
const ukuran = baca<{ awan_chrome: { tetingkap: Record<string, [number, number]>; cubaan: number; jarak_s: number } }>('config/ukuran.json').awan_chrome;

/** Window name for an instant, from config/ukuran.json `awan_chrome.tetingkap` (UTC hours, end exclusive); null = outside both. */
export function tetingkapPada(t: Date, tetingkap = ukuran.tetingkap): string | null {
  const jam = t.getUTCHours();
  return Object.entries(tetingkap).find(([, [a, b]]) => jam >= a && jam < b)?.[0] ?? null;
}

interface Baris { masa: string; tetingkap: string | null; http: (number | null)[]; sumber_kit: string | null; saat: number | null; bait_hantar: number | null }
const median = (x: number[]) => {
  const s = [...x].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2) : null;
};

/** hasil.json: per window n, successes (kit source IN_CLOUD) and median seconds of the successful kits. Version per PELAN J31h:
 *  C = both windows measured; A = only one window measured. */
export function ringkas(baris: Baris[]) {
  const tetingkap: Record<string, { n: number; kejayaan: number; median_s: number | null; median_bait_hantar: number | null; dari: string; hingga: string }> = {};
  for (const nama of new Set(baris.map((b) => b.tetingkap).filter((t): t is string => !!t))) {
    const b = baris.filter((x) => x.tetingkap === nama);
    const ok = b.filter((x) => x.sumber_kit === 'IN_CLOUD');
    tetingkap[nama] = {
      n: b.length,
      kejayaan: ok.length,
      median_s: median(ok.map((x) => x.saat).filter((s): s is number => s !== null)),
      median_bait_hantar: median(b.map((x) => x.bait_hantar).filter((s): s is number => s !== null)),
      dari: b[0]!.masa,
      hingga: b.at(-1)!.masa,
    };
  }
  const ok = baris.filter((x) => x.sumber_kit === 'IN_CLOUD');
  return {
    keterangan: 'J31h (D88): unmodified Google Chrome stable in a container, one profile per window, live URL, English sample class, one cloud kit per attempt. Success = kit shown with source IN_CLOUD.',
    versi: Object.keys(tetingkap).length >= 2 ? 'C' : 'A',
    n: baris.length,
    kejayaan: ok.length,
    median_s: median(ok.map((x) => x.saat).filter((s): s is number => s !== null)),
    tetingkap,
  };
}

if (process.argv[2] === 'tulis') {
  const [, , , masuk, keluar] = process.argv;
  const baris = readFileSync(masuk!, 'utf8').trim().split('\n').filter(Boolean).map((b) => JSON.parse(b) as Baris);
  writeFileSync(keluar!, `${JSON.stringify(ringkas(baris), null, 1)}\n`);
  console.log(`${keluar}: ${baris.filter((b) => b.sumber_kit === 'IN_CLOUD').length}/${baris.length} IN_CLOUD`);
} else if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await ukur(process.env.RAKAM_KIT ? (process.env.RAKAM_KIT.split(',') as ('en' | 'ms')[]) : null);
}

async function ukur(rakam: ('en' | 'ms')[] | null) {
  const en = baca<Record<string, string>>('src/i18n/en.json');
  const ms = baca<Record<string, string>>('src/i18n/ms.json');
  const teksUi = { en, ms };
  const keluarCfg = baca<{ url_awan: string }>('config/keluar.json');
  const SKEMA_MODEL = process.env.SKEMA_MODEL;
  const contoh = baca<{ kanari: { nilai: string }[] }>('config/contoh.json');
  const kelasCfg = baca<{ contoh_ikut_bahasa: Record<string, string> }>('config/kelas.json');
  const namaKelas = (b: 'en' | 'ms') => baca<{ murid: { nama: string }[] }>(`data/contoh/${kelasCfg.contoh_ikut_bahasa[b]}.json`).murid.map((m) => m.nama.toLowerCase());
  const nama = namaKelas('en');
  const URL_HIDUP = process.env.URL ?? readFileSync(join(akar, 'deploy/url-hantar.txt'), 'utf8').trim();
  const KELUAR = process.env.KELUAR ?? '/keluar';
  const N = Number(process.env.N || ukuran.cubaan);
  const JARAK_S = Number(process.env.JARAK_S || ukuran.jarak_s);
  mkdirSync(KELUAR, { recursive: true });
  const failCuba = join(KELUAR, 'cuba.jsonl');

  const c = await bukaChrome({ profil: process.env.PROFIL ?? '/profil', keluar: KELUAR, bendera: [] });
  const { klikTunggu, tunggu } = pembantuUi(c.nilai);
  log('chrome', c.versi.product);

  // Network events of the page: AI Logic calls and App Check exchanges (status + short error message only).
  type Pgl = { jenis: 'ai' | 'appcheck'; model: string; http: number | null; bait: number; badan: string; teks: string; t0: number; ms: number | null; jawapan?: string };
  let pgl = new Map<string, Pgl>();
  c.pada((m) => {
    // CDP Network.* event params (only the fields read here).
    const p = m.params as {
      requestId: string; timestamp: number; errorText?: string;
      request: { url: string; method: string; postData?: string }; response: { status: number };
    } | undefined;
    if (!p) return;
    // POST only: CORS preflights (OPTIONS) to the same URLs are not model calls.
    if (m.method === 'Network.requestWillBeSent' && p.request.method === 'POST') {
      const u = new URL(p.request.url);
      const jenis = u.hostname === keluarCfg.url_awan ? 'ai' : u.hostname.endsWith('firebaseappcheck.googleapis.com') ? 'appcheck' : null;
      if (!jenis) return;
      const badan = String(p.request.postData ?? '');
      pgl.set(p.requestId, { jenis, model: /models\/([^:/]+):/.exec(u.pathname)?.[1] ?? '', http: null, bait: Buffer.byteLength(badan), badan: '', teks: badan.toLowerCase(), t0: Number(p.timestamp), ms: null });
    }
    const x = pgl.get(p.requestId);
    if (!x) return;
    if (m.method === 'Network.responseReceived') x.http = p.response.status;
    if (m.method === 'Network.loadingFailed' || m.method === 'Network.loadingFinished') x.ms = Math.round((Number(p.timestamp) - x.t0) * 1000);
    if (m.method === 'Network.loadingFailed') x.badan = String(p.errorText ?? '').slice(0, 80);
    // J20b: the raw answer of a successful model call is kept only when recording a kit.
    if (rakam && m.method === 'Network.loadingFinished' && x.jenis === 'ai' && x.http === 200) {
      void c.cdp('Network.getResponseBody', { requestId: p.requestId }).then((r) => { x.jawapan = String((r as { body: string }).body); }, () => undefined);
    }
    if (m.method === 'Network.loadingFinished' && x.http !== 200) {
      void c.cdp('Network.getResponseBody', { requestId: p.requestId }).then((r) => {
        const t = String((r as { body: string }).body);
        let msg = t;
        try { msg = String(JSON.parse(t)?.error?.message ?? t); } catch { /* plain text */ }
        x.badan = msg.replace(/\s+/g, ' ').slice(0, SKEMA_MODEL ? 400 : 160);
      }, () => undefined);
    }
  });

  const hadKitS = ai.bajet_tunggu_awan_maks_s + ai.sandaran_peranti.had_masa_s + 60;
  async function aliran(bahasa: 'en' | 'ms' = 'en'): Promise<{ saat: number; sumber: string }> {
    const t = teksUi[bahasa];
    await c.buka(URL_HIDUP, 4000);
    await klikTunggu(t[`app.bahasa.${bahasa}`]!);
    await klikTunggu(t['laman.contoh']!);
    await tunggu('!!document.querySelector("table")', 30, 'jadual murid');
    await klikTunggu(t['murid.seterusnya']!);
    await klikTunggu(t['konteks.simpan']!);
    await klikTunggu(t['konteks.tulis_kit']!);
    const saat = await tunggu('!![...document.querySelectorAll("[data-sumber]")].find((e) => e.offsetParent !== null)', hadKitS, 'kit');
    const sumber = await c.nilai<string>('[...document.querySelectorAll("[data-sumber]")].find((e) => e.offsetParent !== null).dataset.sumber');
    return { saat: Math.round(saat * 10) / 10, sumber };
  }

  if (SKEMA_MODEL) {
    await c.cdp('Fetch.enable', { patterns: [{ urlPattern: `*://${keluarCfg.url_awan}/*`, requestStage: 'Request' }] });
    // Network events keep the page's URL after a CDP rewrite, so the rewrite itself is recorded here (method + model before/after).
    const ditulisSemula: { kaedah: string; asal: string; baharu: string }[] = [];
    c.pada((m) => {
      if (m.method !== 'Fetch.requestPaused') return;
      const p = m.params as { requestId: string; request: { url: string; method: string } };
      const url = p.request.url.replace(/models\/[^:/]+:/, `models/${SKEMA_MODEL}:`);
      const model = (u: string) => /models\/([^:/]+):/.exec(u)?.[1] ?? '';
      ditulisSemula.push({ kaedah: p.request.method, asal: model(p.request.url), baharu: model(url) });
      void c.cdp('Fetch.continueRequest', { requestId: p.requestId, url });
    });
    const mula = Date.now();
    let hasil: { saat: number; sumber: string } | null = null;
    let ralat = '';
    try {
      hasil = await aliran();
      if ([...pgl.values()].find((p) => p.jenis === 'appcheck')?.http === 403) { pgl = new Map(); hasil = await aliran(); }
    } catch (e) { ralat = String(e).split('\n')[0]!.slice(0, 160); }
    await tidur(1500);
    const aiP = [...pgl.values()].filter((p) => p.jenis === 'ai');
    // Every POST went to SKEMA_MODEL when each one was rewritten; otherwise the page's model answered.
    const semuaDitulis = aiP.length > 0 && ditulisSemula.filter((d) => d.kaedah === 'POST' && d.baharu === SKEMA_MODEL).length >= aiP.length;
    const menjawab = aiP.some((p) => p.http === 200) ? (semuaDitulis ? SKEMA_MODEL : aiP.find((p) => p.http === 200)!.model) : null;
    const skema = {
      masa: new Date(mula).toISOString(), chrome: c.versi.product, model: SKEMA_MODEL,
      http: aiP.map((p) => ({ model: p.model, http: p.http })), ditulis_semula: ditulisSemula, model_menjawab: menjawab, sumber_kit: hasil?.sumber ?? null,
      tempoh_s: hasil?.saat ?? null, badan: [...new Set(aiP.filter((p) => p.http !== 200).map((p) => p.badan).filter(Boolean))],
      // The app parses and validates the kit JSON before it shows an IN_CLOUD kit; a 200 the app rejected shows another source.
      skema_sah: hasil?.sumber === 'IN_CLOUD' && menjawab === SKEMA_MODEL,
      app_check_http: [...pgl.values()].filter((p) => p.jenis === 'appcheck').map((p) => p.http),
      nama_murid_dalam_badan: nama.filter((n) => aiP.some((p) => p.teks.includes(n))).length,
      kanari_dalam_badan: contoh.kanari.filter((k) => aiP.some((p) => p.teks.includes(k.nilai.toLowerCase()))).length, ralat,
    };
    writeFileSync(join(KELUAR, 'skema.json'), `${JSON.stringify(skema, null, 1)}\n`);
    log('skema', JSON.stringify(skema));
    if (hasil?.sumber === 'IN_CLOUD') await c.tangkap(join(KELUAR, `kit-skema-${skema.masa.replace(/[:.]/g, '')}.png`));
    await c.tutup();
    return;
  }

  if (rakam) {
    const CUBA = Number(process.env.RAKAM_CUBA || 4);
    for (const bahasa of rakam) {
      const kelas = kelasCfg.contoh_ikut_bahasa[bahasa]!;
      const namaMurid = namaKelas(bahasa);
      for (let i = 1; i <= CUBA; i++) {
        const mula = Date.now();
        pgl = new Map();
        let hasil: { saat: number; sumber: string } | null = null;
        let ralat = '';
        try {
          hasil = await aliran(bahasa);
          if ([...pgl.values()].find((p) => p.jenis === 'appcheck')?.http === 403) { pgl = new Map(); hasil = await aliran(bahasa); }
        } catch (e) { ralat = String(e).split('\n')[0]!.slice(0, 160); }
        await tidur(1500);
        const aiP = [...pgl.values()].filter((p) => p.jenis === 'ai');
        const teks = aiP.map((p) => p.teks).join('\n');
        const lulus = aiP.filter((p) => p.http === 200 && p.jawapan).at(-1);
        const ringkasan = {
          kelas, masa: new Date(mula).toISOString(), saat: hasil?.saat ?? null, sumber_kit: hasil?.sumber ?? null, chrome: c.versi.product,
          status_ai_logic: aiP.map((p) => p.http), bait_hantar: aiP[0]?.bait ?? null,
          medan_murid_dalam_badan: namaMurid.filter((n) => teks.includes(n)).length,
          kanari_dalam_badan: contoh.kanari.filter((k) => teks.includes(k.nilai.toLowerCase())).length, ralat,
        };
        log(`rakam ${kelas} ${i}/${CUBA}`, JSON.stringify(ringkasan));
        appendFileSync(join(KELUAR, 'rakam-kit.jsonl'), `${JSON.stringify(ringkasan)}\n`);
        if (hasil?.sumber === 'IN_CLOUD' && lulus && !ringkasan.medan_murid_dalam_badan && !ringkasan.kanari_dalam_badan) {
          const jawapan = JSON.parse(lulus.jawapan!) as { candidates: { content: { parts: { text?: string }[] } }[] };
          const kit = { tarikh: ringkasan.masa.slice(0, 10), model: lulus.model, teks: jawapan.candidates[0]?.content.parts.map((p) => p.text ?? '').join('') ?? '' };
          writeFileSync(join(KELUAR, `kit-${kelas}.json`), `${JSON.stringify({ kit, ringkasan }, null, 2)}\n`);
          await c.tangkap(join(KELUAR, `kit-awan-${kelas}-${ringkasan.masa.replace(/[:.]/g, '')}.png`));
          break;
        }
        const baki = JARAK_S * 1000 - (Date.now() - mula);
        if (i < CUBA && baki > 0) await tidur(baki);
      }
    }
    await c.tutup();
    return;
  }

  let dimuatSemula = false;
  for (let i = 1; i <= N; i++) {
    const mula = Date.now();
    const tetingkap = tetingkapPada(new Date(mula));
    if (!tetingkap) { log('di luar tetingkap, berhenti'); break; }
    pgl = new Map();
    let muat_semula = false;
    let hasil: { saat: number; sumber: string } | null = null;
    let ralat = '';
    try {
      hasil = await aliran();
      const ac = [...pgl.values()].filter((p) => p.jenis === 'appcheck');
      if (!dimuatSemula && ac[0]?.http === 403) {
        dimuatSemula = muat_semula = true;
        log('App Check 403 pada pertukaran pertama: muat semula sekali');
        pgl = new Map();
        hasil = await aliran();
      }
    } catch (e) {
      ralat = String(e).split('\n')[0]!.slice(0, 160);
    }
    await tidur(1500); // response bodies of the last calls
    const semua = [...pgl.values()];
    const aiP = semua.filter((p) => p.jenis === 'ai');
    const teks = aiP.map((p) => p.teks).join('\n');
    const baris = {
      masa: new Date(mula).toISOString(),
      tetingkap,
      chrome: c.versi.product,
      bahasa: 'en',
      model: aiP.at(-1)?.model ?? null,
      http: aiP.map((p) => p.http),
      model_setiap: aiP.map((p) => p.model),
      ms_setiap: aiP.map((p) => p.ms),
      badan: [...new Set(aiP.filter((p) => p.http !== 200).map((p) => p.badan).filter(Boolean))],
      saat: hasil?.saat ?? null,
      bait_hantar: aiP[0]?.bait ?? null,
      sumber_kit: hasil?.sumber ?? null,
      app_check: 'recaptcha_enterprise',
      app_check_http: semua.filter((p) => p.jenis === 'appcheck').map((p) => p.http),
      app_check_badan: [...new Set(semua.filter((p) => p.jenis === 'appcheck' && p.http !== 200).map((p) => p.badan).filter(Boolean))],
      muat_semula,
      nama_murid_dalam_badan: nama.filter((n) => teks.includes(n)).length,
      kanari_dalam_badan: contoh.kanari.filter((k) => teks.includes(k.nilai.toLowerCase())).length,
      ralat,
    };
    appendFileSync(failCuba, `${JSON.stringify(baris)}\n`);
    log(`cubaan ${i}/${N}`, baris.sumber_kit, baris.saat, JSON.stringify(baris.http), JSON.stringify(baris.app_check_http));
    if (hasil?.sumber === 'IN_CLOUD') await c.tangkap(join(KELUAR, `kit-awan-${baris.masa.replace(/[:.]/g, '')}.png`));
    const baki = JARAK_S * 1000 - (Date.now() - mula);
    if (i < N && baki > 0) await tidur(baki);
  }
  await c.tutup();
}
