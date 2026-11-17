// J7 (D56): awan gagal (HTTP 400 dipalsukan) + `LanguageModel` palsu yang menolak `ms` seperti Chrome 157, dalam binaan SDK sebenar.
// (1) SDK `PREFER_IN_CLOUD` TIDAK menyerahkan kit penuh dwibahasa kepada Nano (tiada `create()` dengan output `ms`); sandaran aplikasi
//     menulis satu band setiap peringkat; kemajuan + butang Berhenti kelihatan dan tidak melimpah (Chromium 1440 dan WebKit iPhone 13,
//     juga 320 px); Berhenti = kit templat, isyarat `prompt()` dibatalkan.
// (2) Nano menjawab: lencana "On device (fallback)" dan mesej BM dari templat.
import { expect, test, type Page } from '@playwright/test';
import en from '../src/i18n/en.json' with { type: 'json' };

type Mod = 'lambat' | 'jawab';

async function pasang(page: Page, mod: Mod) {
  await page.addInitScript((m: Mod) => {
    const rekod = { outputMs: 0, create: 0, prompt: 0, batal: 0 };
    (globalThis as { __lm?: unknown }).__lm = rekod;
    const bahasa = (o: unknown) =>
      ((o as { expectedOutputs?: { languages?: string[] }[] })?.expectedOutputs ?? []).flatMap((x) => x.languages ?? []);
    const jawapan = (teks: string) => {
      const kod = [...teks.matchAll(/"kod":"([^"]+)"/g)].map((x) => x[1]);
      const sel = (jenis: string) => kod.map((k) => ({ komponen: k, en: [`E2E ${jenis} line.`] }));
      return JSON.stringify({ pembuka: ['{nama} e2e device line.'], kekuatan: sel('strength'), langkah: sel('step') });
    };
    (globalThis as { LanguageModel?: unknown }).LanguageModel = {
      availability: async (o: unknown) => (bahasa(o).includes('ms') ? 'unavailable' : 'available'),
      create: async (o: unknown) => {
        rekod.create += 1;
        if (bahasa(o).includes('ms')) rekod.outputMs += 1;
        return {
          prompt: (isi: unknown, opsyen?: { signal?: AbortSignal }) => {
            rekod.prompt += 1;
            if (m === 'jawab') return Promise.resolve(jawapan(JSON.stringify(isi)));
            return new Promise((_, tolak) =>
              opsyen?.signal?.addEventListener('abort', () => {
                rekod.batal += 1;
                tolak(new DOMException('aborted', 'AbortError'));
              }),
            );
          },
          destroy: () => undefined,
        };
      },
    };
  }, mod);
  await page.route('**/*', async (route) => {
    const req = route.request();
    if (new URL(req.url()).hostname === '127.0.0.1') return route.continue();
    if (/generatecontent/i.test(req.url())) return route.fulfill({ status: 400, contentType: 'application/json', body: '{"error":{"code":400,"message":"e2e"}}' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await page.goto('/');
  await page.getByRole('button', { name: en['app.bahasa.en'] }).click();
  await page.getByRole('button', { name: en['laman.contoh'] }).click();
  await expect(page.getByRole('table')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('link', { name: en['murid.seterusnya'] }).click();
  await page.getByRole('button', { name: en['konteks.simpan'] }).click();
  await page.getByRole('button', { name: en['konteks.tulis_kit'] }).click();
}

const lm = (page: Page) => page.evaluate(() => (globalThis as unknown as { __lm: Record<string, number> }).__lm);
const limpah = async (page: Page) => {
  const l = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
  expect(l[0], 'tiada limpahan mendatar').toBeLessThanOrEqual(l[1]!);
};

test('awan gagal + Nano lambat: kemajuan band, Berhenti = templat; SDK tidak menyerahkan kit dwibahasa', async ({ page }) => {
  test.setTimeout(90_000);
  await pasang(page, 'lambat');
  await expect(page.getByText(en['kit.peranti.menulis'])).toBeVisible({ timeout: 30_000 });
  const kemajuan = page.locator('[data-ujian="kemajuan-kit"]');
  await expect(kemajuan).toHaveText(/^Band \S+ · 1 of \d+ · \d+ s of the \d+ s limit$/);
  const berhenti = page.getByRole('button', { name: en['kit.peranti.batal'] });
  await expect(berhenti).toBeVisible();
  await limpah(page);
  const dir = process.env.AUTOPILOT_BUKTI_DIR;
  if (dir) await page.screenshot({ path: `${dir}/kit-sandaran-j7-${test.info().project.name}.png` });
  await page.setViewportSize({ width: 320, height: 640 });
  await limpah(page);
  if (dir) await page.screenshot({ path: `${dir}/kit-sandaran-j7-${test.info().project.name}-320.png` });
  await berhenti.click();
  await expect(page.getByText(en['kit.sebab.peranti_batal'])).toBeVisible();
  await expect(page.getByText(en['kit.sumber.TEMPLAT'], { exact: true })).toBeVisible();
  const r = await lm(page);
  expect(r.outputMs, 'tiada sesi Nano untuk output BM (kit penuh)').toBe(0);
  expect(r.prompt).toBe(1);
  expect(r.batal, 'isyarat Berhenti sampai ke prompt() Chrome').toBe(1);
});

test('awan gagal + Nano menjawab: lencana On device (fallback), BM dari templat', async ({ page }) => {
  test.setTimeout(90_000);
  await pasang(page, 'jawab');
  await expect(page.getByText(en['kit.sumber.ON_DEVICE'], { exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(en['kit.sandaran.penuh'])).toBeVisible();
  const r = await lm(page);
  expect(r.outputMs).toBe(0);
  expect(r.prompt).toBeGreaterThan(0);
  await limpah(page);
});
