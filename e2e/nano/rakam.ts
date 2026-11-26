// J3h langkah 2 (D59). Dijalankan DALAM kontena deploy/chrome (deploy/chrome/rakam.sh): pelayan dev Vite (mod e2e, konfigurasi Firebase
// sintetik; ONLY_ON_DEVICE tidak memanggil rangkaian) → Google Chrome sebenar (bendera dari BENDERA; nama model: lihat D60, manifest model dalam profil) → halaman e2e/nano/rakam.html →
// CDP: sediakan model (gerak isyarat), kemudian SATU panggilan `tulis()` aplikasi setiap murid kelas contoh, atas kit awan yang dirakam
// langkah 1 (state/rakaman/kit-<kelas>.json). Output $KELUAR: <kelas>.json (nama = id kelas, format data/rakaman, disahkan SkemaRakaman), draf-<kelas>.jsonl
// (boleh disambung), status.json, rangkaian.json (semua permintaan halaman), ringkasan.json (kanari, hos bukan localhost).
// J35: KIT_SEDIA=1 = no cloud call at all: the kit is the one already recorded in data/rakaman/<class id>.json (built again by today's
// binaKit filter), only the Nano drafts are new; the recording keeps its kit date and versi_prompt.kit (the prompt that wrote that kit).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SkemaRakaman } from '../../src/rakaman/skema.ts';
import { bukaChrome, log } from './chrome.ts';
import { cariKanari, mulaVite, sesiNano } from './sesiNano.ts';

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

const vite = await mulaVite(akar, PORT);
const { versi, permintaan, buka, nilai, tutup } = await bukaChrome({ profil: PROFIL, keluar: KELUAR, bendera: BENDERA });
const status: Record<string, unknown> = { chrome: versi.product, bendera: BENDERA, mula: new Date().toISOString() };

const n = sesiNano({ buka, nilai }, { port: PORT, bahasa: ulasanCfg.bahasa_peranti, hadDrafS: ulasanCfg.had_masa_peranti_s, tungguMinit: TUNGGU_MINIT });
status.baris_arahan = await n.barisArahan();
await n.bukaPerakam();
status.awal = await n.ketersediaan();
log('status awal', status.awal);
simpan('status.json', status);

const KIT_SEDIA = process.env.KIT_SEDIA === '1';
const rakamanSedia = (nama: string) =>
  baca<{ kit: unknown; versi_prompt: { kit: string } }>(`data/rakaman/${baca<{ kelas: { id: string } }>(`data/contoh/${nama}.json`).kelas.id}.json`);
status.kit_sedia = KIT_SEDIA;

const hasil: Record<string, unknown>[] = [];
for (const nama of KELAS) {
  const { kit } = KIT_SEDIA ? rakamanSedia(nama) : baca<{ kit: unknown }>(`state/rakaman/kit-${nama}.json`);
  const sesi = await n.sediakan(nama, kit);
  log('kelas', sesi.kelas, 'murid', sesi.n);
  const m = await n.pastikanModel();
  if (m.muat_turun) { status.muat_turun = m.muat_turun; simpan('status.json', status); }
  if (m.akhir !== 'available') throw new Error(`model peranti tidak tersedia: ${m.akhir}`);
  const { draf, ralat } = await n.tulisSemua(nama, kit, sesi.n, join(KELUAR, `draf-${nama}.jsonl`));
  const versi_prompt = await nilai<{ kit: string; ulasan: string }>('window.sesi.versi_prompt');
  if (KIT_SEDIA) versi_prompt.kit = rakamanSedia(nama).versi_prompt.kit;
  hasil.push({ nama, kelasId: sesi.kelas, kit, versi_prompt, draf, ralat });
}

const model = process.env.MODEL_NANO || (await n.namaModel(KELUAR, writeFileSync)).model;

const tarikh = new Date().toISOString().slice(0, 10);
const versiChrome = versi.product.replace(/^[^/]*\//, '');
for (const h of hasil) {
  const kitR = h.kit as { tarikh: string };
  const r = SkemaRakaman.parse({ versi: 1, sintetik: true, kelas: h.kelasId, tarikh_kit: kitR.tarikh, tarikh_draf: tarikh, versi_chrome: versiChrome, versi_prompt: h.versi_prompt, kit: h.kit,
    nano: { tarikh, versi_chrome: versiChrome, model, bendera_chrome: BENDERA.map((b) => b.replace(/@\d+$/, '')), draf: h.draf } });
  simpan(`${h.kelasId}.json`, r);
}

const kanari = contohCfg.kanari.map((k) => k.nilai);
const jumpa = cariKanari(permintaan, kanari);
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
