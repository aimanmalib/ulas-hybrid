// J8: laman utama (status Nano langsung, CTA kelas contoh, rajah dua lajur) dan kad murid telefon yang dilipat.
// Projek chromium (1440) dan webkit (iPhone 13); juga 320 px. Tiada permintaan keluar dari pelayan ujian.
import { expect, test, type Page } from '@playwright/test';
import en from '../src/i18n/en.json' with { type: 'json' };

const isi = (teks: string, n: Record<string, string | number>) => teks.replace(/\{(\w+)\}/g, (_, k: string) => String(n[k]));

async function sediakan(page: Page, lm: 'available' | 'downloadable' | 'tiada') {
  await page.addInitScript((m: string) => {
    const g = globalThis as { LanguageModel?: unknown };
    if (m === 'tiada') delete g.LanguageModel;
    else g.LanguageModel = { availability: async () => m, create: async () => ({ prompt: async () => '{}', destroy: () => undefined }) };
  }, lm);
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }),
  );
  await page.goto('/');
  await page.getByRole('button', { name: en['app.bahasa.en'] }).click();
}

const limpah = async (page: Page) => {
  const l = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
  expect(l[0], 'tiada limpahan mendatar').toBeLessThanOrEqual(l[1]!);
};

test('laman: satu ayat, CTA (30 pupils), rajah dengan satu anak panah, status langsung', async ({ page, isMobile }) => {
  await sediakan(page, isMobile ? 'tiada' : 'available');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en['laman.tajuk']);
  await expect(page.getByRole('button', { name: `${en['laman.contoh']} ${isi(en['laman.contoh_bilangan'], { n: 30 })}` })).toBeVisible();
  const rajah = page.getByRole('figure', { name: en['laman.rajah.tajuk'] });
  await expect(rajah.getByText(en['laman.rajah.panah'], { exact: true })).toBeVisible();
  await expect(rajah.locator('svg:visible')).toHaveCount(1);
  const status = page.getByRole('region', { name: en['laman.status.label'] });
  // iPhone = mod templat (PRD §4.7); Chromium dengan LanguageModel palsu "available" = sedia.
  await expect(status.getByRole('status')).toHaveText(isMobile ? en['laman.status.tiada'] : en['laman.status.available']);
  await limpah(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await limpah(page);
});

test('laman: tiada LanguageModel = "Not in this browser" + mod templat; perlu muat turun = anggaran minit', async ({ page, isMobile }) => {
  test.skip(isMobile, 'telefon sentiasa mod templat (ujian di atas)');
  await sediakan(page, 'tiada');
  const status = page.getByRole('region', { name: en['laman.status.label'] });
  await expect(status.getByRole('status')).toHaveText(en['laman.status.tiada']);
  await expect(status.getByText(en['laman.status.templat'], { exact: false })).toBeVisible();
  await sediakan(page, 'downloadable');
  await expect(status.getByRole('status')).toHaveText(/one-time download/);
});

test('senarai murid telefon dilipat: tidak 12,000 px; "with warnings" membuka kad dan memfokus medan', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'kad dilipat hanya di telefon; desktop = jadual penuh');
  await sediakan(page, 'tiada');
  await page.getByRole('button', { name: new RegExp(en['laman.contoh']) }).click();
  await expect(page.getByRole('table')).toBeVisible({ timeout: 30_000 });
  const tinggi = await page.evaluate<number>('document.documentElement.scrollHeight');
  expect(tinggi, 'senarai 30 murid di iPhone 13').toBeLessThan(6000);
  // Kad dilipat: medan markah tersembunyi; Butiran membukanya.
  const butang = page.getByRole('button', { name: isi(en['murid.butiran_label'], { no: 1 }), exact: true });
  await expect(butang).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('textbox', { name: isi(en['murid.label_medan'], { medan: en['murid.lajur.nota'], no: 1 }) })).toBeHidden();
  await butang.click();
  await expect(page.getByRole('textbox', { name: isi(en['murid.label_medan'], { medan: en['murid.lajur.nota'], no: 1 }) })).toBeVisible();
  await limpah(page);
  // Lompat ke murid beramaran: kad dibuka, fokus pada medan berisu yang kelihatan.
  await page.getByRole('button', { name: new RegExp(`${isi(en['murid.kiraan_amaran'], { n: '\\d+' })}|${isi(en['murid.kiraan_amaran.satu'], { n: '1' })}`) }).click();
  const fokus = page.locator(':focus');
  await expect(fokus).toBeVisible();
  await expect(fokus).toHaveAttribute('data-isu', /amaran|ralat/);
});

// R58 (juri J58): "Watch a recorded run" is on the first screen whatever Gemini Nano says, and one click plays the recorded run of the
// sample class (30 pupils) on the Comments screen. Also at 320 px: no horizontal overflow with the extra button.
for (const lm of ['available', 'downloadable', 'tiada'] as const) {
  test(`R58: Nano ${lm}: "Watch a recorded run" → recorded run with 30 pupils`, async ({ page }) => {
    test.setTimeout(90_000);
    await sediakan(page, lm);
    const butang = page.getByRole('link', { name: en['laman.rakaman'], exact: true });
    await expect(butang).toBeVisible();
    await expect(page.getByRole('link', { name: en['laman.rakaman'] })).toHaveCount(1);
    await limpah(page);
    if (lm === 'tiada') {
      await page.setViewportSize({ width: 320, height: 700 });
      await expect(butang).toBeVisible();
      await limpah(page);
    }
    await butang.click();
    await expect(page).toHaveURL(/\/kelas\/[^/]+\/ulasan$/, { timeout: 60_000 });
    await expect(page.getByText(en['ulasan.status.rakaman'], { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: isi(en['ulasan.senarai'], { n: 30 }) })).toBeVisible();
    await limpah(page);
  });
}
