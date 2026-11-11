// e2e kanari gerbang keluar (PRD §4.3): kelas contoh dengan 6 kanari, setiap skrin yang ada dijalankan, `page.route` merekod
// SETIAP badan permintaan dan memalsukan awan. Tegaskan: tiada nama murid atau nilai kanari dalam mana-mana badan permintaan,
// dan nama kanari dalam topik disekat oleh panel "Semak apa yang keluar".
import { expect, test, type Page } from '@playwright/test';
import contoh from '../config/contoh.json' with { type: 'json' };
import ms from '../src/i18n/ms.json' with { type: 'json' };
import en from '../src/i18n/en.json' with { type: 'json' };
import kelasCfg from '../config/kelas.json' with { type: 'json' };
import { readFileSync } from 'node:fs';

const kamus = { ms, en };
const isi = (teks: string, n: Record<string, string | number>) => teks.replace(/\{(\w+)\}/g, (_, k: string) => String(n[k]));

interface Rekod {
  url: string;
  badan: string;
}

async function rakam(page: Page): Promise<Rekod[]> {
  const rekod: Rekod[] = [];
  await page.route('**/*', async (route) => {
    const req = route.request();
    rekod.push({ url: req.url(), badan: req.postData() ?? '' });
    // Awan dipalsukan: apa-apa ke luar pelayan ujian tidak pernah sampai ke internet.
    if (new URL(req.url()).hostname !== '127.0.0.1') return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    return route.continue();
  });
  return rekod;
}

for (const bahasa of ['ms', 'en'] as const) {
  test(`kanari tidak keluar (${bahasa})`, async ({ page }) => {
    const t = kamus[bahasa];
    const rekod = await rakam(page);
    const konsol: string[] = [];
    page.on('console', (m) => m.type() === 'error' && konsol.push(m.text()));
    await page.goto('/');
    await page.getByRole('button', { name: ms['app.bahasa.' + bahasa as keyof typeof ms] }).click();
    await page.getByRole('button', { name: t['laman.contoh'] }).click();
    await expect(page.getByRole('table')).toBeVisible();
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
    await expect(panel.getByRole('status')).toHaveText(isi(t['keluar.status.disekat'], { n: 1 }));
    await topik.fill('Puisi');
    await expect(panel.getByRole('status')).toHaveText(t['keluar.status.sedia']);
    await page.getByRole('button', { name: t['konteks.simpan'] }).click();

    await page.getByRole('link', { name: t['nav.keluar'] }).click();
    await expect(page.getByText(t['keluar.log_kosong'])).toBeVisible();
    await expect(page.getByText(t['keluar.medan_murid_dihantar']).locator('xpath=following-sibling::dd')).toHaveText('0');
    const lebar = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
    expect(lebar[0]).toBeLessThanOrEqual(lebar[1]!);

    const luar = rekod.filter((r) => new URL(r.url).hostname !== '127.0.0.1');
    expect(luar, 'tiada permintaan ke luar sebelum kit awan (P3a)').toEqual([]);
    const semuaBadan = rekod.map((r) => r.badan + ' ' + r.url).join('\n').toLowerCase();
    for (const n of nama) expect(semuaBadan).not.toContain(n.toLowerCase());
    for (const k of contoh.kanari) expect(semuaBadan).not.toContain(k.nilai.toLowerCase());
    expect(konsol).toEqual([]);
  });
}
