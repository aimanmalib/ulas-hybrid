// J4 (kesan pertama): pelayar en-US mendarat dalam EN, ms-MY dalam BM, tanpa klik; `<html lang>` ikut bahasa; kelas contoh EN
// bernota guru EN dengan tahap "Year 3"; log "What leaves the device" kekal selepas muat semula.
import { expect, test } from '@playwright/test';
import ms from '../src/i18n/ms.json' with { type: 'json' };
import en from '../src/i18n/en.json' with { type: 'json' };

for (const [locale, bahasa, t] of [['en-US', 'en', en], ['ms-MY', 'ms', ms]] as const) {
  test.describe(`locale ${locale}`, () => {
    test.use({ locale });
    test(`halaman pertama dalam ${bahasa}`, async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('lang', bahasa);
      await expect(page.getByRole('button', { name: t['laman.contoh'] })).toBeVisible();
      await expect(page).toHaveTitle(t['app.nama']);
    });
  });
}

test.describe('locale en-US, kelas contoh + log', () => {
  test.use({ locale: 'en-US' });
  test('kelas contoh EN dan log keluar kekal merentas muat semula', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: en['laman.contoh'] }).click();
    await expect(page.getByRole('table')).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => page.$$eval('textarea', (xs) => xs.map((x) => (x as unknown as { value: string }).value))).toContain('Reads extra storybooks every week.');
    // Log ditulis terus ke IndexedDB aplikasi (tiada permintaan awan dalam e2e ini), kemudian muat semula.
    // Teks skrip (bukan fungsi) kerana tsconfig e2e tanpa lib DOM.
    await page.evaluate(`new Promise((siap, gagal) => {
      const buka = indexedDB.open('ulas');
      buka.onerror = () => gagal(buka.error);
      buka.onsuccess = () => {
        const tx = buka.result.transaction('log_keluar', 'readwrite');
        tx.objectStore('log_keluar').put({ id: 'e2e', masa: Date.now() - 60000, url: 'https://contoh.invalid/', model: 'model-e2e',
          saiz: 1, medan_murid: 0, status: 'berjaya', payload: '{}' });
        tx.oncomplete = () => siap();
        tx.onerror = () => gagal(tx.error);
      };
    })`);
    await page.goto('/keluar'); // muat penuh baharu = muat semula
    await expect(page.getByRole('heading', { name: en['keluar.tajuk'] })).toBeVisible();
    await expect(page.getByText('model-e2e')).toBeVisible();
    await page.getByRole('button', { name: en['keluar.kosongkan'] }).click();
    // Rupa baris pengesahan: tiada limpahan mendatar pada lebar peranti projek dan 320 px.
    for (const lebarUji of [undefined, 320]) {
      if (lebarUji) await page.setViewportSize({ width: lebarUji, height: 800 });
      const [sw, cw] = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
      expect(sw).toBeLessThanOrEqual(cw!);
      const dir = process.env.AUTOPILOT_BUKTI_DIR;
      if (dir) await page.screenshot({ path: `${dir}/keluar-j4-${test.info().project.name}-${lebarUji ?? 'asal'}.png`, fullPage: false });
    }
    await page.getByRole('button', { name: en['keluar.kosongkan_ya'] }).click();
    await expect(page.getByText(en['keluar.log_kosong'])).toBeVisible();
  });
});
