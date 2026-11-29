// J6 (D55): pengawal ONLY_ON_DEVICE dalam pelayar sebenar, binaan e2e (Firebase sintetik, awan dipalsukan dengan `page.route`).
// (1) Tiada `LanguageModel`: kit = SATU permintaan model; menjana ulasan dan butang "Test the guard" = 0 permintaan model lagi.
// (2) Chromium: `LanguageModel` palsu "available" semasa muat, kemudian hilang sebelum "Generate on device": baris gilir gagal
//     dengan mesej peranti, 0 permintaan model (sebelum J6, SDK menghantar setiap rekod murid ke awan dalam keadaan ini).
import { expect, test, type Page } from '@playwright/test';
import en from '../src/i18n/en.json' with { type: 'json' };
import kitCfg from '../config/kit.json' with { type: 'json' };

/** Awalan teks i18n sebelum pemegang `{n}` pertama, sebagai regex (bilangan murid kelas contoh tidak dikunci di sini). */
const awalan = (teks: string) => new RegExp('^' + teks.split('{')[0]!.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

const kitPalsu = {
  frasa: [
    {
      band: kitCfg.band[0]!.kod,
      pembuka: { ms: ['{nama} ayat kit e2e.'], en: ['{nama} e2e kit line.'] },
      kekuatan: [],
      langkah: [],
      kehadiran: { baik: { ms: 'b', en: 'b' }, sederhana: { ms: 's', en: 's' }, rendah: { ms: 'r', en: 'r' } },
    },
  ],
  larangan: [],
};
const jawapanAwan = JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(kitPalsu) }] }, finishReason: 'STOP' }] });

/** Rekod setiap permintaan panggilan model yang SAMPAI ke rangkaian (pengawal menyekat sebelum `page.route` melihatnya). */
async function rakamModel(page: Page): Promise<string[]> {
  const badan: string[] = [];
  await page.route('**/*', async (route) => {
    const req = route.request();
    if (new URL(req.url()).hostname === '127.0.0.1') return route.continue();
    const model = /generatecontent/i.test(req.url());
    if (model) badan.push(req.postData() ?? '');
    return route.fulfill({ status: 200, contentType: 'application/json', body: model ? jawapanAwan : '{}' });
  });
  return badan;
}

async function keUlasan(page: Page, model: string[]) {
  await page.goto('/');
  await page.getByRole('button', { name: en['app.bahasa.en'] }).click();
  await page.getByRole('button', { name: en['laman.contoh'] }).click();
  await expect(page.getByRole('table')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('link', { name: en['murid.seterusnya'] }).click();
  await page.getByRole('button', { name: en['konteks.simpan'] }).click();
  await page.getByRole('button', { name: en['konteks.tulis_kit'] }).click();
  await expect(page.getByText(en['kit.sumber.IN_CLOUD'], { exact: true })).toBeVisible();
  expect(model, 'Tulis kit = satu permintaan model').toHaveLength(1);
  await page.getByRole('link', { name: awalan(en['kit.jana_ulasan']) }).click();
  await expect(page.getByRole('heading', { level: 1, name: en['ulasan.tajuk'] })).toBeVisible();
}

test('tanpa LanguageModel: ulasan dan butang Test the guard = 0 permintaan model', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => delete (globalThis as { LanguageModel?: unknown }).LanguageModel);
  const model = await rakamModel(page);
  await keUlasan(page, model);
  await page.getByRole('button', { name: awalan(en['ulasan.jana.templat']) }).click();
  // 30 template comments, then the list refreshes from IndexedDB: WebKit on a loaded host (load 31 on 16 cores, 30 Nov) needed > 5 s.
  await expect(page.getByRole('textbox', { name: en['ulasan.teks.en'] })).toHaveValue(/\S{3}/, { timeout: 60_000 });
  expect(model, 'ulasan tanpa LanguageModel tidak membuat permintaan model').toHaveLength(1);

  await page.getByRole('link', { name: en['nav.keluar'] }).click();
  await page.getByRole('button', { name: en['keluar.pengawal_uji'] }).click();
  await expect(page.getByText(en['keluar.pengawal_hasil.disekat'])).toBeVisible();
  await expect(page.getByText(en['keluar.log_status.pengawal'])).toBeVisible();
  expect(model, 'rekod kanari butang tidak sampai ke rangkaian').toHaveLength(1);
  const l = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
  expect(l[0]).toBeLessThanOrEqual(l[1]!);
  const dir = process.env.AUTOPILOT_BUKTI_DIR;
  if (dir) {
    await page.getByRole('heading', { name: en['keluar.pengawal_tajuk'] }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${dir}/pengawal-j6-${test.info().project.name}.png`, fullPage: false });
  }
});

test('LanguageModel hilang sebelum Generate on device: 0 permintaan model', async ({ page }) => {
  test.skip(test.info().project.name !== 'chromium', 'WebKit iPhone = mod templat telefon; butang peranti tiada');
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    const sesi = { prompt: async () => '{}', destroy: () => undefined };
    (globalThis as { LanguageModel?: unknown }).LanguageModel = { availability: async () => 'available', create: async () => sesi };
  });
  const model = await rakamModel(page);
  await keUlasan(page, model);
  const peranti = page.getByRole('button', { name: awalan(en['ulasan.jana.peranti']) });
  await expect(peranti).toBeVisible();
  await page.evaluate(() => delete (globalThis as { LanguageModel?: unknown }).LanguageModel);
  await peranti.click();
  await expect(page.getByText(en['ulasan.gagal.peranti'])).toBeVisible();
  expect(model, 'tiada rekod murid ke awan bila LanguageModel hilang').toHaveLength(1);
});
