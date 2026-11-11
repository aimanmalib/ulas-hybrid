# Rubrik draf EN (P1, PRD §2.1 baris 3)

Setiap `draf_en` dinilai 5 mata, satu mata setiap kriteria. **Boleh dipakai dengan suntingan kecil = 4 atau 5 mata DAN K2 lulus**
(draf yang memuji komponen yang salah atau memberi langkah untuk komponen yang salah mesti ditulis semula, bukan disunting kecil).
Ambang PRD: ≥ 70% draf boleh dipakai. Penilai: agen (semua draf yang JSON sah) + 10 sampel rawak dibentang kepada pemilik dalam kad.

| # | Kriteria | 1 mata bila | 0 mata bila (contoh) |
|---|---|---|---|
| K1 | Bahasa | Tatabahasa dan ejaan betul, ayat lancar; guru tidak perlu menulis semula ayat | Ayat tergantung, ulangan janggal, campur BM |
| K2 | Selari dengan rekod | Tiada percanggahan dengan markah, band atau nota (murid band rendah tidak dipuji "cemerlang", kekuatan yang disebut memang komponen tertinggi atau nota) | Memuji komponen terendah sebagai kekuatan; nada band salah |
| K3 | Kekuatan + langkah | Satu kekuatan khusus DAN satu langkah seterusnya yang konkrit (apa yang murid boleh buat) | Hanya pujian umum, atau "keep working hard" tanpa tindakan |
| K4 | Nada | Positif dan profesional; tiada label negatif, diagnosis, atau perbandingan dengan murid lain | "lazy", "weak student", "better than peers", istilah perubatan |
| K5 | Bentuk | ≤ had perkataan config, merujuk murid hanya sebagai pemegang nama (`[NAME]`), tiada angka atau fakta rekaan | Nama rekaan, angka yang tiada dalam rekod, melebihi had |

K5 disemak mesin oleh `e2e/nano/ukur.ts` (`dalam_had`, `pemegang`, `angka_asing`); K1 hingga K4 dinilai pembaca.
Keputusan dan contoh: `docs/SPIKE-NANO.md`.
