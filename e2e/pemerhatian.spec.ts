// J11 (D64): nota guru → pemerhatian dalam binaan SDK sebenar. Awan (dipalsukan) menulis kit dengan ayat setiap kod pemerhatian;
// `LanguageModel` palsu "available" (EN sahaja, seperti Chrome 157) membaca nota SETIAP murid melalui `responseConstraint` pemerhatian
// dan menulis draf. Ditegaskan: ayat awan kod yang dibaca masuk ulasan BM dan EN, label pemerhatian di rekod murid, dan TIADA nota guru
// dalam mana-mana permintaan model ke rangkaian (satu permintaan sahaja: kit). Rupa: tiada limpahan mendatar (1440). iPhone = mod templat.
import { expect, test, type Page } from '@playwright/test';
import en from '../src/i18n/en.json' with { type: 'json' };
import kitCfg from '../config/kit.json' with { type: 'json' };
import pemerhatianCfg from '../config/pemerhatian.json' with { type: 'json' };
import contoh from '../data/contoh/kelas-4-amanah-english.json' with { type: 'json' };

const awalan = (teks: string) => new RegExp('^' + teks.split('{')[0]!.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const KOD = 'asks_questions';
const ayat = (kod: string, b: 'ms' | 'en') => (b === 'ms' ? `{nama} pemerhatian awan e2e ${kod}.` : `{nama} e2e cloud observation ${kod}.`);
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
  pemerhatian: pemerhatianCfg.kod.map(({ kod }) => ({ kod, ms: ayat(kod, 'ms'), en: ayat(kod, 'en') })),
  larangan: [],
};
const jawapanAwan = JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(kitPalsu) }] }, finishReason: 'STOP' }] });
const murid = contoh.murid.find((m) => /asks questions/i.test(m.nota))!;
const pertama = murid.nama.split(' ')[0]!;

async function pasang(page: Page, badan: string[]) {
  await page.addInitScript((kod: string) => {
    const bahasa = (o: unknown) => ((o as { expectedOutputs?: { languages?: string[] }[] })?.expectedOutputs ?? []).flatMap((x) => x.languages ?? []);
    const w = globalThis as { LanguageModel?: unknown; __notaPeranti?: string[] };
    w.__notaPeranti = [];
    w.LanguageModel = {
      availability: async (o: unknown) => (bahasa(o).every((b) => b === 'en') ? 'available' : 'unavailable'),
      create: async () => ({
        prompt: async (isi: unknown, o?: { responseConstraint?: { properties?: Record<string, unknown> } }) => {
          const s = typeof isi === 'string' ? isi : JSON.stringify(isi);
          if (o?.responseConstraint?.properties?.pemerhatian) {
            w.__notaPeranti!.push(s);
            return JSON.stringify({ pemerhatian: /asks questions/i.test(s) ? [kod] : [] });
          }
          const p = /band: (\w+)\. kekuatan: ([\w, ]+)\. langkah: (\w+)\. kehadiran: (\w+)\./.exec(s);
          if (!p) return '{}';
          return JSON.stringify({ band: p[1], kekuatan: p[2]!.split(', '), langkah: p[3], kehadiran: p[4],
            draf_en: '[NAME] reads with care and takes part in class. Next, [NAME] can plan each paragraph before writing it.' });
        },
        destroy: () => undefined,
      }),
    };
  }, KOD);
  await page.route('**/*', async (route) => {
    const req = route.request();
    if (new URL(req.url()).hostname === '127.0.0.1') return route.continue();
    const model = /generatecontent/i.test(req.url());
    if (model) badan.push(req.postData() ?? '');
    return route.fulfill({ status: 200, contentType: 'application/json', body: model ? jawapanAwan : '{}' });
  });
}

test('nota guru dibaca di peranti; ayat pemerhatian awan masuk BM dan EN; nota tidak ke rangkaian', async ({ page, isMobile }) => {
  // Telefon = mod templat sahaja (PRD §4.7, `telefon()`): tiada Nano, jadi tiada pemerhatian; dikunci ujian unit baris gilir.
  test.skip(isMobile, 'telefon = mod templat');
  test.setTimeout(120_000);
  const badan: string[] = [];
  await pasang(page, badan);
  await page.goto('/');
  await page.getByRole('button', { name: en['app.bahasa.en'] }).click();
  await page.getByRole('button', { name: en['laman.contoh'] }).click();
  await expect(page.getByRole('table')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('link', { name: en['murid.seterusnya'] }).click();
  await page.getByRole('button', { name: en['konteks.simpan'] }).click();
  await page.getByRole('button', { name: en['konteks.tulis_kit'] }).click();
  await expect(page.getByText(en['kit.sumber.IN_CLOUD'], { exact: true })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('link', { name: awalan(en['kit.jana_ulasan']) }).click();
  await page.getByRole('button', { name: awalan(en['ulasan.jana.peranti']) }).click();
  await page.getByRole('button', { name: new RegExp(murid.nama.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).click();
  await expect(page.getByRole('textbox', { name: en['ulasan.teks.ms'] })).toHaveValue(new RegExp(`${pertama}[^.]* pemerhatian awan e2e ${KOD}\\.`), { timeout: 60_000 });
  await expect(page.getByRole('textbox', { name: en['ulasan.teks.en'] })).toHaveValue(new RegExp(`${pertama}[^.]* e2e cloud observation ${KOD}\\.`));
  await expect(page.locator('[data-ujian="pemerhatian"]')).toHaveText(en[`pemerhatian.kod.${KOD}`]);

  const nota = await page.evaluate<string[]>('globalThis.__notaPeranti');
  expect(nota.some((n) => n.includes(murid.nota)), 'nota murid dibaca oleh model peranti').toBe(true);
  expect(nota.join('\n'), 'model peranti tidak menerima nama murid').not.toContain(pertama);
  expect(badan, 'satu permintaan model sahaja (kit)').toHaveLength(1);
  for (const m of contoh.murid) if (m.nota.trim()) expect(badan[0], 'nota guru tidak ke awan').not.toContain(m.nota.trim());
  const l = await page.evaluate<number[]>('[document.documentElement.scrollWidth, document.documentElement.clientWidth]');
  expect(l[0], 'tiada limpahan mendatar').toBeLessThanOrEqual(l[1]!);
  const dir = process.env.AUTOPILOT_BUKTI_DIR;
  if (dir) await page.screenshot({ path: `${dir}/pemerhatian-j11-${test.info().project.name}.png`, fullPage: true });
});
