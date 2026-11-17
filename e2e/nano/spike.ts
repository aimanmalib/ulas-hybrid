// Spike Nano P1 (PRD §2.1). Dijalankan DALAM kontena deploy/chrome (lihat deploy/chrome/spike.sh):
// Xvfb → Google Chrome (profil kekal /profil) → halaman localhost → CDP: availability, create (gerak isyarat), 120 permintaan.
// Output ke $KELUAR: status.json, hasil.jsonl (boleh disambung), rangkaian.json (log permintaan halaman, bentuk HAR), ringkasan.json.
import { createServer } from 'node:http';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { bukaChrome, log, tidur } from './chrome.ts';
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
mkdirSync(KELUAR, { recursive: true });

// 2. Pelayan halaman (localhost = konteks selamat).
const pelayan = createServer((req, res) => {
  const nama = req.url === '/halaman.js' ? 'halaman.js' : 'halaman.html';
  res.setHeader('content-type', nama.endsWith('.js') ? 'text/javascript' : 'text/html');
  res.end(readFileSync(join(sini, nama)));
}).listen(8123, '127.0.0.1');

// 3. Chrome kontena + CDP (e2e/nano/chrome.ts). NANO_BENDERA=1 = bendera spike P1.
const { versi, permintaan, buka, nilai, tutup } = await bukaChrome({ profil: PROFIL, keluar: KELUAR,
  bendera: BENDERA ? ['optimization-guide-on-device-model@2', 'prompt-api-for-gemini-nano@1'] : [] });
await buka('http://localhost:8123/');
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
await tutup();
pelayan.close();
process.exit(0);
