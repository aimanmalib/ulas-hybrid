// D137: Firebase Remote Config at "Write kit" in a real browser (production build, mode `e2e`; Installations, Remote Config and AI Logic
// are faked with `page.route`, nothing reaches the internet). Chromium 1440 and WebKit iPhone 13.
// (1) A valid template sets the kit model: the one AI Logic request uses that model, the Kit screen says "Model set by Firebase Remote
//     Config", and What leaves the device lists every Firebase config request as "no class data" with the installation token hidden.
// (2) Remote Config fails or does not answer in time: the kit still comes from the cloud with the built-in default model, the line says
//     so, and the model request waits no longer than the configured Remote Config timeout (plus host margin).
import { expect, test, type Page } from '@playwright/test';
import aiCfg from '../config/ai.json' with { type: 'json' };
import kitCfg from '../config/kit.json' with { type: 'json' };
import en from '../src/i18n/en.json' with { type: 'json' };
import { HOS_CONFIG, HOS_INSTALLATIONS, HOS_RC, RC, TOKEN_PALSU, jawabConfigFirebase, type ModRc } from './configFirebase';

interface Rekod {
  url: string;
  kaedah: string;
  masa: number;
}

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
const hos = (r: Rekod) => new URL(r.url).hostname;
const model = (rekod: Rekod[]) => rekod.filter((r) => /generatecontent/i.test(r.url));

/** Sample class in English up to the Context screen; every request off the test server is recorded and faked. */
async function sedia(page: Page, mod: ModRc): Promise<Rekod[]> {
  const rekod: Rekod[] = [];
  await page.route('**/*', async (route) => {
    const req = route.request();
    if (new URL(req.url()).hostname === '127.0.0.1') return route.continue();
    rekod.push({ url: req.url(), kaedah: req.method(), masa: Date.now() });
    if (await jawabConfigFirebase(route, mod)) return;
    return route.fulfill({ status: 200, contentType: 'application/json', body: /generatecontent/i.test(req.url()) ? jawapanAwan : '{}' });
  });
  await page.goto('/');
  await page.getByRole('button', { name: en['app.bahasa.en'] }).click();
  await page.getByRole('button', { name: en['laman.contoh'] }).click();
  await expect(page.getByRole('table')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('link', { name: en['murid.seterusnya'] }).click();
  await page.getByRole('button', { name: en['konteks.simpan'] }).click();
  expect(rekod, 'nothing leaves the browser before Write kit').toEqual([]);
  return rekod;
}

test('valid Remote Config template: kit model from Remote Config, config requests logged without class data', async ({ page }) => {
  test.setTimeout(90_000);
  const mod = { model: ['gemini-2.5-flash'], frasa: ['e2e blocked phrase'] };
  const rekod = await sedia(page, mod);
  await page.getByRole('button', { name: en['konteks.tulis_kit'] }).click();
  await expect(page.getByText(en['kit.sumber.IN_CLOUD'], { exact: true })).toBeVisible({ timeout: 30_000 });
  const butiran = page.getByRole('region', { name: en['kit.butiran'] });
  await expect(butiran.getByText(mod.model[0]!, { exact: true })).toBeVisible();
  await expect(butiran.getByText(en['kit.model_dari.remote_config'], { exact: true })).toBeVisible();
  expect(model(rekod), 'one AI Logic request').toHaveLength(1);
  expect(new URL(model(rekod)[0]!.url).pathname).toContain(`/models/${mod.model[0]}:generateContent`);
  expect(rekod.filter((r) => !/generatecontent/i.test(r.url) && !HOS_CONFIG.includes(hos(r))), 'other requests: Firebase config hosts only').toEqual([]);
  // Measured shape of "Write kit" in a fresh browser: one Installations registration, one Remote Config fetch, one AI Logic call.
  const ringkas: Record<string, number> = {};
  for (const r of rekod.filter((x) => x.kaedah !== 'OPTIONS')) ringkas[`${r.kaedah} ${hos(r)}`] = (ringkas[`${r.kaedah} ${hos(r)}`] ?? 0) + 1;
  console.log(`D137 permintaan Tulis kit (${test.info().project.name}): ${JSON.stringify(ringkas)}`);
  expect(ringkas).toEqual({ [`POST ${HOS_INSTALLATIONS}`]: 1, [`POST ${HOS_RC}`]: 1, [`POST ${new URL(model(rekod)[0]!.url).hostname}`]: 1 });
  for (const lebar of [undefined, 320]) {
    if (lebar) await page.setViewportSize({ width: lebar, height: 800 });
    const l = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
    expect(l[0], `no horizontal overflow at ${l[1]} px`).toBeLessThanOrEqual(l[1]!);
  }

  await page.getByRole('link', { name: en['nav.keluar'] }).click();
  await expect(page.getByRole('heading', { level: 1, name: en['keluar.tajuk'] })).toBeVisible();
  const config = rekod.filter((r) => HOS_CONFIG.includes(hos(r)) && r.kaedah !== 'OPTIONS');
  expect(config.some((r) => hos(r) === HOS_RC)).toBe(true);
  await expect(page.getByText(en['keluar.log_status.config'], { exact: true })).toHaveCount(config.length);
  await expect(page.getByText(en['keluar.medan_murid_dihantar']).locator('xpath=following-sibling::dd')).toHaveText('0');
  expect(await page.locator('body').textContent(), 'installation token hidden in the log').not.toContain(TOKEN_PALSU);
});

for (const mod of ['gagal', 'tamat'] as const) {
  test(`Remote Config ${mod === 'gagal' ? 'fails' : 'times out'}: cloud kit with the built-in default model`, async ({ page }) => {
    test.setTimeout(90_000);
    const rekod = await sedia(page, mod);
    const mula = Date.now();
    await page.getByRole('button', { name: en['konteks.tulis_kit'] }).click();
    await expect(page.getByText(en['kit.sumber.IN_CLOUD'], { exact: true })).toBeVisible({ timeout: 30_000 });
    const butiran = page.getByRole('region', { name: en['kit.butiran'] });
    await expect(butiran.getByText(aiCfg.model_awan[0]!, { exact: true })).toBeVisible();
    await expect(butiran.getByText(en['kit.model_dari.lalai'], { exact: true })).toBeVisible();
    const [m] = model(rekod);
    expect(model(rekod), 'one AI Logic request').toHaveLength(1);
    expect(new URL(m!.url).pathname).toContain(`/models/${aiCfg.model_awan[0]}:generateContent`);
    expect(rekod.some((r) => hos(r) === HOS_RC), 'Remote Config was asked').toBe(true);
    const tunggu = m!.masa - mula;
    // The Remote Config wait is capped by `had_masa_ms`; the margin covers loading the Firebase chunks on a busy host.
    expect(tunggu, 'model request not held beyond the Remote Config timeout').toBeLessThan(RC.had_masa_ms + 10_000);
    if (mod === 'tamat') expect(tunggu, 'the kit waited for the timeout, not longer').toBeGreaterThanOrEqual(RC.had_masa_ms - 250);
  });
}
