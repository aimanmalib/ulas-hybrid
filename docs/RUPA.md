# Rupa Ulas (J8, PRD §4.8)

Rujukan rupa untuk setiap potongan UI. Arah: alat kerja guru yang tenang dan boleh dipercayai. Kod membaca token dalam
`src/app/token.css`; tiada warna, bayang atau saiz tertanam dalam modul CSS selain melalui token.

## Prinsip
1. **Satu perkara yang diingati setiap skrin.** Laman utama: rajah aliran data (komputer ini ke awan, satu anak panah
   "class totals, 0 student fields"). Skrin kerja: data guru, bukan hiasan.
2. **Warna = maksud, sama di semua skrin.** `--warna-peranti` (teal) = ditulis di komputer ini; `--warna-awan` (biru) = Firebase di
   awan; `--warna-templat` (oker) = mod templat / Nano tiada; `--warna-ralat` dan `--warna-amaran` hanya untuk semakan data;
   `--warna-fokus` (ungu, D37) tidak berkongsi rona dengan mana-mana status.
3. **Fon sistem sahaja** (D9). Hierarki melalui saiz dan berat: `--saiz-janji` (ayat laman utama, 650), `--saiz-tajuk` (tajuk skrin),
   teks asas 1rem, baris bacaan ≤ 60 hingga 68 aksara.
4. **Sempadan membawa makna.** Garis tegas = di peranti; garis putus = di luar (awan); jalur kiri = tahap (status Nano, isu baris).
   Tiada kad seragam berbayang, tiada gradien.
5. **Gerak:** satu detik sahaja di laman utama (garis panah data mengalir 3 kali, `stroke-dashoffset`, kemudian berhenti);
   `prefers-reduced-motion` mematikannya. Tiada `filter: blur`/`backdrop-filter` (WebKit crash).
6. **Telefon (WebKit iPhone 13) dan 320 px** ialah sasaran sebenar, bukan susunan sampingan: tiada limpahan mendatar; senarai murid
   = kad dilipat (nombor + nama + ringkasan markah, butang Butiran membuka medan penuh); kelas 30 murid ≈ 4,900 px (dahulu 12,759 px).

## Laman utama
- Ayat janji (satu ayat, BM/EN dalam fail bahasa), CTA utama "Try the sample class (30 pupils)" (bilangan dari fail contoh), CTA kedua
  "Start a new class".
- Status Gemini Nano langsung (jalur kiri berwarna + titik + teks; warna tidak pernah satu-satunya isyarat): Ready / Needs a one-time
  download / Downloading n% / Not in this browser (mod templat, dan pautan larian rakaman bila `data/rakaman/` ada). Pautan ke `/had`
  untuk bendera `chrome://flags` (nama bendera dalam `config/ulasan.json` `bendera_chrome`).
- Rajah dua lajur: desktop = grid tiga lajur (komputer, anak panah, awan); ≤ 48rem = bertindan dengan anak panah menegak. Anak panah
  ialah SVG (bukan CSS `perspective`).
- Privasi ringkas tiga baris + dua pautan.

## Tangkapan (`docs/media/`, binaan `--mode e2e`, 17 Nov 2026)
| Fail | Pandangan |
|---|---|
| `j8-laman-d1440-terang.png`, `j8-laman-d1440-gelap.png` | Chromium 1440×900 (status: LanguageModel Chromium headless = perlu muat turun) |
| `j8-laman-iphone13-terang.png`, `j8-laman-iphone13-gelap.png` | WebKit iPhone 13, halaman penuh (mod templat) |
| `j8-laman-w320.png` | WebKit 320 px |
| `j8-murid-iphone13-terang.png`, `j8-murid-buka-iphone13-terang.png` | Senarai murid telefon: dilipat, dan satu kad dibuka |

Ukuran (skrip tangkapan, `scrollWidth <= clientWidth`): tiada limpahan di laman, murid dan had pada kelima-lima pandangan.
