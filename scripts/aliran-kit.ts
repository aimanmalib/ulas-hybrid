// Langkah UI dikongsi (P3b, J9, J2h): dari URL hidup, kelas contoh BM, topik, kit ditulis, sehingga skrin Kit terbuka.
import type { Page } from '@playwright/test';
import ms from '../src/i18n/ms.json' with { type: 'json' };

export async function bukaKitContoh(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.getByRole('button', { name: ms['app.bahasa.ms'] }).click();
  await page.getByRole('button', { name: ms['laman.contoh'] }).click();
  await page.getByRole('table').waitFor();
  await page.getByRole('link', { name: ms['murid.seterusnya'] }).click();
  await page.getByLabel(ms['konteks.topik']).fill('Puisi');
  await page.getByRole('button', { name: ms['konteks.simpan'] }).click();
  await page.getByRole('button', { name: ms['konteks.tulis_kit'] }).click();
  await page.getByRole('heading', { level: 1, name: ms['kit.tajuk'] }).waitFor();
}
