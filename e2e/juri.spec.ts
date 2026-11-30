// J57 (D120): /judge = one link for judges. A fresh browser opens /judge, the sample class loads, the recorded run plays and the
// Comments screen opens with recorded rows and the "Where this class was written" card. No request leaves the browser, and the
// address is replaced (no back-button loop). Chromium 1440 and WebKit iPhone 13, no horizontal overflow.
import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import en from '../src/i18n/en.json' with { type: 'json' };

test('/judge: one link plays the recorded run of the sample class; nothing leaves the browser', async ({ page }) => {
  test.skip(!existsSync('data/rakaman/kelas-4-amanah.json'), 'no recorded run in data/rakaman');
  test.setTimeout(90_000);
  const luar: string[] = [];
  page.on('request', (r) => {
    const hos = new URL(r.url()).hostname;
    if (hos !== '127.0.0.1' && hos !== 'localhost') luar.push(r.url());
  });
  await page.goto('/judge');
  await expect(page).toHaveURL(/\/kelas\/[^/]+\/ulasan$/, { timeout: 60_000 });
  await expect(page.getByText(en['ulasan.status.rakaman'], { exact: true }).first()).toBeVisible();
  const kad = page.getByRole('region', { name: en['hibrid.tajuk'] });
  await expect(kad).toBeVisible();
  await expect(kad.getByText(en['hibrid.mod.kit'], { exact: true })).toBeVisible();
  // D141: the similar-comments notice and the teacher's own sentence field render (and the overflow check below covers them).
  await expect(page.locator('[data-serupa]').first()).toBeVisible();
  await expect(page.getByLabel(en['ulasan.ayat_guru.en'])).toBeVisible();
  const lebar = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
  expect(lebar[0], 'no horizontal overflow').toBeLessThanOrEqual(lebar[1]!);
  expect(await page.evaluate<number>('window.history.length'), 'replaced, not pushed').toBeLessThanOrEqual(2);
  expect(luar, 'no request leaves the browser').toEqual([]);
});
