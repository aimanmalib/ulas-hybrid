// P8 (video): screens for the "generate on device, network off" scene, from the LIVE URL in real Google Chrome with the built-in model
// (container deploy/chrome). Sample class EN -> context -> kit (whatever the live app gives: cloud or template) -> "Generate on device".
// After DRAF_SEBELUM drafts the page goes offline (CDP Network.emulateNetworkConditions); screens keep coming until DRAF_SELEPAS more
// drafts exist. Records every page request with its time, so the video can show which requests happened during generation.
// Also records LanguageModel.availability() for Malay and English input/output (the "Nano cannot write Malay" claim).
// Use (host): KELUAR_HOS=$PWD/docs/bukti/p8 SKRIP_NANO=e2e/nano/video.ts deploy/chrome/rakam.sh BENDERA=
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bukaChrome, log, pembantuUi, tidur } from './chrome.ts';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const baca = <T>(f: string): T => JSON.parse(readFileSync(join(akar, f), 'utf8')) as T;
const en = baca<Record<string, string>>('src/i18n/en.json');
const ms = baca<Record<string, string>>('src/i18n/ms.json');
const URL_HIDUP = process.env.URL ?? readFileSync(join(akar, 'deploy/url-hantar.txt'), 'utf8').trim();
const KELUAR = process.env.KELUAR ?? '/keluar';
const BENDERA = (process.env.BENDERA ?? '').split(',').filter(Boolean);
const DRAF_SEBELUM = Number(process.env.DRAF_SEBELUM ?? 2);
const DRAF_SELEPAS = Number(process.env.DRAF_SELEPAS ?? 3);
mkdirSync(KELUAR, { recursive: true });
const isi = (t: string, n: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(n[k]));

const c = await bukaChrome({ profil: process.env.PROFIL ?? '/profil', keluar: KELUAR, bendera: BENDERA });
const { permintaan, buka, nilai, tutup } = c;
const hasil: Record<string, unknown> = { url: URL_HIDUP, chrome: c.versi.product, bendera: BENDERA, mula: new Date().toISOString(), tangkapan: [] };
const simpan = () => writeFileSync(join(KELUAR, 'video-nano.json'), `${JSON.stringify(hasil, null, 2)}\n`);
await c.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
const tangkap = async (nama: string) => {
  await c.tangkap(join(KELUAR, `${nama}.png`));
  (hasil.tangkapan as unknown[]).push({ nama, masa: new Date().toISOString(), permintaan: permintaan.length });
  log('tangkap', nama);
};
const { tunggu, klikTunggu, ada } = pembantuUi(nilai, { gulung: true });
// Finished drafts = the progress line "{selesai} of {jumlah} students" (ulasan.kemajuan.berjalan) on the comments screen.
const KEMAJUAN = en['ulasan.kemajuan.berjalan']!.replace('{selesai}', '(\\d+)').replace('{jumlah}', '30');
const ungkapanDraf = `Number((document.body.innerText.match(new RegExp(${JSON.stringify(KEMAJUAN)})) ?? [0, 0])[1])`;
const bilDraf = () => nilai<number>(ungkapanDraf);
const bahasa = (l: string) => `LanguageModel.availability({ expectedInputs: [{ type: "text", languages: ["${l}"] }], expectedOutputs: [{ type: "text", languages: ["${l}"] }] })`;

try {
  await buka(URL_HIDUP, 4000);
  await klikTunggu(ms['app.bahasa.en']!);
  await klikTunggu(en['app.tema.terang']!);
  hasil.availability = {
    ms: await nilai<string>(`typeof LanguageModel === "undefined" ? "no LanguageModel" : ${bahasa('ms')}.catch((e) => String(e))`),
    en: await nilai<string>(`typeof LanguageModel === "undefined" ? "no LanguageModel" : ${bahasa('en')}.catch((e) => String(e))`),
  };
  log('availability', JSON.stringify(hasil.availability));
  await klikTunggu(en['laman.contoh']!);
  await tunggu('!!document.querySelector("table")', 30, 'jadual murid');
  await klikTunggu(en['murid.seterusnya']!);
  await klikTunggu(en['konteks.simpan']!);
  await klikTunggu(en['konteks.tulis_kit']!);
  await tunggu('!![...document.querySelectorAll("[data-sumber]")].find((e) => e.offsetParent !== null)', 240, 'kit');
  hasil.sumber_kit = await nilai<string>('[...document.querySelectorAll("[data-sumber]")].find((e) => e.offsetParent !== null).dataset.sumber');
  await nilai('scrollTo(0, 0)');
  await tangkap('n-kit');
  await klikTunggu(isi(en['kit.jana_ulasan']!, { n: 30 }));
  await tunggu(ada(en['ulasan.tajuk']!), 30, 'skrin ulasan');
  await tidur(3000);
  await tangkap('n-ulasan-sedia');
  // A fresh profile has the model "downloadable": the button then reads "Set up the model ... and generate" (ulasan.sediakan).
  const jana = isi(en['ulasan.jana.peranti']!, { n: 30 });
  await klikTunggu((await nilai<boolean>(ada(jana))) ? jana : en['ulasan.sediakan']!.split('(')[0]!.trim(), 60);
  hasil.mula_jana = { masa: new Date().toISOString(), permintaan: permintaan.length };
  await tidur(4000);
  await nilai('scrollTo(0, 0)');
  await tangkap('n-jana-0');
  await tunggu(`${ungkapanDraf} >= ${DRAF_SEBELUM}`, 900, 'draf sebelum luar talian');
  await nilai('scrollTo(0, 0)');
  await tangkap('n-jana-dalam-talian');
  await c.cdp('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  hasil.luar_talian = { masa: new Date().toISOString(), permintaan: permintaan.length, draf: await bilDraf() };
  await tidur(2000);
  await tangkap('n-jana-luar-talian-0');
  const sasaran = (hasil.luar_talian as { draf: number }).draf + DRAF_SELEPAS;
  await tunggu(`${ungkapanDraf} >= ${sasaran}`, 600, 'draf luar talian');
  hasil.akhir_luar_talian = { masa: new Date().toISOString(), permintaan: permintaan.length, draf: await bilDraf(), navigator_onLine: await nilai<boolean>('navigator.onLine') };
  await nilai('scrollTo(0, 0)');
  await tangkap('n-jana-luar-talian');
  await c.cdp('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
} catch (e) {
  hasil.ralat = String(e).slice(0, 500);
  await tangkap('n-ralat').catch(() => undefined);
}
const mulaJana = (hasil.mula_jana as { permintaan: number } | undefined)?.permintaan ?? permintaan.length;
const ringkas = (p: { url: string; method: string; masa: string }) => ({ masa: p.masa, method: p.method, hos: /^https?:/.test(p.url) ? new URL(p.url).host : p.url.slice(0, 20), laluan: /^https?:/.test(p.url) ? new URL(p.url).pathname.slice(0, 80) : '' });
hasil.permintaan_sebelum_jana = permintaan.slice(0, mulaJana).map(ringkas);
hasil.permintaan_semasa_jana = permintaan.slice(mulaJana).map(ringkas);
hasil.generateContent_semasa_jana = permintaan.slice(mulaJana).filter((p) => /generatecontent/i.test(p.url)).length;
hasil.tamat = new Date().toISOString();
simpan();
log(JSON.stringify({ ...hasil, permintaan_sebelum_jana: undefined, permintaan_semasa_jana: (hasil.permintaan_semasa_jana as unknown[]).length }).slice(0, 1500));
await tutup();
