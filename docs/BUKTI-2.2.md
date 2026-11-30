# Bukti PRD §2.2 (P5h)

> **English summary.** Acceptance evidence for PRD §2.2, generated from the raw files in `docs/bukti/p5h/` and the J9 runs. Every flow
> ran on the live app with the invented sample class: Chrome with the built-in model, Chromium without it, and WebKit with an iPhone 13
> profile. Each row gives the measured value linked to its raw file, the target, and the result: "lulus" = met, "**tidak lulus**" = not
> met. Targets that were not met stay visible, among them the class time on a CPU-only host and Lighthouse mobile performance on the
> host. The rest of this page is in Malay.

DIJANA oleh `node scripts/tulis-bukti-22.ts` dari fail di `docs/bukti/p5h/` dan bukti J9. Jangan sunting tangan: ulang
`bash scripts/lighthouse.sh`, `node scripts/bukti-22.ts`,
`KELUAR_HOS=$PWD/docs/bukti/p5h/nano SKRIP_NANO=e2e/nano/aliran.ts deploy/chrome/rakam.sh BENDERA=`, kemudian penjana ini.
Semua aliran berjalan pada URL hidup dengan kelas sintetik. Ralat konsol "aplikasi" = berasal dari hos aplikasi; ralat lain disenaraikan
dengan hos asalnya dan tidak disorok.

## Aliran penuh (import → kit → jana → semak → eksport)

| Persekitaran | Mula (UTC) | Hasil | Ralat konsol aplikasi | Ralat konsol pihak lain |
| --- | --- | --- | --- | --- |
| Chrome dengan model terbina (Chrome/157.0.8103.78, bendera: tiada; `LanguageModel` available) | [2026-11-17T08:01:40.197Z](bukti/p5h/nano/aliran-nano.json) | 30 murid, kit IN_CLOUD, jana peranti: Generated on device 27, Template 3; eksport 30 baris, CSV siap | 0 | tiada |
| Chromium tanpa model peranti (Desktop Chrome 1440, EN): tampal jadual → kit awan → templat | [2026-11-17T06:28:57.800Z](bukti/p5h/aliran.json) | 30 murid diimport; kit IN_CLOUD; 30 ulasan templat 0.4 s; CSV 31 baris + BOM; tiada limpahan | 0 | `www.google.com requestStorageAccess: Permission denied.` |
| Chromium tanpa model peranti (EN): kelas contoh → "Play the recorded run" (laluan rakaman J3) | [2026-11-17T06:29:28.363Z](bukti/p5h/aliran.json) | 29 label "recorded", 0 label "On device" sahaja; CSV 31 baris + BOM; tiada limpahan | 0 | tiada |
| WebKit iPhone 13 (BM): kelas contoh → kit awan → templat | [2026-11-17T06:29:31.956Z](bukti/p5h/aliran.json) | kit IN_CLOUD; 30 ulasan templat 4.8 s; CSV 31 baris + BOM; tiada limpahan | 0 | `www.google.com Failed to load resource: the server responded with a status of 401 (Un` |

## Butir PRD §2.2

| Butir | Nilai diukur | Ambang | Status |
| --- | --- | --- | --- |
| Permintaan awan setiap kelas, aliran `chromium_import_templat` | [1 permintaan (HTTP 200), 5511 bait, nama murid 0, kanari 0](bukti/p5h/aliran.json) | ≤ 1 permintaan, ≤ 8192 bait, 0 medan murid | lulus |
| Permintaan awan setiap kelas, aliran `chromium_rakaman` | [0 permintaan (HTTP tiada), 0 bait, nama murid 0, kanari 0](bukti/p5h/aliran.json) | ≤ 1 permintaan, ≤ 8192 bait, 0 medan murid | lulus |
| Permintaan awan setiap kelas, aliran `webkit_iphone13_templat` | [1 permintaan (HTTP 200), 5478 bait, nama murid 0, kanari 0](bukti/p5h/aliran.json) | ≤ 1 permintaan, ≤ 8192 bait, 0 medan murid | lulus |
| Permintaan awan setiap kelas, aliran `nano` | [1 permintaan, 5495 bait, nama murid 0, kanari 0](bukti/p5h/nano/aliran-nano.json) | ≤ 1 permintaan, ≤ 8192 bait, 0 medan murid | lulus |
| Kelas contoh 30 murid dengan model peranti, laluan CPU (dari J9, tidak diukur dua kali) | [29 draf + 30 panggilan pengelas nota (J11), 20.1 minit (961 s draf + 244 s pengelas)](MEASUREMENTS.md) | ≤ 10 minit | **tidak lulus** |
| Draf EN peranti dipakai, aliran Chrome 2026-11-17T06:55 (selebihnya templat) | [sumber: Generated on device 19, Template 11 dari 30; sebab setiap templat tidak direkod](bukti/p5h/nano/aliran-nano-20261117T0655.json) | ≥ 70%, sebab direkod | **tidak lulus** |
| Draf EN peranti dipakai, aliran Chrome 2026-11-17T07:32 (selebihnya templat) | [23 daripada 30 (77%); templat 7: pengesah menolak 7 (kemajuan_tanpa_data 4, pujian_kuat 1, pilihan_tidak_disalin 2, pujian_purata_rendah 1), model tidak menjawab 0](bukti/p5h/nano/aliran-nano-20261117T0733.json) | ≥ 70% | lulus |
| Model peranti gagal untuk satu murid, aliran Chrome 2026-11-17T07:32 (pengecualian `tulis()` atau jawapan tidak boleh dihurai) | [0: pengecualian 0, jawapan tidak sah 0](bukti/p5h/nano/aliran-nano-20261117T0733.json) | ≤ 0 | lulus |
| Draf EN peranti dipakai, aliran Chrome 2026-11-17T08:01 (selebihnya templat) | [27 daripada 30 (90%); templat 3: pengesah menolak 3 (kemajuan_tanpa_data 2, pilihan_tidak_disalin 1), model tidak menjawab 0](bukti/p5h/nano/aliran-nano.json) | ≥ 70% | lulus |
| Model peranti gagal untuk satu murid, aliran Chrome 2026-11-17T08:01 (pengecualian `tulis()` atau jawapan tidak boleh dihurai) | [0: pengecualian 0, jawapan tidak sah 0](bukti/p5h/nano/aliran-nano.json) | ≤ 0 | lulus |
| Masa dinding butang "Generate on device" dalam aliran Chrome di atas (rujukan, bukan ukuran J9) | [15.3 minit](bukti/p5h/nano/aliran-nano.json) | ≤ 10 minit | **tidak lulus** |
| Mod templat 30 murid (klik → "Done: 30 of 30", URL hidup) | [0.4 s, 4.8 s](bukti/p5h/aliran.json) | ≤ 10 s | lulus |
| Mod templat 30 murid, bina + simpan sahaja (J9, median) | [0.1 s](MEASUREMENTS.md) | ≤ 10 s | lulus |
| Pariti kunci BM dan EN | 563 kunci BM, 563 kunci EN, set sama (ujian `tests/i18n-pariti.test.ts`) | 100% | lulus |
| Lighthouse desktop, hos, 16 CPU (median 3 larian; indeks CPU Lighthouse 684) | [prestasi 100, kebolehcapaian 100](bukti/p5h/lighthouse.json) | ≥ 90 / ≥ 95 | lulus |
| Lighthouse mudah_alih, hos, 16 CPU (median 3 larian; indeks CPU Lighthouse 963) | [prestasi 76, kebolehcapaian 100](bukti/p5h/lighthouse.json) | ≥ 90 / ≥ 95 | **tidak lulus** |
| Lighthouse desktop, pelari Depot depot-ubuntu-24.04-4, 4 CPU (median 3 larian; indeks CPU Lighthouse 4025) | [prestasi 100, kebolehcapaian 100](bukti/p5h/lighthouse-depot.json) | ≥ 90 / ≥ 95 | lulus |
| Lighthouse mudah_alih, pelari Depot depot-ubuntu-24.04-4, 4 CPU (median 3 larian; indeks CPU Lighthouse 4092) | [prestasi 98, kebolehcapaian 100](bukti/p5h/lighthouse-depot.json) | ≥ 90 / ≥ 95 | lulus |
| `pnpm test`, `pnpm e2e` (Chromium), CI Depot | dinilai oleh gerbang pelari pada setiap komit (`.depot/workflows/gerbang.yml`) | hijau | lihat gerbang |

## Nota

- Lighthouse di hos memakai CPU yang dikongsi banyak sesi; indeks CPU Lighthouse yang rendah bermakna pendikitan 4x didarab atas mesin yang
  sudah perlahan, jadi skor prestasi hos lebih rendah daripada peranti biasa. Larian pelari Depot memakai CPU khusus. Kedua-duanya dilapor.
- Ralat `requestStorageAccess: Permission denied.` datang dari bingkai reCAPTCHA Google (App Check), bukan kod Ulas; ia dicatat dalam
  skrin Had (`had.simpan.4`). Ralat pihak lain lain (HTTP dari hos reCAPTCHA atau AI Logic) disenaraikan dalam jadual aliran.
- Amaran App Check `isTokenAutoRefreshEnabled` (J17): apl kini memulakan App Check dengan `isTokenAutoRefreshEnabled: false`, selari dengan
  `automaticDataCollectionEnabled: false` (D9); SDK hanya mencetak amaran bila yang pertama benar dan yang kedua palsu (ujian `tests/kit-awan.test.ts`).
- Pemandu Chrome (CDP) merekod ralat konsol halaman utama sahaja; bingkai pihak ketiga (reCAPTCHA) tidak kelihatan kepadanya.
