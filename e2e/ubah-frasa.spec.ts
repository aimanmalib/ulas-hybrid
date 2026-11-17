// J10 (D63): "Rewrite this phrase" dalam binaan SDK sebenar (`PREFER_ON_DEVICE`). `LanguageModel` palsu menyokong `en` sahaja (seperti
// Chrome 157): frasa EN ditulis di peranti (0 permintaan `generateContent`), frasa BM jatuh ke awan (dipalsukan) melalui gerbang keluar
// dan pengawal `fetch` (badan = permintaan `ubah_frasa`, tiada nama murid). Rupa: tiada limpahan pada 1440, iPhone 13 dan 320 px.
import { expect, test, type Page } from '@playwright/test';
import en from '../src/i18n/en.json' with { type: 'json' };
import ai from '../config/ai.json' with { type: 'json' };
import kit from '../config/kit.json' with { type: 'json' };
import contoh from '../data/contoh/kelas-4-amanah-english.json' with { type: 'json' };

const PERANTI = '{nama} e2e device rewrite.';
const AWAN = '{nama} ayat awan e2e.';
const isi = (teks: string, n: Record<string, string>) => teks.replace(/\{(\w+)\}/g, (_, k: string) => n[k] ?? `{${k}}`);

async function pasang(page: Page, badan: string[]) {
  await page.addInitScript((teks: string) => {
    const bahasa = (o: unknown) => ((o as { expectedOutputs?: { languages?: string[] }[] })?.expectedOutputs ?? []).flatMap((x) => x.languages ?? []);
    const kitPeranti = (s: string) => {
      const kod = [...s.matchAll(/"kod":"([^"]+)"/g)].map((x) => x[1]);
      const sel = (j: string) => kod.map((k) => ({ komponen: k, en: [`E2E ${j} line.`] }));
      return JSON.stringify({ pembuka: ['{nama} e2e device line.', '{nama} second e2e line.'], kekuatan: sel('strength'), langkah: sel('step') });
    };
    (globalThis as { LanguageModel?: unknown }).LanguageModel = {
      availability: async (o: unknown) => (bahasa(o).every((b) => b === 'en') ? 'available' : 'unavailable'),
      create: async () => ({
        prompt: async (isi: unknown) => {
          const s = JSON.stringify(isi);
          return s.includes('ubah_frasa') ? teks : kitPeranti(s);
        },
        destroy: () => undefined,
      }),
    };
  }, PERANTI);
  await page.route('**/*', async (route) => {
    const req = route.request();
    if (new URL(req.url()).hostname === '127.0.0.1') return route.continue();
    if (/generatecontent/i.test(req.url())) {
      const b = req.postData() ?? '';
      if (!b.includes('ubah_frasa')) return route.fulfill({ status: 400, contentType: 'application/json', body: '{"error":{"code":400,"message":"e2e"}}' });
      badan.push(b);
      const jawapan = { candidates: [{ content: { role: 'model', parts: [{ text: AWAN }] }, finishReason: 'STOP', index: 0 }] };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(jawapan) });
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
  await expect(page.getByText(en['kit.sumber.ON_DEVICE'], { exact: true })).toBeVisible({ timeout: 30_000 });
}

const limpah = async (page: Page) => {
  const l = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
  expect(l[0], 'tiada limpahan mendatar').toBeLessThanOrEqual(l[1]!);
};

test('frasa EN ditulis semula di peranti; frasa BM ke awan melalui gerbang; Use this menggantikan baris', async ({ page }) => {
  test.setTimeout(90_000);
  const badan: string[] = [];
  await pasang(page, badan);
  const band = (await page.locator('details').first().locator('summary span').first().textContent())!.trim();
  expect(kit.band.map((b) => b.kod)).toContain(band);
  const medanEn = page.getByLabel(`${band} · ${en['kit.pembuka']} · ${en['app.bahasa.en']}`, { exact: true });
  await medanEn.click();
  const alat = page.getByRole('group', { name: en['kit.ubah_frasa.tajuk'] });
  await expect(alat).toHaveCount(1);
  await alat.getByRole('button', { name: en['kit.ubah_frasa.gaya.warmer'] }).click();
  await expect(alat.getByText(PERANTI)).toBeVisible();
  await expect(alat.getByText(isi(en['kit.ubah_frasa.sumber.ON_DEVICE'], { model: ai.ubah_frasa.model_peranti }))).toBeVisible();
  expect(badan, 'frasa EN: tiada permintaan awan').toHaveLength(0);
  await limpah(page);
  const dir = process.env.AUTOPILOT_BUKTI_DIR;
  const nama = test.info().project.name;
  if (dir) await alat.screenshot({ path: `${dir}/ubah-frasa-j10-${nama}-peranti.png` });
  await alat.getByRole('button', { name: en['kit.ubah_frasa.guna'] }).click();
  await expect(medanEn).toHaveValue(new RegExp(PERANTI.replace(/[{}.]/g, '\\$&')));

  const medanMs = page.getByLabel(`${band} · ${en['kit.pembuka']} · ${en['app.bahasa.ms']}`, { exact: true });
  await medanMs.click();
  await alat.getByRole('button', { name: en['kit.ubah_frasa.gaya.simpler'] }).click();
  await expect(alat.getByText(AWAN)).toBeVisible({ timeout: 30_000 });
  await expect(alat.getByText(isi(en['kit.ubah_frasa.sumber.IN_CLOUD'], { model: ai.model_awan[0]! }))).toBeVisible();
  expect(badan, 'frasa BM: satu permintaan awan').toHaveLength(1);
  expect(badan[0]).toContain('\\"tugas\\":\\"ubah_frasa\\"');
  for (const m of contoh.murid) expect(badan[0], 'tiada nama murid dalam permintaan').not.toContain(m.nama);
  await limpah(page);
  if (dir) await page.screenshot({ path: `${dir}/ubah-frasa-j10-${nama}-awan.png` });
  await page.setViewportSize({ width: 320, height: 640 });
  await limpah(page);
  if (dir) await alat.screenshot({ path: `${dir}/ubah-frasa-j10-${nama}-320.png` });
});
