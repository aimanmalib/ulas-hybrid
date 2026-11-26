// J11 gate (D64). Runs INSIDE the deploy/chrome container (deploy/chrome/rakam.sh with SKRIP_NANO=e2e/nano/ukurPemerhatian.ts):
// Vite dev server (mode e2e, synthetic Firebase config; ONLY_ON_DEVICE never calls the network) → real Google Chrome → e2e/nano/rakam.html
// → CDP: build the app classifier (`binaPengelas`, same module the queue uses), make sure the built-in model is available, then classify
// each labelled synthetic note (J11/J19h: 60, J38: 84) in tests/fixtures/nota-berlabel.json ONCE. Output $KELUAR: hasil.jsonl (resumable), status.json,
// rangkaian.json (every page request), ringkasan.json (accuracy, false codes, median seconds, non-localhost hosts).
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bukaChrome, log } from './chrome.ts';
import { mulaVite, sesiNano } from './sesiNano.ts';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const KELUAR = process.env.KELUAR ?? '/keluar';
const PROFIL = process.env.PROFIL ?? '/profil';
const baca = <T>(f: string): T => JSON.parse(readFileSync(join(akar, f), 'utf8')) as T;
const cfg = baca<{ ambang_tepat: number; had_masa_s: number }>('config/pemerhatian.json');
const ulasanCfg = baca<{ bahasa_peranti: string[] }>('config/ulasan.json');
const set = baca<{ nota: { id: string; bahasa: string; nota: string; label: string[] }[] }>('tests/fixtures/nota-berlabel.json').nota;
// chrome://flags `name@option`. Empty BENDERA = default Chrome (no flag); D60 measures both.
const BENDERA = (process.env.BENDERA ?? '').split(',').filter(Boolean);
const TUNGGU_MINIT = Number(process.env.TUNGGU_MINIT ?? 30);
const PORT = 8125;
mkdirSync(KELUAR, { recursive: true });
const simpan = (f: string, o: unknown) => writeFileSync(join(KELUAR, f), `${JSON.stringify(o, null, 2)}\n`);

const vite = await mulaVite(akar, PORT);
const { versi, permintaan, buka, nilai, tutup } = await bukaChrome({ profil: PROFIL, keluar: KELUAR, bendera: BENDERA });
const status: Record<string, unknown> = { chrome: versi.product, bendera: BENDERA, mula: new Date().toISOString() };
const n = sesiNano({ buka, nilai }, { port: PORT, bahasa: ulasanCfg.bahasa_peranti, hadDrafS: cfg.had_masa_s + 30, tungguMinit: TUNGGU_MINIT });
async function bukaHalaman() {
  await n.bukaPerakam();
  // `window.sesi.penulis.sediakan` = what sesiNano.pastikanModel calls; the classifier exposes the same `sediakan`.
  const ada = await nilai<boolean>('pemerhatian.binaPengelas().then((p) => { window.pengelas = p; window.sesi = { penulis: p }; return p !== null; })', false, 120);
  if (!ada) throw new Error('pengelas tiada (LanguageModel atau konfigurasi Firebase)');
}

await bukaHalaman();
const m = await n.pastikanModel();
Object.assign(status, { akhir: m.akhir, muat_turun: m.muat_turun });
simpan('status.json', status);
if (m.akhir !== 'available') throw new Error(`model peranti tidak tersedia: ${m.akhir}`);

// J19: `mentah` = the model's codes; `ramalan` = what the app keeps after the note-evidence filter (`tapisBukti`), so accuracy = app behaviour.
type Baris = { id: string; bahasa: string; label: string[]; mentah?: string[] | null; ramalan: string[] | null; masa_ms: number; ralat?: string };
const failHasil = join(KELUAR, 'hasil.jsonl');
const siap = new Map<string, Baris>();
if (existsSync(failHasil)) for (const l of readFileSync(failHasil, 'utf8').split('\n').filter(Boolean)) { const b = JSON.parse(l) as Baris; siap.set(b.id, b); }
for (const [i, n] of set.entries()) {
  if (siap.has(n.id)) continue;
  const t0 = Date.now();
  let b: Baris;
  try {
    const mentah = await nilai<string[]>(`window.pengelas.kelas(${JSON.stringify(n.nota)})`, false, cfg.had_masa_s + 30);
    const masa_ms = Date.now() - t0;
    const ramalan = await nilai<string[]>(`pemerhatian.tapisBukti(${JSON.stringify(n.nota)}, ${JSON.stringify(mentah)}).diterima`);
    b = { id: n.id, bahasa: n.bahasa, label: n.label, mentah, ramalan, masa_ms };
  } catch (e) {
    b = { id: n.id, bahasa: n.bahasa, label: n.label, ramalan: null, masa_ms: Date.now() - t0, ralat: String(e).slice(0, 200) };
    if (String(e).includes('tamat masa')) await bukaHalaman();
  }
  siap.set(n.id, b);
  appendFileSync(failHasil, `${JSON.stringify(b)}\n`);
  log(i + 1, '/', set.length, n.id, JSON.stringify(b.ramalan), JSON.stringify(n.label), `${(b.masa_ms / 1000).toFixed(1)}s`);
}

const semua = set.map((n) => siap.get(n.id)!);
const masa = semua.map((b) => b.masa_ms).sort((a, b) => a - b);
const hos = [...new Set(permintaan.map((p) => new URL(p.url).hostname))].filter((h) => h !== 'localhost' && h !== '127.0.0.1');
// Accuracy is computed by the app module in the page (`ketepatan`), the same function the unit tests cover.
const ketepatan = (x: Baris[]) => nilai<{ n: number; tepat: number; tiada_palsu: number; pecahan: number }>(`pemerhatian.ketepatan(${JSON.stringify(x)})`);
const k = await ketepatan(semua);
const ringkasan = {
  tarikh: new Date().toISOString(), chrome: versi.product, bendera: BENDERA, ...k, ambang: cfg.ambang_tepat, lulus: k.pecahan >= cfg.ambang_tepat,
  ikut_bahasa: { ms: await ketepatan(semua.filter((x) => x.bahasa === 'ms')), en: await ketepatan(semua.filter((x) => x.bahasa === 'en')) },
  model_sebelum_tapis: await ketepatan(semua.map((b) => ({ ...b, ramalan: b.mentah === undefined ? b.ramalan : b.mentah }))),
  ralat: semua.filter((b) => b.ralat).length, median_s: masa.length ? masa[Math.floor(masa.length / 2)]! / 1000 : null, maks_s: masa.at(-1)! / 1000,
  salah: semua.filter((b) => !b.ramalan || b.ramalan.length !== b.label.length || !b.ramalan.every((x) => b.label.includes(x))).map((b) => ({ id: b.id, label: b.label, ramalan: b.ramalan })),
  hos_bukan_localhost: hos,
};
simpan('rangkaian.json', permintaan);
simpan('ringkasan.json', ringkasan);
log('ringkasan', JSON.stringify({ tepat: k.tepat, n: k.n, pecahan: k.pecahan, lulus: ringkasan.lulus }));
await tutup();
await vite.close();
