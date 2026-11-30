// P5h (PRD §2.2): docs/BUKTI-2.2.md DIJANA dari fail bukti, setiap nilai berpautan ke failnya; tiada angka disalin tangan.
// Input: docs/bukti/p5h/aliran.json (scripts/bukti-22.ts), docs/bukti/p5h/nano/aliran-nano.json (e2e/nano/aliran.ts),
// docs/bukti/p5h/lighthouse*.json (scripts/lighthouse.sh), masa 30 murid peranti dari bukti J9 melalui bacaInput (docs/MEASUREMENTS.md,
// tidak diukur dua kali), ambang dari config/ukuran.json + config/keluar.json, kunci bahasa dari src/i18n/*.json.
// Guna: node scripts/tulis-bukti-22.ts > docs/BUKTI-2.2.md   (ujian tests/node/tulis-bukti-22.test.ts menegaskan fail = output)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Jatuhan } from './jatuhan-templat.ts';
import { bacaInput, median } from './tulis-ukuran.ts';

export type Ralat = { teks: string; hos?: string; url?: string };
export type AliranPw = {
  mula: string; ralat: string; sumber_kit?: string; saat_jana_templat_30?: number; csv_bom?: boolean; csv_baris?: number; limpahan?: boolean;
  baris_diimport?: number; label_recorded?: number; label_on_device_sahaja?: number; LanguageModel?: string;
  permintaan_ai_logic: number; status_ai_logic: (number | null)[]; bait_badan_ai_logic: number[]; had_bait: number;
  nama_murid_dalam_badan: number; kanari_dalam_badan: number; ralat_konsol_aplikasi: Ralat[]; ralat_konsol_pihak_ketiga: Ralat[];
};
export type AliranNano = {
  mula: string; chrome: string; bendera: string[]; LanguageModel: string; baris_murid?: number; sumber_kit?: string; minit_jana_peranti_dinding?: number;
  baris_eksport?: number; sumber_ulasan?: Record<string, number>; csv?: string; ralat?: string; permintaan_ai_logic: number; bait_badan_ai_logic: number[];
  had_bait: number; nama_murid_dalam_badan: number; kanari_dalam_badan: number; ralat_konsol_aplikasi: Ralat[]; ralat_konsol_lain: Ralat[];
  jatuhan_templat?: Jatuhan;
};
export type Lighthouse = {
  mesin: string | null; ambang: { prestasi: number; kebolehcapaian: number };
  profil: Record<string, { median: { prestasi: number; kebolehcapaian: number }; larian: { penanda_aras_cpu?: number; masa: string }[] }>;
};
export interface InputBukti {
  pw: Record<string, AliranPw> | null;
  nano: AliranNano | null;
  /** Semua larian aliran Chrome (`aliran-nano*.json`, ikut masa mula; terakhir = `nano`), supaya kadar draf setiap larian dilapor, bukan yang terbaik. */
  nanoSemua: { fail: string; a: AliranNano }[];
  lh: Lighthouse | null;
  lhDepot: Lighthouse | null;
  drafMs: number[] | null;
  /** J11 note classifier milliseconds from the same J9 run (pemerhatian.jsonl); null = not measured in that run. */
  pemerhatianMs?: number[] | null;
  templatMs: number[];
  ambang: { templat_30_saat_maks: number; peranti_30_minit_maks: number; draf_peranti_dipakai_peratus_min: number; peranti_gagal_maks: number };
  kunci: { ms: number; en: number; sama: boolean };
}

const P = 'bukti/p5h';
const l = (t: string | number, f: string) => `[${t}](${f})`;
const ya = (b: boolean) => (b ? 'lulus' : '**tidak lulus**');
const ralatApp = (r: Ralat[]) => (r.length === 0 ? '0' : r.map((x) => `\`${x.teks.slice(0, 80)}\``).join('; '));
const ralatLain = (r: Ralat[]) =>
  r.length === 0 ? 'tiada' : [...new Map(r.map((x) => [`${x.hos ?? x.url ?? ''} ${x.teks.slice(0, 70)}`, x])).keys()].map((k) => `\`${k}\``).join('; ');

function jadualLighthouse(h: Lighthouse | null, fail: string): string[] {
  if (!h) return [`| Lighthouse (${fail}) | belum diukur | | |`];
  return Object.entries(h.profil).map(([nama, p]) => {
    const cpu = p.larian.map((x) => x.penanda_aras_cpu).filter((x): x is number => typeof x === 'number');
    const lulus = p.median.prestasi >= h.ambang.prestasi && p.median.kebolehcapaian >= h.ambang.kebolehcapaian;
    return `| Lighthouse ${nama}, ${h.mesin ?? 'mesin tidak dicatat'} (median ${p.larian.length} larian; indeks CPU Lighthouse ${cpu.length ? median(cpu) : '?'}) | ${l(`prestasi ${p.median.prestasi}, kebolehcapaian ${p.median.kebolehcapaian}`, `${P}/${fail}`)} | ≥ ${h.ambang.prestasi} / ≥ ${h.ambang.kebolehcapaian} | ${ya(lulus)} |`;
  });
}

/** Kadar draf peranti dipakai dan kegagalan model dalam aliran Chrome; tanpa `jatuhan_templat` sebabnya tidak direkod = tidak lulus. */
function barisDraf(n: AliranNano, a: InputBukti['ambang'], fail: string): string[] {
  const f = `${P}/nano/${fail}`;
  const j = n.jatuhan_templat;
  if (!j) {
    const jumlah = Object.values(n.sumber_ulasan ?? {}).reduce((x, y) => x + y, 0);
    return [`| Draf EN peranti dipakai, aliran Chrome ${n.mula.slice(0, 16)} (selebihnya templat) | ${l(`sumber: ${Object.entries(n.sumber_ulasan ?? {}).map(([k, v]) => `${k} ${v}`).join(', ') || 'tiada'} dari ${jumlah}; sebab setiap templat tidak direkod`, f)} | ≥ ${a.draf_peranti_dipakai_peratus_min}%, sebab direkod | ${ya(false)} |`];
  }
  const pc = j.ulasan ? Math.round((100 * j.draf_peranti) / j.ulasan) : 0;
  const senarai = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(', ');
  const tolak = j.draf_ditolak ? ` (${senarai(j.sebab_tolak)})` : '';
  const gagal = j.peranti_gagal - (j.peranti_gagal_pengecualian + j.peranti_gagal_jawapan_tidak_sah) === 0 ? '' : ' (kiraan tidak sepadan)';
  return [
    `| Draf EN peranti dipakai, aliran Chrome ${n.mula.slice(0, 16)} (selebihnya templat) | ${l(`${j.draf_peranti} daripada ${j.ulasan} (${pc}%); templat ${j.templat}: pengesah menolak ${j.draf_ditolak}${tolak}, model tidak menjawab ${j.peranti_gagal}`, f)} | ≥ ${a.draf_peranti_dipakai_peratus_min}% | ${ya(pc >= a.draf_peranti_dipakai_peratus_min)} |`,
    `| Model peranti gagal untuk satu murid, aliran Chrome ${n.mula.slice(0, 16)} (pengecualian \`tulis()\` atau jawapan tidak boleh dihurai) | ${l(`${j.peranti_gagal}: pengecualian ${j.peranti_gagal_pengecualian}${Object.keys(j.pengecualian).length ? ` (${senarai(j.pengecualian)})` : ''}, jawapan tidak sah ${j.peranti_gagal_jawapan_tidak_sah}${gagal}`, f)} | ≤ ${a.peranti_gagal_maks} | ${ya(j.peranti_gagal <= a.peranti_gagal_maks)} |`,
  ];
}

export function janaBukti(i: InputBukti): string {
  const out: string[] = [];
  const t = (...x: string[]) => out.push(...x);
  t('# Bukti PRD §2.2 (P5h)', '',
    '> **English summary.** Acceptance evidence for PRD §2.2, generated from the raw files in `docs/bukti/p5h/` and the J9 runs. Every flow',
    '> ran on the live app with the invented sample class: Chrome with the built-in model, Chromium without it, and WebKit with an iPhone 13',
    '> profile. Each row gives the measured value linked to its raw file, the target, and the result: "lulus" = met, "**tidak lulus**" = not',
    '> met. Targets that were not met stay visible, among them the class time on a CPU-only host and Lighthouse mobile performance on the',
    '> host. The rest of this page is in Malay.', '',
    'DIJANA oleh `node scripts/tulis-bukti-22.ts` dari fail di `docs/bukti/p5h/` dan bukti J9. Jangan sunting tangan: ulang',
    '`bash scripts/lighthouse.sh`, `node scripts/bukti-22.ts`,',
    '`KELUAR_HOS=$PWD/docs/bukti/p5h/nano SKRIP_NANO=e2e/nano/aliran.ts deploy/chrome/rakam.sh BENDERA=`, kemudian penjana ini.',
    'Semua aliran berjalan pada URL hidup dengan kelas sintetik. Ralat konsol "aplikasi" = berasal dari hos aplikasi; ralat lain disenaraikan',
    'dengan hos asalnya dan tidak disorok.', '');

  t('## Aliran penuh (import → kit → jana → semak → eksport)', '', '| Persekitaran | Mula (UTC) | Hasil | Ralat konsol aplikasi | Ralat konsol pihak lain |', '| --- | --- | --- | --- | --- |');
  const n = i.nano;
  if (n) {
    const sumber = Object.entries(n.sumber_ulasan ?? {}).map(([k, v]) => `${k} ${v}`).join(', ');
    const ok = !n.ralat && n.csv === 'siap';
    t(`| Chrome dengan model terbina (${n.chrome}, bendera: ${n.bendera.length ? n.bendera.join(', ') : 'tiada'}; \`LanguageModel\` ${n.LanguageModel}) | ${l(n.mula, `${P}/nano/aliran-nano.json`)} | ${ok ? `${n.baris_murid ?? '?'} murid, kit ${n.sumber_kit}, jana peranti: ${sumber}; eksport ${n.baris_eksport} baris, CSV ${n.csv}` : `**gagal**: ${n.ralat ?? 'CSV tidak siap'}`} | ${ralatApp(n.ralat_konsol_aplikasi)} | ${ralatLain(n.ralat_konsol_lain)} |`);
  } else t('| Chrome dengan model terbina | belum diukur | | | |');
  const nama: Record<string, string> = {
    chromium_import_templat: 'Chromium tanpa model peranti (Desktop Chrome 1440, EN): tampal jadual → kit awan → templat',
    chromium_rakaman: 'Chromium tanpa model peranti (EN): kelas contoh → "Play the recorded run" (laluan rakaman J3)',
    webkit_iphone13_templat: 'WebKit iPhone 13 (BM): kelas contoh → kit awan → templat',
  };
  for (const [k, label] of Object.entries(nama)) {
    const a = i.pw?.[k];
    if (!a) {
      t(`| ${label} | belum diukur | | | |`);
      continue;
    }
    const bahagian = [
      a.baris_diimport !== undefined ? `${a.baris_diimport} murid diimport` : '',
      a.sumber_kit ? `kit ${a.sumber_kit}` : '',
      a.label_recorded !== undefined ? `${a.label_recorded} label "recorded", ${a.label_on_device_sahaja} label "On device" sahaja` : '',
      a.saat_jana_templat_30 !== undefined ? `30 ulasan templat ${a.saat_jana_templat_30.toFixed(1)} s` : '',
      `CSV ${a.csv_baris} baris${a.csv_bom ? ' + BOM' : ' tanpa BOM'}`,
      a.limpahan ? '**limpahan mendatar**' : 'tiada limpahan',
    ].filter(Boolean);
    t(`| ${label} | ${l(a.mula, `${P}/aliran.json`)} | ${a.ralat ? `**gagal**: ${a.ralat.slice(0, 120)}` : bahagian.join('; ')} | ${ralatApp(a.ralat_konsol_aplikasi)} | ${ralatLain(a.ralat_konsol_pihak_ketiga)} |`);
  }
  t('');

  t('## Butir PRD §2.2', '', '| Butir | Nilai diukur | Ambang | Status |', '| --- | --- | --- | --- |');
  const semua = [...Object.entries(i.pw ?? {}).map(([k, a]) => ({ k, f: `${P}/aliran.json`, a })), ...(n ? [{ k: 'nano', f: `${P}/nano/aliran-nano.json`, a: n }] : [])];
  for (const { k, f, a } of semua) {
    const okBait = a.bait_badan_ai_logic.every((b) => b <= a.had_bait);
    const ok = a.permintaan_ai_logic <= 1 && okBait && a.nama_murid_dalam_badan === 0 && a.kanari_dalam_badan === 0;
    const status = 'status_ai_logic' in a ? ` (HTTP ${(a as AliranPw).status_ai_logic.join(', ') || 'tiada'})` : '';
    t(`| Permintaan awan setiap kelas, aliran \`${k}\` | ${l(`${a.permintaan_ai_logic} permintaan${status}, ${a.bait_badan_ai_logic.join('/') || 0} bait, nama murid ${a.nama_murid_dalam_badan}, kanari ${a.kanari_dalam_badan}`, f)} | ≤ 1 permintaan, ≤ ${a.had_bait} bait, 0 medan murid | ${ya(ok)} |`);
  }
  if (i.drafMs) {
    const sd = i.drafMs.reduce((x, y) => x + y, 0) / 1000;
    const sp = (i.pemerhatianMs ?? []).reduce((x, y) => x + y, 0) / 1000;
    const s = sd + sp;
    const nilai = i.pemerhatianMs?.length
      ? `${i.drafMs.length} draf + ${i.pemerhatianMs.length} panggilan pengelas nota (J11), ${(s / 60).toFixed(1)} minit (${Math.round(sd)} s draf + ${Math.round(sp)} s pengelas)`
      : `${i.drafMs.length} draf, ${(s / 60).toFixed(1)} minit (${Math.round(s)} s jumlah draf; pengelas nota J11 tidak diukur dalam larian ini)`;
    t(`| Kelas contoh 30 murid dengan model peranti, laluan CPU (dari J9, tidak diukur dua kali) | ${l(nilai, 'MEASUREMENTS.md')} | ≤ ${i.ambang.peranti_30_minit_maks} minit | ${ya(s <= i.ambang.peranti_30_minit_maks * 60)} |`);
  }
  for (const x of i.nanoSemua) t(...barisDraf(x.a, i.ambang, x.fail));
  if (n?.minit_jana_peranti_dinding !== undefined) t(`| Masa dinding butang "Generate on device" dalam aliran Chrome di atas (rujukan, bukan ukuran J9) | ${l(`${n.minit_jana_peranti_dinding} minit`, `${P}/nano/aliran-nano.json`)} | ≤ ${i.ambang.peranti_30_minit_maks} minit | ${ya(n.minit_jana_peranti_dinding <= i.ambang.peranti_30_minit_maks)} |`);
  const tpl = Object.values(i.pw ?? {}).map((a) => a.saat_jana_templat_30).filter((x): x is number => typeof x === 'number');
  if (tpl.length) t(`| Mod templat 30 murid (klik → "Done: 30 of 30", URL hidup) | ${l(tpl.map((x) => `${x.toFixed(1)} s`).join(', '), `${P}/aliran.json`)} | ≤ ${i.ambang.templat_30_saat_maks} s | ${ya(tpl.every((x) => x <= i.ambang.templat_30_saat_maks))} |`);
  if (i.templatMs.length) t(`| Mod templat 30 murid, bina + simpan sahaja (J9, median) | ${l(`${(median(i.templatMs) / 1000).toFixed(1)} s`, 'MEASUREMENTS.md')} | ≤ ${i.ambang.templat_30_saat_maks} s | ${ya(median(i.templatMs) / 1000 <= i.ambang.templat_30_saat_maks)} |`);
  t(`| Pariti kunci BM dan EN | ${i.kunci.ms} kunci BM, ${i.kunci.en} kunci EN, set ${i.kunci.sama ? 'sama' : 'BERBEZA'} (ujian \`tests/i18n-pariti.test.ts\`) | 100% | ${ya(i.kunci.sama)} |`);
  t(...jadualLighthouse(i.lh, 'lighthouse.json'), ...jadualLighthouse(i.lhDepot, 'lighthouse-depot.json'));
  t('| `pnpm test`, `pnpm e2e` (Chromium), CI Depot | dinilai oleh gerbang pelari pada setiap komit (`.depot/workflows/gerbang.yml`) | hijau | lihat gerbang |', '');

  t('## Nota', '',
    '- Lighthouse di hos memakai CPU yang dikongsi banyak sesi; indeks CPU Lighthouse yang rendah bermakna pendikitan 4x didarab atas mesin yang',
    '  sudah perlahan, jadi skor prestasi hos lebih rendah daripada peranti biasa. Larian pelari Depot memakai CPU khusus. Kedua-duanya dilapor.',
    '- Ralat `requestStorageAccess: Permission denied.` datang dari bingkai reCAPTCHA Google (App Check), bukan kod Ulas; ia dicatat dalam',
    '  skrin Had (`had.simpan.4`). Ralat pihak lain lain (HTTP dari hos reCAPTCHA atau AI Logic) disenaraikan dalam jadual aliran.',
    '- Amaran App Check `isTokenAutoRefreshEnabled` (J17): apl kini memulakan App Check dengan `isTokenAutoRefreshEnabled: false`, selari dengan',
    '  `automaticDataCollectionEnabled: false` (D9); SDK hanya mencetak amaran bila yang pertama benar dan yang kedua palsu (ujian `tests/kit-awan.test.ts`).',
    '- Pemandu Chrome (CDP) merekod ralat konsol halaman utama sahaja; bingkai pihak ketiga (reCAPTCHA) tidak kelihatan kepadanya.');
  return `${out.join('\n')}\n`;
}

export function bacaInputBukti(akar: string): InputBukti {
  const baca = <T>(f: string): T | null => (existsSync(join(akar, f)) ? (JSON.parse(readFileSync(join(akar, f), 'utf8')) as T) : null);
  const pw = baca<Record<string, unknown>>('docs/bukti/p5h/aliran.json');
  const ms = Object.keys(baca<Record<string, string>>('src/i18n/ms.json') ?? {});
  const en = Object.keys(baca<Record<string, string>>('src/i18n/en.json') ?? {});
  const j9 = bacaInput(akar).peranti.lalai ?? null;
  return {
    pw: pw ? (Object.fromEntries(Object.entries(pw).filter(([, v]) => typeof v === 'object' && v !== null)) as Record<string, AliranPw>) : null,
    nano: baca<AliranNano>('docs/bukti/p5h/nano/aliran-nano.json'),
    nanoSemua: (existsSync(join(akar, 'docs/bukti/p5h/nano')) ? readdirSync(join(akar, 'docs/bukti/p5h/nano')) : [])
      .filter((f) => /^aliran-nano.*\.json$/.test(f))
      .map((f) => ({ fail: f, a: baca<AliranNano>(`docs/bukti/p5h/nano/${f}`)! }))
      .sort((x, y) => x.a.mula.localeCompare(y.a.mula)),
    lh: baca<Lighthouse>('docs/bukti/p5h/lighthouse.json'),
    lhDepot: baca<Lighthouse>('docs/bukti/p5h/lighthouse-depot.json'),
    drafMs: j9?.draf_ms ?? null,
    pemerhatianMs: j9?.pemerhatian?.map((x) => x.masa_ms) ?? null,
    templatMs: (j9?.templat ?? []).map((x) => x.masa_ms),
    ambang: (() => {
      const u = baca<InputBukti['ambang']>('config/ukuran.json');
      if (!u) throw new Error('config/ukuran.json tiada');
      const { templat_30_saat_maks, peranti_30_minit_maks, draf_peranti_dipakai_peratus_min, peranti_gagal_maks } = u;
      return { templat_30_saat_maks, peranti_30_minit_maks, draf_peranti_dipakai_peratus_min, peranti_gagal_maks };
    })(),
    kunci: { ms: ms.length, en: en.length, sama: ms.length === en.length && ms.every((k) => en.includes(k)) },
  };
}

if (import.meta.main) process.stdout.write(janaBukti(bacaInputBukti(new URL('..', import.meta.url).pathname)));
