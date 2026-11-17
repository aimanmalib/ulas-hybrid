// J9 (D60): one repeatable measurement run inside the deploy/chrome container (scripts/ukur-semua.sh peranti). Real Google Chrome,
// one Chrome flag set (BENDERA, empty = Chrome default model), one sample class on top of its committed recorded cloud kit
// (data/rakaman/<class id>.json): model availability and download time, one app `tulis()` draft per student (Firebase AI Logic
// ONLY_ON_DEVICE), the drafts through the CURRENT validator, template mode for the class, the device kit fallback (J7) with the config
// time limit, the model name if Chrome exposes it, the installed model manifest, and every page request (canaries). Raw files go to $KELUAR; summary in ringkasan.json.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bukaChrome, log } from './chrome.ts';
import { cariKanari, mulaVite, sesiNano } from './sesiNano.ts';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const KELUAR = process.env.KELUAR ?? '/keluar';
const PROFIL = process.env.PROFIL ?? '/profil';
const baca = <T>(f: string): T => JSON.parse(readFileSync(join(akar, f), 'utf8')) as T;
const kelasCfg = baca<{ contoh_ikut_bahasa: Record<string, string> }>('config/kelas.json');
const ulasanCfg = baca<{ bahasa_peranti: string[]; had_masa_peranti_s: number }>('config/ulasan.json');
const aiCfg = baca<{ sandaran_peranti: { had_masa_s: number } }>('config/ai.json');
const contohCfg = baca<{ kanari: { nilai: string }[] }>('config/contoh.json');
const KELAS = process.env.KELAS || kelasCfg.contoh_ikut_bahasa.en;
const BENDERA = (process.env.BENDERA ?? '').split(',').filter(Boolean);
const ULANG_TEMPLAT = Number(process.env.ULANG_TEMPLAT ?? 3);
const PORT = 8124;
mkdirSync(KELUAR, { recursive: true });
const simpan = (f: string, o: unknown) => writeFileSync(join(KELUAR, f), `${JSON.stringify(o, null, 2)}\n`);

// Recorded cloud kit of this sample class (the file's `kelas` = class id from data/contoh/<name>.json).
const idKelas = baca<{ kelas: { id: string } }>(`data/contoh/${KELAS}.json`).kelas.id;
const failRakaman = readdirSync(join(akar, 'data/rakaman')).map((f) => `data/rakaman/${f}`)
  .find((f) => baca<{ kelas: string }>(f).kelas === idKelas);
if (!failRakaman) throw new Error(`tiada rakaman untuk ${idKelas}`);
const { kit } = baca<{ kit: unknown }>(failRakaman);

const vite = await mulaVite(akar, PORT);
const { versi, permintaan, buka, nilai, tutup } = await bukaChrome({ profil: PROFIL, keluar: KELUAR, bendera: BENDERA });
const n = sesiNano({ buka, nilai }, { port: PORT, bahasa: ulasanCfg.bahasa_peranti, hadDrafS: ulasanCfg.had_masa_peranti_s, tungguMinit: 30 });
const ringkasan: Record<string, unknown> = { chrome: versi.product, bendera: BENDERA, kelas: KELAS, kit_dari: failRakaman, mula: new Date().toISOString() };
ringkasan.baris_arahan = await n.barisArahan();
await n.bukaPerakam();
ringkasan.status_awal = await n.ketersediaan();
const sesi = await n.sediakan(KELAS, kit);
const m = await n.pastikanModel();
ringkasan.status_akhir = m.akhir;
if (m.muat_turun) simpan('muat-turun.json', m.muat_turun);
ringkasan.muat_turun_s = m.muat_turun?.saat ?? null;
log('model', m.akhir, 'muat turun', ringkasan.muat_turun_s);

if (m.akhir === 'available') {
  const failDraf = join(KELUAR, 'draf.jsonl');
  rmSync(failDraf, { force: true });
  const { draf, ralat } = await n.tulisSemua(KELAS, kit, sesi.n, failDraf);
  ringkasan.murid = sesi.n;
  ringkasan.draf = draf.length;
  ringkasan.ralat = ralat;
  // Unrounded ms: the report computes median/max from these (rounding first = rounding twice).
  ringkasan.masa_draf_ms = draf.map((d) => d.masa_ms);
  const pengesah = await nilai<{ murid: number; lulus: number; ditolak: unknown[] }>(
    `pengukur.semakDraf(window.sesi, ${JSON.stringify(kit)}, ${JSON.stringify(draf)})`, false, 120);
  simpan('pengesah.json', pengesah);
  ringkasan.pengesah = { murid: pengesah.murid, lulus: pengesah.lulus, ditolak: pengesah.ditolak.length };
  const kp = await nilai<Record<string, unknown>>('pengukur.masaKitPeranti(window.sesi)', false, aiCfg.sandaran_peranti.had_masa_s + 60);
  simpan('kit-peranti.json', kp);
  ringkasan.kit_peranti = { siap: kp.siap, jumlah: kp.jumlah, henti: kp.henti, masa_s: Math.round(Number(kp.masa_ms) / 100) / 10, had_s: aiCfg.sandaran_peranti.had_masa_s };
  log('kit peranti', JSON.stringify(ringkasan.kit_peranti));
}

// Template mode does not need the model: measured in every run.
const templat: { murid: number; masa_ms: number }[] = [];
for (let i = 0; i < ULANG_TEMPLAT; i++) templat.push(await nilai(`pengukur.masaTemplat(window.sesi, ${JSON.stringify(kit)})`, false, 120));
simpan('templat.json', templat);
ringkasan.templat = templat;

const nm = await n.namaModel(KELUAR, writeFileSync);
ringkasan.model = nm.model;
// The installed on-device model component (Chrome's own manifest in the profile): name and version of the base model actually on disk.
const dirModel = join(PROFIL, 'OptGuideOnDeviceModel');
const manifest = (existsSync(dirModel) ? readdirSync(dirModel) : []).map((v) => join(dirModel, v, 'manifest.json')).filter(existsSync)
  .map((f) => ({ fail: f.slice(PROFIL.length + 1), ...JSON.parse(readFileSync(f, 'utf8')) as { version?: string; BaseModelSpec?: { name: string; version: string } } }));
simpan('model-manifest.json', manifest);
ringkasan.model_dipasang = manifest.map((x) => ({ komponen: x.version, asas: x.BaseModelSpec?.name ?? null, versi_asas: x.BaseModelSpec?.version ?? null }));
const kanari = contohCfg.kanari.map((k) => k.nilai);
const http = permintaan.filter((p) => /^https?:/.test(p.url));
simpan('rangkaian.json', permintaan.map((p) => ({ masa: p.masa, method: p.method, url: p.url.slice(0, 200), bait_badan: p.badan?.length ?? 0 })));
Object.assign(ringkasan, { permintaan_http: http.length, hos: [...new Set(http.map((p) => new URL(p.url).host))].sort(),
  kanari_diuji: kanari.length, kanari_jumpa: cariKanari(permintaan, kanari), tamat: new Date().toISOString() });
simpan('ringkasan.json', ringkasan);
log('siap', KELAS, 'bendera', BENDERA.join(',') || '(tiada)', 'model', nm.model);
await tutup();
await vite.close();
process.exit(0);
