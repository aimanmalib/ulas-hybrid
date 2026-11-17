// J3h langkah 1 (D59): rakam SATU kit awan sebenar untuk setiap kelas contoh dari URL hidup (Chromium hos, konteks baharu, tiada awan
// dipalsukan). Yang disimpan = teks mentah jawapan Firebase AI Logic (`candidates[0].content.parts[*].text`) + model dari URL permintaan,
// ke state/rakaman/kit-<kelas>.json (diabaikan git). Langkah 2 (`e2e/nano/rakam.ts`, kontena Chrome) membaca fail ini.
// Guna (di hos): node scripts/rakam-kit.ts [url] [ms,en]
// Kelas contoh tidak diubah (topik fail contoh dipakai) supaya `versiPrompt` main semula sama dengan semasa merakam.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import ms from '../src/i18n/ms.json' with { type: 'json' };
import en from '../src/i18n/en.json' with { type: 'json' };
import kelasCfg from '../config/kelas.json' with { type: 'json' };
import keluarCfg from '../config/keluar.json' with { type: 'json' };
import contoh from '../config/contoh.json' with { type: 'json' };

const url = process.argv[2] || readFileSync(new URL('../deploy/url-hantar.txt', import.meta.url), 'utf8').trim();
const bahasaSemua = (process.argv[3] ?? 'en,ms').split(',') as ('ms' | 'en')[];
const keluar = 'state/rakaman';
mkdirSync(keluar, { recursive: true });
const teks = { ms, en };

interface Entri {
  request: { url: string; postData?: { text?: string } };
  response: { status: number; content: { text?: string } };
}

async function rakamSatu(bahasa: 'ms' | 'en') {
  const t = teks[bahasa];
  const nama = kelasCfg.contoh_ikut_bahasa[bahasa];
  const murid = (JSON.parse(readFileSync(new URL(`../data/contoh/${nama}.json`, import.meta.url), 'utf8')) as { murid: { nama: string }[] }).murid;
  const har = `${process.env.TMPDIR ?? '/tmp'}/ulas-rakam-kit-${process.pid}-${bahasa}.har`;
  const pelayar = await chromium.launch();
  const konteks = await pelayar.newContext({ viewport: { width: 1440, height: 900 }, locale: bahasa === 'ms' ? 'ms-MY' : 'en-GB', recordHar: { path: har, content: 'embed' } });
  const page = await konteks.newPage();
  const mula = Date.now();
  let ralat = '';
  try {
    await page.goto(url);
    await page.getByRole('button', { name: t[`app.bahasa.${bahasa}`], exact: true }).click();
    await page.getByRole('button', { name: t['laman.contoh'] }).click();
    await page.getByRole('table').waitFor();
    await page.getByRole('link', { name: t['murid.seterusnya'] }).click();
    await page.getByRole('button', { name: t['konteks.simpan'] }).click();
    await page.getByRole('button', { name: t['konteks.tulis_kit'] }).click();
    await page.getByRole('heading', { level: 1, name: t['kit.tajuk'] }).waitFor();
    await page.locator('[data-sumber]:visible').first().waitFor({ timeout: 240_000 });
    await page.waitForTimeout(2000);
  } catch (e) {
    ralat = String(e);
  }
  const sumber = await page.locator('[data-sumber]:visible').first().getAttribute('data-sumber').catch(() => null);
  await konteks.close();
  await pelayar.close();
  const entri = (JSON.parse(readFileSync(har, 'utf8')) as { log: { entries: Entri[] } }).log.entries;
  rmSync(har, { force: true });
  const ai = entri.filter((e) => new URL(e.request.url).hostname === keluarCfg.url_awan);
  const lulus = ai.filter((e) => e.response.status === 200 && e.response.content.text).at(-1);
  const badan = ai.map((e) => `${e.request.postData?.text ?? ''} ${e.request.url}`).join('\n').toLowerCase();
  const ringkasan = {
    kelas: nama,
    masa: new Date(mula).toISOString(),
    saat: Math.round((Date.now() - mula) / 1000),
    sumber_kit: sumber,
    status_ai_logic: ai.map((e) => e.response.status),
    medan_murid_dalam_badan: murid.filter((m) => badan.includes(m.nama.toLowerCase())).length,
    kanari_dalam_badan: contoh.kanari.filter((k) => badan.includes(k.nilai.toLowerCase())).length,
    ralat,
  };
  console.log(JSON.stringify(ringkasan));
  if (sumber !== 'IN_CLOUD' || !lulus) throw new Error(`kit ${nama} bukan IN_CLOUD (${sumber}); tiada fail ditulis`);
  if (ringkasan.medan_murid_dalam_badan || ringkasan.kanari_dalam_badan) throw new Error(`kit ${nama}: medan murid/kanari dalam badan awan`);
  const jawapan = JSON.parse(lulus.response.content.text as string) as { candidates: { content: { parts: { text?: string }[] } }[] };
  const model = /\/models\/([^:/?]+):/.exec(lulus.request.url)?.[1];
  if (!model) throw new Error(`model tidak dijumpai dalam URL ${new URL(lulus.request.url).pathname}`);
  const kit = { tarikh: ringkasan.masa.slice(0, 10), model, teks: jawapan.candidates[0]?.content.parts.map((p) => p.text ?? '').join('') ?? '' };
  writeFileSync(`${keluar}/kit-${nama}.json`, `${JSON.stringify({ kit, ringkasan }, null, 2)}\n`);
}

for (const b of bahasaSemua) await rakamSatu(b);
