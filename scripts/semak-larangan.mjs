#!/usr/bin/env node
// Larangan statik repo (CLAUDE.md, PRD D5 + D9, perangkap WebKit). Keluar 1 bila ada pelanggaran.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SAMBUNGAN = /\.(ts|tsx|js|mjs|css|html)$/;
const LALUAN_AWAN = 'src/keluar/hantarAwan.ts';
/** D137 (pemilik 30 Nov menindih D9 untuk Remote Config SAHAJA): satu modul, dipanggil hanya semasa "Tulis kit". */
export const LALUAN_RC = 'src/kit/remoteConfig.ts';
export const LALUAN_SW = 'src/sw.ts';

/** Setiap peraturan: corak, fail yang terlibat (fungsi laluan), fail dikecualikan, sebab. */
export const PERATURAN = [
  {
    id: 'webkit-blur',
    corak: /backdrop-filter|filter\s*:\s*[^;]*blur\(/,
    kena: (l) => /\.(css|tsx|ts|html)$/.test(l),
    sebab: 'filter: blur / backdrop-filter dilarang (WebKit crash bila beranimasi)',
  },
  {
    id: 'd9-analitik',
    corak: /['"](?:firebase\/(?:analytics|performance)|@firebase\/(?:analytics|performance)[^'"]*)['"]/,
    kena: (l) => l.startsWith('src/'),
    sebab: 'D9: tiada firebase/analytics atau firebase/performance',
  },
  {
    id: 'd9-remote-config',
    corak: /['"](?:firebase\/remote-config|@firebase\/remote-config[^'"]*)['"]/,
    kena: (l) => l.startsWith('src/') && l !== LALUAN_RC,
    sebab: `D137: firebase/remote-config hanya dalam ${LALUAN_RC} (model kit + frasa larangan tambahan, semasa Tulis kit)`,
  },
  {
    id: 'd9-luar',
    corak: /(?:src|href)\s*=\s*["']https?:\/\/|url\(\s*["']?https?:\/\/|@import\s+["']?(?:url\()?\s*["']?https?:\/\//,
    kena: (l) => /\.(css|html|tsx)$/.test(l),
    sebab: 'D9: tiada fon, skrip atau CDN luar',
  },
  {
    id: 'safari-lookbehind',
    corak: /\(\?<[=!]/,
    kena: (l) => l.startsWith('src/'),
    sebab: 'D140: regex lookbehind (?<= / (?<! menggagalkan muat skrip pada Safari sebelum 16.4 (iPhone iOS 15, Mac lama)',
  },
  {
    id: 'model-tempat',
    corak: /\bgetGenerativeModel\b/,
    kena: (l) => l.startsWith('src/') && !l.startsWith('src/kit/') && !l.startsWith('src/ulasan/'),
    sebab: 'getGenerativeModel hanya dalam src/kit/ dan src/ulasan/',
  },
  {
    id: 'd5-rangkaian',
    corak: /\bfetch\s*\(|\bXMLHttpRequest\b|\bsendBeacon\b|\bnew\s+WebSocket\b|\bEventSource\b/,
    // Pengecualian kedua SEMPIT: service worker aset hanya mengambil asal sama (src/pwa/strategi.ts, diuji), bukan awan (D44).
    kena: (l) => l.startsWith('src/') && l !== LALUAN_AWAN && l !== LALUAN_SW,
    sebab: `D5: ${LALUAN_AWAN} satu-satunya laluan rangkaian`,
  },
];

/** @param {{laluan: string, isi: string}[]} fail */
export function semak(fail) {
  const hasil = [];
  for (const { laluan, isi } of fail) {
    const baris = isi.split('\n');
    for (const p of PERATURAN) {
      if (!p.kena(laluan)) continue;
      baris.forEach((b, i) => {
        if (p.corak.test(b)) hasil.push({ id: p.id, laluan, baris: i + 1, sebab: p.sebab });
      });
    }
  }
  return hasil;
}

function jalan(akar, dir, kumpul) {
  for (const nama of readdirSync(join(akar, dir))) {
    const rel = dir ? `${dir}/${nama}` : nama;
    if (statSync(join(akar, rel)).isDirectory()) jalan(akar, rel, kumpul);
    else if (SAMBUNGAN.test(nama)) kumpul.push({ laluan: rel, isi: readFileSync(join(akar, rel), 'utf8') });
  }
  return kumpul;
}

export function kumpulRepo(akar) {
  const fail = [];
  for (const d of ['src', 'public']) {
    try {
      jalan(akar, d, fail);
    } catch {
      /* folder tiada */
    }
  }
  fail.push({ laluan: 'index.html', isi: readFileSync(join(akar, 'index.html'), 'utf8') });
  return fail.map((f) => ({ ...f, laluan: f.laluan.split(sep).join('/') }));
}

if (process.argv[1] && relative(process.argv[1], fileURLToPath(import.meta.url)) === '') {
  const akar = fileURLToPath(new URL('..', import.meta.url));
  const fail = kumpulRepo(akar);
  const langgar = semak(fail);
  for (const l of langgar) console.error(`${l.laluan}:${l.baris} [${l.id}] ${l.sebab}`);
  console.log(`semak-larangan: ${fail.length} fail, ${langgar.length} pelanggaran`);
  process.exit(langgar.length ? 1 : 0);
}
