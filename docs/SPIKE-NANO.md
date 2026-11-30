# Spike Nano (P1, PRD §2.1): laporan

> **English summary.** First Gemini Nano test, 11 Nov 2026: Chrome 157 stable in a container on a CPU-only host (no GPU), 60 invented
> pupils with Malay and English teacher notes, 120 requests. Two prompt designs: A, Nano picks the band, strengths and next step and
> writes the comment; B, the app computes those and Nano only writes the English comment. Valid JSON 120 of 120 for both; usable English
> drafts A 30 of 60 (50%), B 50 of 60 (83%); band in line with the marks A 75.8%, B 100% (copied); 0 planted values in any network
> request; median per pupil on CPU 18.3 s (A) and 19.4 s (B). Decision D34: design B. When a record gave Malay component names, Nano
> wrote Malay mixed with Indonesian ("berbicara", "pikiran Anda"), so Malay text comes from the cloud kit and Nano writes English only.
> The rest of this report is in Malay; the raw files are in `docs/bukti/spike-nano/`.

Diukur 11 Nov 2026 (UTC) di hos, laluan (a) PRD §2.1: Google Chrome stabil **157.0.8103.50** dalam kontena `deploy/chrome/` (Xvfb,
tiada GPU, laluan CPU; kontena dihadkan 12 CPU dan 24 GB). Laluan (b) laptop pemilik tidak diuji (S2 lalai: tiada laptop).
Kaedah dan sebab: D32. Data: D33 (60 murid sintetik dari dua kelas × nota guru BM dan EN = 120 permintaan, 6 kanari).
Rubrik draf EN: `tests/rubrik.md`. Semua angka di bawah disalin dari fail dalam `docs/bukti/spike-nano/` (dijana `e2e/nano/spike.ts`).

## Dua varian prompt

| Varian | Apa yang Nano terima | Apa yang Nano pulangkan (`responseConstraint`) |
|---|---|---|
| A `nano_pilih` | Markah, purata, kehadiran, nota guru; julat band dalam arahan sistem | Pilih band, kekuatan, langkah, kehadiran + tulis `draf_en` |
| B `pilihan_diberi` | Sama + pilihan yang dikira aplikasi (band dari purata, 2 komponen tertinggi, komponen terendah, kategori kehadiran: logik mod templat PRD §4.5) | Salin pilihan + tulis `draf_en` |

Varian B diuji kerana varian A gagal ambang EN dan band. Varian B juga menambah "never he or she, do not invent names" pada arahan
sistem. Cubaan pertama varian B memberi nama komponen BM (Menulis, Lisan) dalam rekod dan Nano menulis draf dalam bahasa Melayu
bercampur Indonesia (15 jawapan pertama, `hasil-pilihan-diberi-v1-bocor-bm.jsonl`); larian dihentikan, rekod kini memberi kod
komponen sahaja dan arahan menyebut "English only". Angka varian B di bawah ialah larian selepas pembetulan itu.

## Keputusan setiap ukuran (ambang PRD §2.1)

| Ukuran | Ambang | Varian A | Varian B | Keputusan |
|---|---|---|---|---|
| `availability()` menjadi `available` | ≤ 20 minit selepas `create()` pertama | **80 s** (`downloadable` → `downloading` → `available`, tanpa bendera `chrome://flags`) | sama (model sudah ada) | LULUS |
| JSON sah ikut `responseConstraint` | ≥ 95% daripada 120 | **100%** (120/120) | **100%** (120/120) | LULUS |
| Draf EN boleh dipakai (rubrik, 60 draf kelas 5 Bestari dinilai agen) | ≥ 70% | **50%** (30/60) | **83%** (50/60) | A gagal; B LULUS |
| Band Nano selari dengan band markah | ≥ 90% | **75.8%** (±1 band: 99.2%) | **100%** (disalin) | A gagal: band ditentukan aplikasi |
| `NotSupportedError` nota BM dengan `expectedInputs` en | ≤ 20% | **0%** (0/60 nota BM) | **0%** | LULUS |
| Median masa setiap murid (CPU) | ≤ 15 s; maks ≤ 40 s | median **18.3 s**, maks **25.4 s** | median **19.4 s**, maks **35.2 s** | median gagal, maks LULUS |
| Kanari dalam permintaan rangkaian halaman | 0 | **0** (3 permintaan, semua `localhost`) | **0** (3 permintaan) | LULUS |

Ukuran tambahan (bukan ambang): kategori kehadiran selari A **52.5%**, B **99.2%**; pemegang `[NAME]` dipakai A **99.2%**, B **96.7%**;
kata ganti jantina dalam draf B **5%**; draf dalam had 70 patah A dan B **100%**; angka rekaan dalam draf A 4 draf, B 1 draf.
Kekuatan dan langkah pilihan Nano tidak direkod dalam larian A (medan ditambah selepas itu); kesannya kelihatan dalam rubrik K2.

## Rubrik draf EN

`rubrik-nano-pilih.json` dan `rubrik-pilihan-diberi.json` menyenaraikan kriteria yang gagal bagi setiap draf. Corak:

- **Varian A:** 29 daripada 60 draf gagal K2 (selari dengan rekod). Nano hampir selalu memberi "writing" sebagai langkah seterusnya
  walaupun menulis ialah komponen tertinggi murid itu, dan memuji komponen terendah. Juga: satu draf dalam BM, satu nama rekaan
  ("Clara"), kata ganti jantina dalam 14 draf.
- **Varian B:** 10 draf tidak boleh dipakai: pujian "strong" untuk murid band terendah (9 draf), kod komponen BM dalam teks
  (BACA, Lisan, Tulis; 11 draf, kebanyakannya satu-satunya kesilapan), satu perkataan Hindi, satu langkah tidak berkaitan.
- 10 draf rawak varian B untuk pemilik: `docs/bukti/spike-nano/sampel-pemilik.md` (juga di the owner's drop folder).

## Keputusan (D34)

**LULUS dengan pilihan dikira aplikasi** (varian B). Laluan peranti wujud di Chrome stabil tanpa bendera; tiada sebab tarik diri.

1. Band, kekuatan, langkah dan kehadiran dikira deterministik (sama dengan mod templat) dan diberi kepada Nano; Nano menulis
   `draf_en` sahaja dan menyalin pilihan dalam skema `PilihanUlasan` supaya pengesah boleh menyemaknya (lajur "jika gagal" baris band:
   pengesah menindih band; Nano tidak lagi memilih).
2. Pengesah P4a menambah semakan dari corak varian B: kod komponen dalam teks, kata ganti jantina, perkataan pujian kuat untuk dua band
   terendah (senarai dalam `config/pengesah.json`), aksara bukan Latin. Prompt P4a memberi nama komponen dalam English (dari kit).
3. Masa: median 19.4 s > 15 s, maks 35.2 s ≤ 40 s → baris gilir latar dengan kemajuan dan jeda; had kelas 45 kekal; 30 murid kira-kira
   10 minit di CPU. Mod templat kekal serta-merta untuk yang tidak mahu menunggu.
4. `nano_tulis_ms` kekal `false`: cubaan B pertama menunjukkan BM Nano bercampur Indonesia ("berbicara", "pikiran Anda").
5. Bendera `optimization-guide-on-device-model` = BypassPerfRequirement tidak perlu dicuba: model dimuat turun dan berjalan tanpanya.

## Ulang

```
docker build -t ulas-chrome:spike deploy/chrome
deploy/chrome/spike.sh <label> [VARIAN=pilihan_diberi] [HAD_PERMINTAAN=n] [FASA=status] [NANO_BENDERA=1]
```

Output ke `state/spike-nano/<label>/` (diabaikan git; boleh disambung). Profil Chrome dan model pada volum `ulas-chrome-profil`
(kira-kira 4 GB) yang dicipta oleh larian dan DIBUANG sendiri bila larian tamat (D66, `deploy/chrome/profil.sh buang`; dilangkau bila
kontena lain masih memakainya). Larian berantai: `SIMPAN_PROFIL=1` pada semua kecuali yang terakhir supaya model dimuat turun sekali.
Setiap larian berasingan memuat turun model semula (kira-kira 80 s). Imej `ulas-chrome:spike` dipangkas hos bila tiada kontena: baris
`bina-imej.sh` di atas WAJIB setiap kali.
