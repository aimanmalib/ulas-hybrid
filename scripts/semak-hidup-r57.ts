// R57h (D128): the deployed site after the R57h deploy, no cloud call. Chromium 1440x900 and WebKit iPhone 13 (then 320 px): home page
// heading, ONE "Watch a recorded run" link (R58), no horizontal overflow; the link plays the recorded run of the sample class (30 pupils,
// "recorded" status, R62/R63 replay path). Any request to the AI Logic host is aborted and counted (must stay 0).
//   host: node scripts/semak-hidup-r57.ts [url] [out.json]
import { chromium, devices, webkit, type Page } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import en from '../src/i18n/en.json' with { type: 'json' };
import keluarCfg from '../config/keluar.json' with { type: 'json' };

const url = process.argv[2] ?? readFileSync(new URL('../deploy/url-hantar.txt', import.meta.url), 'utf8').trim();
const keluar = process.argv[3] ?? 'docs/bukti/r57/semak-hidup.json';
const isi = (t: string, n: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(n[k]));
const limpah = (page: Page) => page.evaluate<number>('document.documentElement.scrollWidth - document.documentElement.clientWidth');

const hasil: Record<string, unknown>[] = [];
for (const [nama, jenis, guna] of [
  ['chromium-1440', chromium, { viewport: { width: 1440, height: 900 } }],
  ['webkit-iphone13', webkit, devices['iPhone 13']],
] as const) {
  const pelayar = await jenis.launch();
  const page = await (await pelayar.newContext(guna)).newPage();
  let awan = 0;
  await page.route(`**://${keluarCfg.url_awan}/**`, (r) => { awan += 1; return r.abort(); });
  const baris: Record<string, unknown> = { pelayar: nama, ok: false };
  try {
    await page.goto(url);
    await page.getByRole('button', { name: en['app.bahasa.en'] }).click();
    await page.getByRole('heading', { level: 1, name: en['laman.tajuk'] }).waitFor();
    const butang = page.getByRole('link', { name: en['laman.rakaman'], exact: true });
    await butang.waitFor();
    baris.butang_rakaman = await page.getByRole('link', { name: en['laman.rakaman'] }).count();
    baris.limpah_laman = await limpah(page);
    if (nama.startsWith('webkit')) {
      await page.setViewportSize({ width: 320, height: 700 });
      baris.limpah_laman_320 = await limpah(page);
      await page.setViewportSize(devices['iPhone 13'].viewport);
    }
    await butang.click();
    await page.waitForURL(/\/kelas\/[^/]+\/ulasan$/, { timeout: 60_000 });
    await page.getByText(en['ulasan.status.rakaman'], { exact: true }).first().waitFor();
    await page.getByRole('heading', { level: 2, name: isi(en['ulasan.senarai'], { n: 30 }) }).waitFor();
    baris.limpah_ulasan = await limpah(page);
    if (process.env.AUTOPILOT_BUKTI_DIR) await page.screenshot({ path: `${process.env.AUTOPILOT_BUKTI_DIR}/r57-hidup-${nama}.png` });
    if (nama.startsWith('webkit')) {
      await page.setViewportSize({ width: 320, height: 700 });
      baris.limpah_ulasan_320 = await limpah(page);
    }
    const limpahan = Object.entries(baris).filter(([k]) => k.startsWith('limpah')).map(([, v]) => v as number);
    baris.ok = baris.butang_rakaman === 1 && limpahan.every((v) => v <= 0);
  } catch (e) {
    baris.ralat = String(e).split('\n')[0]!.slice(0, 200);
  }
  baris.permintaan_awan = awan;
  hasil.push(baris);
  await pelayar.close();
}
const ringkasan = { url, masa: new Date().toISOString(), lulus: hasil.every((b) => b.ok && b.permintaan_awan === 0), hasil };
writeFileSync(keluar, `${JSON.stringify(ringkasan, null, 1)}\n`);
console.log(JSON.stringify(ringkasan));
process.exit(ringkasan.lulus ? 0 : 1);
