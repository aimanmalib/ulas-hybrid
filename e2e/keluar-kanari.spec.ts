// e2e kanari gerbang keluar (PRD §4.3): kelas contoh dengan 6 kanari, setiap skrin yang ada dijalankan, `page.route` merekod
// SETIAP badan permintaan dan memalsukan awan. Tegaskan: tiada nama murid atau nilai kanari dalam mana-mana badan permintaan,
// nama kanari dalam topik disekat oleh panel "Semak apa yang keluar", tiada permintaan ke luar sebelum "Tulis kit", "Tulis kit" (P3a)
// membuat TEPAT SATU permintaan ke hos AI Logic dan selain itu hanya Firebase Installations + Remote Config (D137, model kit dari
// templat palsu), dan menjana ulasan (P4a, mod templat), eksport dan skrin Had (P5) tidak menambah sebarang permintaan.
// Binaan mod `e2e` memakai konfigurasi Firebase sintetik (e2e/firebase.web.e2e.json); tiada permintaan sampai ke internet.
import { expect, test, type Page } from '@playwright/test';
import contoh from '../config/contoh.json' with { type: 'json' };
import ms from '../src/i18n/ms.json' with { type: 'json' };
import en from '../src/i18n/en.json' with { type: 'json' };
import kelasCfg from '../config/kelas.json' with { type: 'json' };
import kitCfg from '../config/kit.json' with { type: 'json' };
import keluarCfg from '../config/keluar.json' with { type: 'json' };
import modelCfg from '../config/ulasan.json' with { type: 'json' };
import { readFileSync } from 'node:fs';
import { HOS_CONFIG, HOS_RC, jawabConfigFirebase } from './configFirebase';

const kamus = { ms, en };
const isi = (teks: string, n: Record<string, string | number>) => teks.replace(/\{(\w+)\}/g, (_, k: string) => String(n[k]));

interface Rekod {
  url: string;
  badan: string;
}

/** Jawapan generateContent palsu (bentuk Gemini Developer API) dengan kit minimum yang sah: satu band, sel lain diisi templat. */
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
/** D137: templat Remote Config palsu = model kit lain daripada lalai config (bukti nilai jauh dipakai). */
const MOD_RC = { model: ['gemini-2.5-flash'], frasa: ['e2e blocked phrase'] };
const hos = (r: Rekod) => new URL(r.url).hostname;

async function rakam(page: Page): Promise<Rekod[]> {
  const rekod: Rekod[] = [];
  await page.route('**/*', async (route) => {
    const req = route.request();
    rekod.push({ url: req.url(), badan: req.postData() ?? '' });
    // Awan dipalsukan: apa-apa ke luar pelayan ujian tidak pernah sampai ke internet.
    if (new URL(req.url()).hostname !== '127.0.0.1') {
      if (await jawabConfigFirebase(route, MOD_RC)) return;
      const kit = req.url().includes(':generateContent');
      return route.fulfill({ status: 200, contentType: 'application/json', body: kit ? jawapanAwan : '{}' });
    }
    return route.continue();
  });
  return rekod;
}

for (const bahasa of ['ms', 'en'] as const) {
  test(`kanari tidak keluar (${bahasa})`, async ({ page }) => {
    // Aliran penuh lima skrin + Had: 20 hingga 32 s di WebKit bila hos sarat, melebihi had lalai 30 s (D44).
    test.setTimeout(90_000);
    const t = kamus[bahasa];
    const rekod = await rakam(page);
    const konsol: string[] = [];
    page.on('console', (m) => m.type() === 'error' && konsol.push(m.text()));
    await page.goto('/');
    await page.getByRole('button', { name: ms['app.bahasa.' + bahasa as keyof typeof ms] }).click();
    await page.getByRole('button', { name: t['laman.contoh'] }).click();
    await expect(page.getByRole('table')).toBeVisible({ timeout: 30_000 });
    const fail = new URL(`../data/contoh/${kelasCfg.contoh_ikut_bahasa[bahasa]}.json`, import.meta.url);
    const nama = (JSON.parse(readFileSync(fail, 'utf8')) as { murid: { nama: string }[] }).murid.map((m) => m.nama);
    expect(nama.length).toBeGreaterThan(0);
    await expect(page.getByRole('textbox').first()).toHaveValue(/\S/);
    const kanariKelas = contoh.kanari.filter((k) => k.medan === 'nama' && nama.includes(k.nilai));
    expect(kanariKelas).toHaveLength(1);

    await page.getByRole('link', { name: t['murid.seterusnya'] }).click();
    const topik = page.getByLabel(t['konteks.topik']);
    await expect(topik).toBeVisible();
    await page.getByRole('button', { name: t['keluar.panel_buka'] }).click();
    const panel = page.getByRole('region', { name: t['keluar.panel_tajuk'] });
    await expect(panel.getByRole('status')).toHaveText(t['keluar.status.sedia']);

    await topik.fill(`Projek ${kanariKelas[0]!.nilai}`);
    await expect(panel.getByRole('status')).toHaveText(isi(t['keluar.status.disekat.satu'], { n: 1 }));
    await topik.fill('Puisi');
    await expect(panel.getByRole('status')).toHaveText(t['keluar.status.sedia']);
    await page.getByRole('button', { name: t['konteks.simpan'] }).click();

    await page.getByRole('link', { name: t['nav.keluar'] }).click();
    await expect(page.getByText(t['keluar.log_kosong'])).toBeVisible();
    await expect(page.getByText(t['keluar.medan_murid_dihantar']).locator('xpath=following-sibling::dd')).toHaveText('0');
    const lebar = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
    expect(lebar[0]).toBeLessThanOrEqual(lebar[1]!);

    const luar = () => rekod.filter((r) => new URL(r.url).hostname !== '127.0.0.1');
    expect(luar(), 'tiada permintaan ke luar sebelum Tulis kit').toEqual([]);

    // Tulis kit (P3a): TEPAT satu permintaan ke hos AI Logic; selain itu hanya Firebase Installations + Remote Config (D137); kit Awan
    // dipapar dengan model dari templat Remote Config palsu.
    await page.goBack();
    await page.getByRole('button', { name: t['konteks.tulis_kit'] }).click();
    await expect(page.getByRole('heading', { level: 1, name: t['kit.tajuk'] })).toBeVisible();
    await expect(page.getByText(t['kit.sumber.IN_CLOUD'], { exact: true })).toBeVisible();
    await expect(page.getByText(t['kit.model_dari.remote_config'], { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: isi(t['kit.jana_ulasan'], { n: nama.length }) })).toBeVisible();
    const lebarKit = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
    expect(lebarKit[0]).toBeLessThanOrEqual(lebarKit[1]!);
    const model = luar().filter((r) => hos(r) === keluarCfg.url_awan);
    expect(model, 'Tulis kit = tepat satu permintaan ke hos AI Logic').toHaveLength(1);
    expect(luar().filter((r) => hos(r) !== keluarCfg.url_awan && !HOS_CONFIG.includes(hos(r))), 'selain itu hanya hos config Firebase').toEqual([]);
    expect(luar().filter((r) => hos(r) === HOS_RC).length, 'Remote Config ditanya semasa Tulis kit').toBeGreaterThan(0);
    const selepasKit = luar().length;
    const [awan] = model;
    expect(new URL(awan!.url).pathname).toContain(`/models/${MOD_RC.model[0]}:generateContent`);
    expect(new TextEncoder().encode(awan!.badan).length).toBeLessThanOrEqual(keluarCfg.had_bait_permintaan);
    const semuaBadan = rekod.map((r) => r.badan + ' ' + r.url).join('\n').toLowerCase();
    for (const n of nama) expect(semuaBadan).not.toContain(n.toLowerCase());
    for (const k of contoh.kanari) expect(semuaBadan).not.toContain(k.nilai.toLowerCase());

    // Ulasan (P4a): pelayar ujian tiada model peranti = mod templat; semua murid dijana tanpa sebarang permintaan baharu.
    await page.getByRole('link', { name: isi(t['kit.jana_ulasan'], { n: nama.length }) }).click();
    await expect(page.getByRole('heading', { level: 1, name: t['ulasan.tajuk'] })).toBeVisible();
    // Chromium Playwright melapor model `downloadable`, WebKit iPhone = telefon: kedua-duanya menawarkan mod templat.
    const teksModel = test.info().project.name === 'webkit' ? t['ulasan.model.telefon'] : t['ulasan.model.downloadable'];
    await expect(page.getByText(isi(teksModel, { n: modelCfg.anggaran_minit_muat_turun }))).toBeVisible();
    await page.getByRole('button', { name: isi(t['ulasan.jana.templat'], { n: nama.length }) }).click();
    await expect(page.getByText(isi(t['ulasan.kemajuan.siap'], { selesai: nama.length, jumlah: nama.length }))).toBeVisible({ timeout: 60_000 }); // 30 template drafts: ~8 s in WebKit on a busy host (J36)
    await expect(page.getByRole('textbox', { name: t['ulasan.teks.ms'] })).toHaveValue(/\S{3}/);
    await expect(page.getByRole('textbox', { name: t['ulasan.teks.en'] })).toHaveValue(/\S{3}/);
    await page.getByRole('button', { name: new RegExp(nama[nama.length - 1]!.split(' ')[0]!) }).first().click();
    expect(luar(), 'ulasan tidak membuat permintaan ke luar').toHaveLength(selepasKit);
    if (bahasa === 'en') await page.emulateMedia({ colorScheme: 'dark' });
    for (const lebarUji of [undefined, 320]) {
      if (lebarUji) await page.setViewportSize({ width: lebarUji, height: 800 });
      const l = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
      expect(l[0], `limpahan ulasan pada ${l[1]} px`).toBeLessThanOrEqual(l[1]!);
      const dir = process.env.AUTOPILOT_BUKTI_DIR;
      if (dir) await page.screenshot({ path: `${dir}/ulasan-p4a-${test.info().project.name}-${bahasa}-${lebarUji ?? 'asal'}.png`, fullPage: false });
    }

    // Eksport (P5): pratonton semua murid, CSV ber-BOM dibina dalam pelayar, tiada permintaan baharu; Had; jalur luar talian.
    const projek = test.info().project.name;
    const dir = process.env.AUTOPILOT_BUKTI_DIR;
    await page.getByRole('link', { name: t['ulasan.ke_eksport'] }).click();
    await expect(page.getByRole('heading', { level: 1, name: t['eksport.tajuk'] })).toBeVisible();
    await expect(page.getByRole('table').getByRole('row')).toHaveCount(nama.length + 1);
    const muatTurun = page.waitForEvent('download');
    await page.getByRole('button', { name: t['eksport.csv'] }).click();
    const csv = readFileSync((await (await muatTurun).path())!);
    expect([...csv.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(csv.toString('utf8').trimEnd().split('\r\n').length).toBeGreaterThanOrEqual(nama.length + 1);
    await page.getByRole('button', { name: t['eksport.salin_semua'] }).click();
    await expect(page.getByRole('status').filter({ hasText: /\S/ }).last()).toBeVisible();
    for (const lebarUji of [390, 320]) {
      await page.setViewportSize({ width: lebarUji, height: 800 });
      const l = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
      expect(l[0], `limpahan eksport pada ${l[1]} px`).toBeLessThanOrEqual(l[1]!);
    }
    if (projek === 'chromium') await page.setViewportSize({ width: 1440, height: 900 });
    if (dir) await page.screenshot({ path: `${dir}/eksport-p5-${projek}-${bahasa}.png`, fullPage: false });
    await page.getByRole('link', { name: t['nav.had'] }).click();
    await expect(page.getByRole('heading', { level: 1, name: t['had.tajuk'] })).toBeVisible();
    await page.context().setOffline(true);
    await expect(page.getByText(t['app.luar_talian'])).toBeVisible();
    const lh = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
    expect(lh[0], 'limpahan had').toBeLessThanOrEqual(lh[1]!);
    if (dir) await page.screenshot({ path: `${dir}/had-p5-${projek}-${bahasa}.png`, fullPage: false });
    await page.context().setOffline(false);
    await expect(page.getByText(t['app.luar_talian'])).toHaveCount(0);
    expect(luar(), 'eksport dan had tidak membuat permintaan ke luar').toHaveLength(selepasKit);
    expect(konsol).toEqual([]);
  });
}
