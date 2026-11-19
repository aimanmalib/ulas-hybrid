<p align="center"><img src="docs/media/logo.svg" width="112" height="112" alt="Logo Ulas"></p>

<h1 align="center">Ulas</h1>

<p align="center"><img src="https://img.shields.io/badge/%23BuildHybridAI-2026-1f5f5b" alt="#BuildHybridAI 2026"> <img src="https://img.shields.io/badge/Firebase%20AI%20Logic-hybrid-1f5f5b" alt="Firebase AI Logic hibrid"> <img src="https://img.shields.io/badge/lesen-MIT-1f5f5b" alt="Lesen: MIT"></p>

<p align="center"><b>Report card comments for a whole class, drafted on the teacher's own computer.</b> · <i>Ulasan rapor untuk seluruh kelas, didraf di komputer guru sendiri.</i><br>
<a href="https://ulas-hybrid.web.app">aplikasi hidup</a> · <a href="#laluan-juri-dalam-3-langkah">laluan juri</a> · <a href="docs/MEASUREMENTS.md">ukuran</a> · <a href="docs/ARCHITECTURE.md">seni bina</a> · <a href="README.md">English</a> · Dibina di Malaysia oleh <a href="https://aimanmalib.com">Aiman Malib</a></p>

![Ulas dengan rangkaian dimatikan: Gemini Nano terus menulis ulasan kelas contoh di peranti](docs/media/ulas-demo.gif)

Di sekolah rendah Malaysia, guru kelas menulis ulasan untuk setiap murid dalam rapor, dua kali setahun, selalunya dalam bahasa
Melayu dan bahasa Inggeris. Cara cepat menulis 30 ulasan hari ini ialah menampal nama, markah dan nota tingkah laku murid ke
dalam chatbot awam. Masalah kedua muncul semasa saya menguji model terbina dalam Chrome: ia tidak menerima bahasa Melayu.
Untuk `ms`, `LanguageModel.availability()` memulangkan `unavailable` ([larian dirakam](docs/bukti/p8/video-nano.json)), dan ujian
awal dengan input Melayu menghasilkan teks bercampur perkataan Indonesia ([laporan spike](docs/SPIKE-NANO.md)).

Ulas membahagikan kerja ikut jenis data. Rekod murid kekal dalam pelayar. Awan menerima ringkasan kelas tanpa nama, sekali,
dan menulis kit kelas: bank frasa bagi setiap tahap penguasaan dalam bahasa Melayu dan Inggeris, serta senarai perkataan yang
tidak boleh dipakai. Gemini Nano dalam Chrome kemudian menulis draf Inggeris setiap murid di peranti melalui Firebase AI Logic,
ulasan Melayu dipasang di peranti dari frasa kit, dan kod menyemak setiap draf sebelum guru melihatnya.

Dibina untuk #BuildHybridAI 2026 (Google Firebase di Devpost), November 2026. Video demo bernarasi sepanjang 2 minit 25 saat;
pautan YouTube akan ditambah di sini selepas ia diterbitkan. Bahan hantar rasmi ialah dalam bahasa Inggeris: [README.md](README.md).

<p align="center"><img src="docs/media/j8-laman-iphone13-gelap.png" width="200" alt="Laman utama Ulas pada iPhone 13 dalam mod gelap"></p>

## Laluan juri dalam 3 langkah

1. Buka <https://ulas-hybrid.web.app> dalam Chrome desktop. Tiada log masuk. Pilihan: buka `chrome://flags`, hidupkan
   "Gemma 4 for Built-in AI" dan mulakan semula Chrome. Laman utama menunjukkan sama ada Gemini Nano sedia, perlu dimuat turun
   sekali, atau tiada dalam pelayar ini.
2. Klik "Cuba kelas contoh" (30 murid rekaan), kemudian "Semak apa yang keluar" untuk melihat JSON tepat yang ke awan, dan
   "Tulis kit". Itulah satu-satunya panggilan awan untuk kelas itu.
3. Klik "Jana ulasan untuk 30 murid". Dengan Gemini Nano, klik "Sediakan model" kali pertama. Tanpa Gemini Nano, klik "Main larian rakaman":
   ia memainkan semula output Firebase AI Logic sebenar dari larian bertarikh, berlabel "recorded", dan setiap draf disemak
   semula dengan peraturan hari ini. Buka "Apa yang keluar" untuk melihat setiap permintaan awan.

## Apa yang diukur

Semua angka dari [`docs/MEASUREMENTS.md`](docs/MEASUREMENTS.md). Hos CPU 4 teras tanpa GPU, Chrome 158.0.8127.36, kelas contoh
Inggeris 30 murid rekaan.

| Ukuran | Chrome lalai | Bendera "Gemma 4 for Built-in AI" hidup |
| --- | --- | --- |
| Draf lulus pengesah semasa | 23 daripada 30 | 26 daripada 30 |
| Saat setiap draf, median / maks | 27.1 / 41.3 | 23.2 / 30.7 |
| Masa peranti untuk kelas, draf dan pengelas nota | 17.0 minit | 14.5 minit |
| Nilai kanari murid dalam mana-mana permintaan | 0 daripada 6 | 0 daripada 6 |

Panggilan kit awan hidup menghantar 5478 bait (had 8192) dengan 0 nama murid. Mod templat membina 30 ulasan dalam 0.1 s.

## Had

- Setiap ulasan ialah draf. Guru mesti membacanya.
- SDK sahaja tidak menyimpan rekod murid di peranti: dalam `@firebase/ai` 3.1.0, `ONLY_ON_DEVICE` memanggil awan bila pelayar
  tiada `LanguageModel` (isu firebase-js-sdk 10635). Ulas memakai pengawalnya sendiri, dan ujian membuktikan apa yang disekat.
- Ulasan Melayu dipasang dari frasa kit, jadi ia kurang pelbagai berbanding draf Inggeris.
- Murid contoh ialah rekaan. Saya belum menguji Ulas bersama guru.

## Cara AI dipakai

Saya membina Ulas dengan ejen pengekodan AI (Claude Code) yang saya arahkan. Ejen menulis kod, ujian dan dokumen dari spesifikasi
bertulis dan pelan berlangkah; setiap langkah mesti lulus ujian dan semakan berasingan. Narasi video ialah klon suara saya
(ElevenLabs), diisytihar dalam video. Dalam aplikasi, setiap panggilan model melalui Firebase AI Logic.

## Jalankan dari klon

```sh
pnpm install --frozen-lockfile
pnpm dev                        # mod templat: tiada kunci Firebase, tiada panggilan awan
bash scripts/gerbang-ujian.sh   # lint, jenis, ujian unit, pariti i18n, binaan
```

Butiran projek Firebase sendiri, ujian dan tempoh pembinaan: [README.md](README.md).

## Lesen

MIT. Lihat [`LICENSE`](LICENSE).
