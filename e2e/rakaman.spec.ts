// J3 (D57): larian rakaman kelas contoh EN. Awan gagal (HTTP 400 dipalsukan) dan pelayar tanpa `LanguageModel` = skrin Kit menawarkan
// "Play the recorded run"; selepas main semula, lencana "Cloud · recorded (tarikh)" dan "Built-in AI · recorded" (D59: model dari fail) kelihatan, tiada lencana
// "Cloud"/"On device" sahaja, tiada limpahan (1440, WebKit iPhone 13, 320 px), dan "Run live instead" kembali ke kit langsung.
// Rakaman sebenar J3h (`data/rakaman/kelas-4-amanah.json`, D59); tanpanya ujian ini dilangkau.
import { existsSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import en from '../src/i18n/en.json' with { type: 'json' };
import app from '../config/app.json' with { type: 'json' };

const FAIL = 'data/rakaman/kelas-4-amanah.json';

const limpah = async (page: Page) => {
  const l = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
  expect(l[0], 'tiada limpahan mendatar').toBeLessThanOrEqual(l[1]!);
};

test('awan gagal + tiada Nano: main larian rakaman, label recorded, Run live instead', async ({ page }) => {
  test.skip(!existsSync(FAIL), 'rakaman sebenar belum ada (J3h)');
  test.setTimeout(90_000);
  let generate = 0;
  let awanTerakhir = 0;
  await page.route('**/*', async (route) => {
    const req = route.request();
    if (new URL(req.url()).hostname === '127.0.0.1') return route.continue();
    if (/generatecontent/i.test(req.url())) {
      generate += 1;
      awanTerakhir = Date.now();
      return route.fulfill({ status: 400, contentType: 'application/json', body: '{"error":{"code":400,"message":"e2e"}}' });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await page.goto('/');
  await page.getByRole('button', { name: en['app.bahasa.en'] }).click();
  await page.getByRole('button', { name: en['laman.contoh'] }).click();
  await expect(page.getByRole('table')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('link', { name: en['murid.seterusnya'] }).click();
  await page.getByRole('button', { name: en['konteks.simpan'] }).click();
  await page.getByRole('button', { name: en['konteks.tulis_kit'] }).click();
  await expect(page.getByText(en['kit.sumber.TEMPLAT'], { exact: true })).toBeVisible({ timeout: 30_000 });
  const dimintaSebelum = generate;

  await page.getByRole('button', { name: en['rakaman.main'] }).click();
  await expect(page).toHaveURL(/\/ulasan$/);
  await expect(page.getByText(en['ulasan.status.rakaman'], { exact: true }).first()).toBeVisible();
  expect(generate, 'main semula tidak memanggil awan').toBe(dimintaSebelum);
  await expect(page.getByRole('button', { name: en['rakaman.langsung'] })).toBeVisible();
  // Lencana sumber murid pertama: "<model> · recorded (tarikh, Chrome n)", cth "Gemini Nano · recorded" atau Template bila pengesah semasa menolak draf itu.
  await expect(page.getByText(en['ulasan.sumber.ON_DEVICE'], { exact: true })).toHaveCount(0);
  // J48: the hybrid card names the requested mode and the place each step ran, from the recorded run.
  const kad = page.getByRole('region', { name: en['hibrid.tajuk'] });
  await expect(kad.getByText(en['hibrid.mod.kit'], { exact: true })).toBeVisible();
  await expect(kad.getByText(en['hibrid.mod.peranti'], { exact: true })).toHaveCount(2);
  await expect(kad.getByText(en['hibrid.tempat.peranti'], { exact: true }).first()).toBeVisible();
  await limpah(page);
  const dir = process.env.AUTOPILOT_BUKTI_DIR;
  const nama = test.info().project.name;
  if (dir) await page.screenshot({ path: `${dir}/rakaman-j3-${nama}.png` });
  await page.setViewportSize({ width: 320, height: 640 });
  await limpah(page);
  if (dir) await page.screenshot({ path: `${dir}/rakaman-j3-${nama}-320.png` });

  await page.getByRole('navigation', { name: en['kelas.langkah'] }).getByRole('link', { name: en['kit.tajuk'] }).click();
  await expect(page.getByText(/^Cloud · recorded \(.+\)$/)).toBeVisible();
  await expect(page.getByText(en['kit.sumber.IN_CLOUD'], { exact: true })).toHaveCount(0);
  // Mesej "awan gagal, kit templat dipakai" dari kerja tadi sudah basi selepas main semula: tidak dipapar lagi.
  for (const [k, v] of Object.entries(en)) if (k.startsWith('kit.sebab.') && !v.includes('{')) await expect(page.getByText(v, { exact: true })).toHaveCount(0);
  await limpah(page);
  if (dir) await page.screenshot({ path: `${dir}/rakaman-j3-kit-${nama}-320.png` });
  await page.getByRole('button', { name: en['rakaman.langsung'] }).click();
  await expect(page).toHaveURL(/\/kit$/);
  // Larian langsung melalui laluan biasa: had kadar kit (config) masih terpakai sejak permintaan awan yang gagal tadi. Hos sibuk boleh
  // melepasi tetingkap itu sebelum langkah ini (WebKit diukur > 30 s): mesej hanya dituntut bila masih dalam tetingkap dengan jidar 5 s.
  if (Date.now() - awanTerakhir < (app.had_kadar_kit_saat - 5) * 1000)
    await expect(page.getByText(new RegExp('^' + en['kit.had_kadar'].split('{n}')[0]!))).toBeVisible();
});

// R63 (juri J63): on the recorded-run Comments screen the explanation is one summary line plus a <details>, so at 1440x900 the first
// pupil row and the first comment text sit above the fold. On a phone (WebKit iPhone 13) nothing overflows sideways.
test('R63: recorded run: first pupil row and first comment above the fold at 1440x900', async ({ page }) => {
  test.skip(!existsSync(FAIL), 'rakaman sebenar belum ada (J3h)');
  test.setTimeout(90_000);
  await page.goto('/judge');
  await expect(page).toHaveURL(/\/kelas\/[^/]+\/ulasan$/, { timeout: 60_000 });
  const baris = page.locator('section[aria-labelledby="tajuk-senarai-ulasan"] ol button').first();
  await expect(baris).toBeVisible();
  const ulasan = page.locator('textarea').first();
  await expect(ulasan).toBeVisible();
  const butiran = page.locator('details[data-rakaman-butiran]');
  await expect(page.getByRole('region', { name: en['hibrid.tajuk'] })).toBeVisible();
  const dir = process.env.AUTOPILOT_BUKTI_DIR;
  const nama = test.info().project.name;
  if (nama === 'chromium') {
    await page.evaluate('window.scrollTo(0, 0)');
    if (dir) await page.screenshot({ path: `${dir}/r63-d1440.png` });
    for (const [apa, l] of [['baris murid pertama', baris], ['ulasan pertama', ulasan]] as const) {
      const k = await l.boundingBox();
      expect(k, apa).not.toBeNull();
      expect(k!.y + k!.height, `${apa} di atas lipatan 900`).toBeLessThanOrEqual(900);
    }
    // The full explanation stays on the page, inside the <details>.
    await expect(butiran).toHaveCount(1);
  } else {
    await limpah(page);
    await expect(butiran).toHaveCount(1);
    await butiran.locator('summary').click();
    await expect(butiran.getByText(en['rakaman.templat_band'].split('{band}')[0]!.slice(0, 40))).toBeVisible();
    await limpah(page);
    if (dir) await page.screenshot({ path: `${dir}/r63-iphone13.png` });
    await page.setViewportSize({ width: 320, height: 640 });
    await limpah(page);
  }
});
