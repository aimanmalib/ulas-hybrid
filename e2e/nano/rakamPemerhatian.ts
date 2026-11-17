// J11 (D64) recording. Runs INSIDE the deploy/chrome container (deploy/chrome/rakam.sh with SKRIP_NANO=e2e/nano/rakamPemerhatian.ts):
// for each sample class, the app classifier path (`sediakanPemerhatian` = same prompt + responseConstraint as `binaPengelas`) is run ONCE
// per student with a teacher note on real Gemini Nano, and the RAW answers are added as `pemerhatian` to the existing recording
// data/rakaman/<class>.json (validated by SkemaRakaman). Output $KELUAR: <class>.json (copy to data/rakaman/ after review),
// pemerhatian-<class>.jsonl (resumable), status.json, rangkaian.json, ringkasan.json (non-localhost hosts, errors).
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SkemaRakaman } from '../../src/rakaman/skema.ts';
import { bukaChrome, log } from './chrome.ts';
import { mulaVite, sesiNano } from './sesiNano.ts';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const KELUAR = process.env.KELUAR ?? '/keluar';
const PROFIL = process.env.PROFIL ?? '/profil';
const baca = <T>(f: string): T => JSON.parse(readFileSync(join(akar, f), 'utf8')) as T;
const kelasCfg = baca<{ contoh_ikut_bahasa: Record<string, string> }>('config/kelas.json');
const ulasanCfg = baca<{ bahasa_peranti: string[] }>('config/ulasan.json');
const cfg = baca<{ had_masa_s: number }>('config/pemerhatian.json');
const KELAS = (process.env.KELAS ?? Object.values(kelasCfg.contoh_ikut_bahasa).join(',')).split(',');
// Same flag set as the recorded drafts (data/rakaman nano.bendera_chrome). BENDERA= empty = default Chrome.
const BENDERA = (process.env.BENDERA ?? 'gemma4-for-built-in-ai@1').split(',').filter(Boolean);
const PORT = 8126;
mkdirSync(KELUAR, { recursive: true });
const simpan = (f: string, o: unknown) => writeFileSync(join(KELUAR, f), `${JSON.stringify(o, null, 2)}\n`);

const vite = await mulaVite(akar, PORT);
const { versi, permintaan, buka, nilai, tutup } = await bukaChrome({ profil: PROFIL, keluar: KELUAR, bendera: BENDERA });
const status: Record<string, unknown> = { chrome: versi.product, bendera: BENDERA, mula: new Date().toISOString() };
const n = sesiNano({ buka, nilai }, { port: PORT, bahasa: ulasanCfg.bahasa_peranti, hadDrafS: cfg.had_masa_s + 30, tungguMinit: 30 });
await n.bukaPerakam();
const sediakan = (nama: string) =>
  nilai<{ kelas: string; n: number; versi: string }>(`perakam.sediakanPemerhatian(${JSON.stringify(nama)}).then((s) => { window.sesi = s; return { kelas: s.kelasId, n: s.murid.length, versi: s.versi_prompt }; })`, false, 120);

const tarikh = new Date().toISOString().slice(0, 10);
const versiChrome = versi.product.replace(/^[^/]*\//, '');
const ralat: { kelas: string; i: number; ralat: string }[] = [];
for (const nama of KELAS) {
  const s = await sediakan(nama);
  const m = await n.pastikanModel();
  if (m.akhir !== 'available') throw new Error(`model peranti tidak tersedia: ${m.akhir}`);
  const fail = join(KELUAR, `pemerhatian-${s.kelas}.jsonl`);
  const siap = new Map<string, { muridId: string; teks: string; masa_ms: number }>();
  if (existsSync(fail)) for (const l of readFileSync(fail, 'utf8').split('\n').filter(Boolean)) { const h = JSON.parse(l); siap.set(h.muridId, h); }
  for (let i = 0; i < s.n; i++) {
    const id = await nilai<string>(`window.sesi.murid[${i}].id`);
    if (siap.has(id)) continue;
    try {
      const h = await nilai<{ muridId: string; teks: string; masa_ms: number }>(`perakam.kelasNota(window.sesi, ${i})`, false, cfg.had_masa_s + 30);
      siap.set(id, h);
      appendFileSync(fail, `${JSON.stringify(h)}\n`);
      log(s.kelas, i + 1, '/', s.n, h.teks, `${(h.masa_ms / 1000).toFixed(1)}s`);
    } catch (e) {
      ralat.push({ kelas: s.kelas, i, ralat: String(e).slice(0, 200) });
      log(s.kelas, i + 1, 'GAGAL', String(e).slice(0, 120));
    }
  }
  const asal = baca<Record<string, unknown>>(`data/rakaman/${s.kelas}.json`);
  const r = SkemaRakaman.parse({ ...asal, pemerhatian: { tarikh, versi_chrome: versiChrome, model: process.env.MODEL_NANO || 'Gemini Nano',
    bendera_chrome: BENDERA.map((b) => b.replace(/@\d+$/, '')), versi_prompt: s.versi, hasil: [...siap.values()] } });
  simpan(`${s.kelas}.json`, r);
}
const hos = [...new Set(permintaan.map((p) => new URL(p.url).hostname))].filter((h) => h !== 'localhost' && h !== '127.0.0.1');
simpan('rangkaian.json', permintaan);
simpan('status.json', status);
simpan('ringkasan.json', { tarikh, chrome: versi.product, bendera: BENDERA, ralat, hos_bukan_localhost: hos });
log('siap', JSON.stringify({ ralat: ralat.length, hos }));
await tutup();
await vite.close();
