<p align="center"><img src="docs/media/logo.svg" width="112" height="112" alt="Ulas logo"></p>

<h1 align="center">Ulas</h1>

<p align="center"><img src="https://img.shields.io/badge/%23BuildHybridAI-2026-1f5f5b" alt="#BuildHybridAI 2026"> <img src="https://img.shields.io/badge/Firebase%20AI%20Logic-hybrid-1f5f5b" alt="Firebase AI Logic hybrid"> <img src="https://img.shields.io/badge/licence-MIT-1f5f5b" alt="Licence: MIT"> <a href="https://github.com/aimanmalib/ulas-hybrid/actions/workflows/ci.yml"><img src="https://github.com/aimanmalib/ulas-hybrid/actions/workflows/ci.yml/badge.svg" alt="CI status"></a></p>

<p align="center"><b>Report card comments for a whole class, drafted on the teacher's own computer.</b> · <i>Ulasan rapor untuk seluruh kelas, didraf di komputer guru sendiri.</i><br>
<a href="https://ulas-hybrid.web.app">live app</a> · <a href="https://ulas-hybrid.web.app/judge">judge path in one click</a> · <a href="https://youtu.be/myyUh_eGZr8">&#9654; demo video, 2 min 17 s</a> · <a href="#judge-path-in-3-steps">all steps</a> · <a href="#where-we-use-firebase-ai-logic">Firebase AI Logic in the code</a> · <a href="docs/MEASUREMENTS.md">measurements</a> · <a href="docs/deck.pdf">8-slide deck (PDF)</a> · <a href="docs/ARCHITECTURE.md">architecture</a> · <a href="#bahasa-melayu">Bahasa Melayu</a> · Built in Malaysia by <a href="https://aimanmalib.com">Aiman Malib</a></p>

Ulas drafts a report card comment for every pupil in a class, in Malay and English. Each pupil's name, marks and note stay
on the teacher's laptop, where Gemini Nano writes the comment; the cloud gets one model request per class with class totals only.
On a laptop with an Nvidia RTX 3060 the class of 30 took 3 minutes 28 seconds ([measured](#what-we-measured)), and ten educators
tried the sample class on 30 Nov ([what they said](#what-teachers-said)).

![Ulas playing the recorded run of the sample class (cloud kit recorded 25 Nov, Gemini Nano drafts recorded 26 Nov): the badge on each row says where the comment was written, then a Gemini Nano draft that passed the checks and a draft the validator rejected, with its reason](docs/media/ulas-demo.gif)

In Malaysian primary schools the class teacher writes a comment on every pupil's report, twice a year, often in Malay and in
English. 461,198 children started Year One in 2025 ([Deputy Education Minister, via The Star](https://www.thestar.com.my/news/nation/2025/02/18/more-pupils-starting-school-this-session)); with cohorts of that
size, Years 1 to 3 alone mean roughly 2.7 million written comments a year. The quick way to write 30 of them today is to paste the children's names, marks and behaviour notes into a public
chatbot. A second problem showed up when I tested the model built into Chrome: it does not take Malay. Asked for `ms`,
`LanguageModel.availability()` returns `unavailable` ([recorded run](docs/bukti/p8/video-nano.json)), and an early test with
Malay input came back mixed with Indonesian words ([spike report](docs/SPIKE-NANO.md)).

Ulas splits the work by what the data is. Pupil records stay in the browser. The cloud receives an anonymous class summary,
once, and writes a class kit: a phrase bank for each mastery band in Malay and English, and a list of words no comment may use.
Gemini Nano in Chrome then writes each pupil's English draft on the device through Firebase AI Logic, the Malay comment is
assembled on the device from the kit's phrases, and code checks every draft before the teacher sees it.

Built for #BuildHybridAI 2026 (Google Firebase on Devpost), November 2026. The narrated demo video runs 2 min 17 s:
[youtu.be/myyUh_eGZr8](https://youtu.be/myyUh_eGZr8).

<p align="center"><img src="docs/media/laman-d1440.jpg" width="720" alt="Ulas home page on a desktop: the headline &quot;30 report comments, drafted on your own laptop&quot;, the live Gemini Nano status, and a framed capture of the comment screen for the sample class"> <img src="docs/media/laman-iphone13.jpg" width="180" alt="The same home page on an iPhone 13"></p>

## Judge path in 3 steps

Fastest, in any browser: open <https://ulas-hybrid.web.app/judge>. It loads the sample class (30 invented pupils), plays the
recorded run and opens the comments with the card that shows where each step ran. Nothing is generated or sent.

1. Open <https://ulas-hybrid.web.app> in Chrome on a desktop. There is no login. Optional, before you start: open
   `chrome://flags`, set "Gemma 4 for Built-in AI" to Enabled and relaunch Chrome. The home page shows whether Gemini Nano is
   ready, needs a one-time download, or is not in this browser.
2. Click "Try the sample class" (30 invented pupils), then on the class context screen click "Check what leaves" to see the
   exact JSON that goes to the cloud, and "Write kit". This is the only model call for the class; Ulas also reads its Firebase Remote Config at that
   moment, with no class data. The kit screen names who
   wrote the kit; if it says Template, the cloud call was refused or busy, and the screen gives the reason and a "Play the
   recorded run" button.
3. Click "Generate comments for 30 students". With Gemini Nano, click "Set up the model" the first time; Chrome downloads the
   model once and each pupil then takes about half a minute on a CPU. Without Gemini Nano (another browser, a phone, or an older
   laptop), click "Play the recorded run": it replays real Firebase AI Logic output saved on a dated run, labelled "recorded"
   with the date and the Chrome version, and checks every draft again with today's rules. The card "Where this class was
   written" above the pupil list then shows, for the kit, the teacher notes and the comments, the Firebase AI Logic mode Ulas
   asked for and where each step actually ran. Open "What leaves the device" at any time to see every cloud request, and press
   "Test the guard" there to watch a planted pupil record being blocked.

## What it does

- **Paste the class.** Names, marks, attendance and teacher notes from Excel or Google Sheets, or a CSV file. They are stored in
  IndexedDB in this browser. There is no account and no upload. The row checker warns about full names and MyKad-style numbers.
- **Check what leaves.** Before the cloud call the teacher sees the exact JSON: subject, year, topic, tone, component names and
  how many pupils fall in each mark range. A pupil name, a MyKad-style number, a phone number or an email address anywhere in it
  blocks the request.
- **The cloud writes the class kit once.** Phrases per mastery band (TP1 to TP6) in Malay and English, banned words, and one
  sentence for each observation code. If the cloud is busy or too slow, Ulas tries a second model
  (`gemini-3.8-flash`). With still no cloud kit, Gemini Nano tries a shorter English kit for up to 90 s, and finally Ulas
  uses a built-in template kit. The screen says which one
  wrote the kit.
- **The device writes each comment.** The app computes the band, two strengths, one next step and the attendance category from
  the marks. Gemini Nano gets that one record with the name replaced by a placeholder and writes the English draft. It also reads
  the teacher's note and picks at most two observation codes.
- **Code checks every draft.** Band against marks, banned words, another pupil's name, numbers that are not in the record,
  gendered pronouns, Malay words in English text, praise for very low marks, length. A draft that fails is replaced by kit text
  and the teacher sees the reason.
- **The teacher edits and exports.** CSV with a UTF-8 BOM, copy as a table, or print. Regenerating never overwrites a comment the
  teacher edited. Phrases in the kit can be rewritten warmer, shorter or simpler (`PREFER_ON_DEVICE`). A notice marks a comment
  that is very close to another pupil's; the teacher can add their own sentence about a pupil and, per class, an optional
  closing line of encouragement or a short prayer (`config/penutup.json`). Both stay in the browser and go into the export.
- **Works offline after the first visit.** A service worker caches the app. Interface in Malay and English, light and dark.

## Where we use Firebase AI Logic

All model calls in the app go through the Firebase AI Logic Web SDK (`firebase/ai`, Gemini Developer API backend). App Check
with reCAPTCHA Enterprise protects the cloud model. Firebase Remote Config supplies the kit's cloud model names when the
teacher presses "Write kit", the Firebase AI Logic pattern for changing a model without a release.

| What | Mode | Code |
| --- | --- | --- |
| Class kit in the cloud | `InferenceMode.PREFER_IN_CLOUD` with `inCloudParams` (JSON schema) and `onDeviceParams` | [`src/kit/awan.ts` line 60](src/kit/awan.ts#L60) |
| App Check | reCAPTCHA Enterprise | [`src/kit/awan.ts` line 43](src/kit/awan.ts#L43) |
| The single path to the cloud | schema, scan, size limit, log, then send | [`src/keluar/hantarAwan.ts` line 84](src/keluar/hantarAwan.ts#L84) |
| `fetch` guard for model requests | refuses any `generateContent` body the gate did not approve | [`src/keluar/hantarAwan.ts` line 197](src/keluar/hantarAwan.ts#L197) |
| Pupil comment drafts | `InferenceMode.ONLY_ON_DEVICE` with `responseConstraint`, `initialPrompts` | [`src/ulasan/peranti.ts` line 39](src/ulasan/peranti.ts#L39) |
| Model download behind a button | `initializeDeviceModel()` | [`src/ulasan/peranti.ts` line 51](src/ulasan/peranti.ts#L51) |
| Reject answers not made on the device | `inferenceSource !== ON_DEVICE` | [`src/ulasan/peranti.ts` line 55](src/ulasan/peranti.ts#L55) |
| Kit fallback on the device | `InferenceMode.ONLY_ON_DEVICE`, English, time limit from config | [`src/kit/peranti.ts` line 40](src/kit/peranti.ts#L40) |
| Rewrite one kit phrase | `InferenceMode.PREFER_ON_DEVICE` | [`src/kit/ubahFrasa.ts` line 74](src/kit/ubahFrasa.ts#L74) |
| Kit model names from Firebase Remote Config, read only at "Write kit" | `fetchAndActivate` with a 3 s limit; `config/ai.json` defaults on failure; template `remoteconfig.template.json` | [`src/kit/remoteConfig.ts` line 133](src/kit/remoteConfig.ts#L133) |
| Where each step ran, on one card | the SDK's `inferenceSource`, stored on the kit and on each comment | [`src/ulasan/KadHibrid.tsx` line 26](src/ulasan/KadHibrid.tsx#L26) |

Module names are in Malay: `keluar` means outbound, `awan` cloud, `peranti` device, `ulasan` comments. The full glossary is in
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md#glossary-malay-module-names).

![Architecture: the teacher's computer holds the pupil records, Gemini Nano, the validator and the template; one arrow to Firebase carries class totals with 0 student fields](docs/seni-bina.svg)

## What we measured

Every number below comes from [`docs/MEASUREMENTS.md`](docs/MEASUREMENTS.md), which is generated from raw files in
`docs/bukti/`. Device runs used real Google Chrome in a container on a 4-core CPU host with no GPU, the English sample class
(30 invented pupils) and Firebase AI Logic `ONLY_ON_DEVICE`.

| Measure | Chrome default | Flag "Gemma 4 for Built-in AI" on |
| --- | --- | --- |
| Chrome | 158.0.8127.88 | 158.0.8127.88 |
| Base model in the Chrome profile (component manifest) | `v3Nano` | not identified |
| Drafts written on device / errors | 29 / 1 | 30 / 0 |
| Drafts that pass the current validator (the same stored drafts) | 21 of 30 | 23 of 30 |
| Seconds per draft, median / max | 28.4 / 66.6 | 24.8 / 31.3 |
| On-device time for the class, drafts and note classifier | 20.1 minutes | 15.3 minutes |
| Labelled teacher notes read: exact / false codes kept | 78 / 0 of 84 | 77 / 0 of 84 |
| Planted pupil values found in any request | 0 of 6 | 0 of 6 |

With the flag on, Chrome stored its model outside the folder the measurement reads, so I do not name that model. Template mode built all
30 comments in 0.1 s. The class summary that leaves the browser is 466 bytes for the sample class (the gate blocks anything
over 8,192), with 0 student names. With the prompt around it, the whole request was 7,436 bytes on 25 Nov, with 0 planted values.

The free Gemini tier is not always there. On 25 Nov I timed 10 kit calls from unmodified Google Chrome in each of two windows
([measurements](docs/MEASUREMENTS.md)). Between 17:04 and 17:35 UTC, which is morning in California, all 10 got HTTP 500,
"This model is currently experiencing high demand", from the first model and HTTP 429 (free quota used up) from the second, so none
returned a cloud kit. Between 05:46 and 06:16 UTC, 7 of 10 returned a kit, with a median wait of 25.1 s. On 27 Nov, with no
earlier calls from me to either model that day, 6 of 6 kit calls between 17:29 and 17:46 UTC returned a kit from the first model,
with a median wait of 23.1 s. When the cloud says no,
Ulas tries a second model, then Gemini Nano writes what it can on the laptop, and the kit screen says who wrote the kit. In the 13
timed attempts without a cloud kit, the screen showed the template kit. Part of the cause was mine: each attempt had a 25 s
limit, a first answer took 21.2 to 24.1 s on 27 Nov, and in the quiet window of 25 Nov my app cancelled 10 calls at that limit.
I raised it to 50 s. On 29 Nov the live app returned the cloud kit in 24.1 s.

One run on my own laptop with a GPU (Windows 11, Chrome 158, Nvidia GeForce RTX 3060 Laptop GPU with 6 GB, 32 GB of RAM;
30 Nov (UTC), v1.0.11, the model already downloaded): Gemini Nano wrote the 30 drafts in 3 minutes 28 seconds, a median of 6.4 s
per pupil (maximum 8.5 s), and 26 of them passed the validator. A script drove a temporary Chrome profile; another GPU job on
the laptop was paused for the run ([`docs/bukti/j9/gpu.json`](docs/bukti/j9/gpu.json)). The one-time model download on my home
connection took 31 minutes. This is one run, not repeated.

## What teachers said

On 30 Nov I sent the live app to educators I know (school teachers, religious-school teachers and one university lecturer) and
asked them to try the sample class. Ten replied on WhatsApp. I asked whether I could name them; they did not answer that, so they
are not named here. This was not a trial with a real class: they read comments written for invented pupils.

- Speed: one teacher said the 30 comments were done in moments; by hand they take two or three nights.
- Both languages: the Malay and English comments say the same thing, which suits schools that report in both.
- Ease: one found the button straight away and still treats each comment as a draft to check before it goes into the school system.
- Too grand: some English sentences are too formal for parents. They asked for simpler words.
- Too gentle: comments for low marks still sound fine; parents need to know the child must work harder.
- Too similar: three comments were almost the same, and some do not say what the pupil is actually good at.
- Browser: one teacher could not open Ulas in Safari; Chrome worked. Safari before 16.4 cannot run one regular expression Ulas
  used; v1.0.9 removes it.
- Requests: a place for the teacher's own remark, an optional closing line of advice or prayer for religious schools, and a
  more mature tone for secondary school.

Built from this in v1.0.11 (30 Nov, UTC): the near-identical comment notice, the teacher's own sentence, the optional closing line, and
prompt rules for plain words and a firmer line for the two lowest bands (live runs only; the GPU run above used them and 26 of 30 drafts passed the checks; their effect on tone is not measured). A
secondary-school tone is not done.

## Run it from a clone

Node.js 24 (`.nvmrc`) and pnpm 12.9.1.

```sh
pnpm install --frozen-lockfile
pnpm dev                        # template mode: no Firebase keys, no cloud call
bash scripts/gerbang-ujian.sh   # lint, type check, unit tests, i18n parity, static rules, production build
pnpm e2e --project=chromium     # Playwright, cloud mocked
```

With your own Firebase project (Spark plan, Gemini Developer API enabled in Firebase AI Logic, App Check with a reCAPTCHA
Enterprise key registered for your web app): put your `authDomain`, `projectId`, `appId` and `messagingSenderId` in
`config/firebase.web.json`, then build with the two public browser values in the environment:

```sh
ULAS_FIREBASE_API_KEY=... ULAS_APPCHECK_SITE_KEY=... pnpm build
npx firebase-tools deploy --only hosting --project <your-project-id>
```

A production build with an API key but no App Check site key stops with an error, because the cloud would refuse every call.
Gemini Nano needs desktop Chrome that supports the Prompt API; Chrome decides and downloads the model itself.

## Tests

- Unit and screen tests in `tests/` (Vitest): the outbound gate and its patterns, the `fetch` guard, the Firebase AI Logic SDK
  run without `LanguageModel` with a planted pupil record that must not reach `fetch`, retries and fallbacks, every validator
  rule, the template assembler, export, the recorded run, i18n parity, and a contrast contract for state colours.
- End-to-end tests in `e2e/` (Playwright, Chromium and WebKit iPhone 13): the canary test records every request body and asserts
  0 planted values, plus language choice, kit fallback, the guard, the recorded run, the home page and the phrase rewrite.
- Real Gemini Nano in Google Chrome in a container (`deploy/chrome/`, drivers in `e2e/nano/`); raw results in `docs/bukti/`.
- PRD acceptance evidence with Lighthouse and browser runs: [`docs/BUKTI-2.2.md`](docs/BUKTI-2.2.md).

## Built during the submission period

The first commit is `93f7ff058e31115612e1245bfd8d14a900dc0a57` (9 Nov 2026, 16:06 UTC). The submission period opened on 11 Nov
2026 at 1:30 PM PT (21:30 UTC). Before that moment the repository held 8 commits: the project scaffold with the two language
files and config, the invented sample classes with planted canary values, a Gemini Nano test in a Chrome container with its
report, the IndexedDB data layer with class list import, and the class list and class context screens (the tag
`pre-submission-period` marks the last of them). Everything else was built
after it: the outbound gate, the cloud kit with App Check and hosting, on-device comments, the validator, template mode, export,
offline support, retries and a second model, the on-device guard and `fetch` guard, the recorded run, the home page with live
model status, the measurement scripts, the phrase rewrite, the note classifier and the card that shows where each step ran.
For that reason the entry is marked as an existing project.

## Limitations

- Every comment is a draft. The teacher must read and edit it.
- The SDK alone does not keep pupil records on the device: in `@firebase/ai` 3.1.0, `ONLY_ON_DEVICE` calls the cloud when the
  browser has no `LanguageModel` ([firebase-js-sdk issue 10635](https://github.com/firebase/firebase-js-sdk/issues/10635)).
  Ulas relies on its own guard and `fetch` guard for that, and the tests above prove what they block. They do not cover
  browser extensions or a modified copy of the app.
- On a 4-core CPU with no GPU a class of 30 took 15.3 to 20.1 minutes on the device. On my own laptop with a GPU it took 3 minutes
  28 seconds, in one run that I have not repeated.
- Some of Nano's drafts fail a check. With today's validator, 21 of 30 stored drafts pass for Chrome's default model and 23 of
  30 with the flag on (25 and 27 before I tightened the rules on 26 Nov). A failed draft is replaced by kit phrases and flagged.
  I would rather drop a draft than print a claim the marks cannot support.
- Gemini writes the kit phrases, and no teacher has checked them. A filter replaces phrases that claim what marks cannot show,
  and the next steps for the two top bands always come from Ulas's built-in phrases. Some top-band praise still overstates.
- The on-device kit is slow on a CPU. In my two measured runs it finished 1 of 6 bands in each before its 90 s limit, and
  Ulas used the template kit.
- Chrome's own requirements for Gemini Nano: desktop Chrome on Windows, macOS, Linux or a Chromebook Plus, 22 GB of free disk,
  and either a GPU with more than 4 GB of memory or 16 GB of RAM. I do not know how many teachers' laptops meet them. On the
  rest, Ulas uses template mode: the same cloud kit, no model on the device, and still no pupil record sent.
- Malay comments are assembled from the kit's phrases, so they vary less than the English drafts.
- The Malay and English comments are written separately. They can differ in detail, so the teacher should read both.
- Note reading is not always right: on 84 labelled notes it found exactly the right codes for 78 and 77, in two runs. When it
  misses, the comment leaves the note out.
- The cloud kit depends on the free Gemini tier. In the morning window in California on 25 Nov it returned no kit in 10 of 10
  timed attempts (HTTP 500 and 429). The reCAPTCHA iframe logs a `requestStorageAccess` error in the console; it does not stop the app.
- The sample pupils are invented. Ten educators tried the sample class on 30 Nov ([What teachers said](#what-teachers-said));
  no one has used Ulas with a real class yet. One of them could not open it in Safari. Safari before 16.4 cannot run one
  regular expression Ulas used, and v1.0.9 removes it. I do not know which Safari version that teacher has.

## Deliberately out of scope

Ulas does one job: the report card comment. These are left out on purpose.

- Chat with a model.
- Deciding marks or official mastery levels. Ulas reads the marks the teacher already has and only writes comments.
- Letters to parents, lesson plans and discipline records.
- Sending any pupil record to the cloud, even masked or summarised per pupil.
- User accounts, sync or a server of our own. The data stays in one browser, and export is the way out.
- Native Android or iOS apps and a Chrome extension. Ulas is one web app.
- Integration with school information systems. The teacher pastes the export into the school's template.
- Analytics, Performance Monitoring, external fonts and CDNs.

## How AI was used

AI disclosure: I built Ulas with AI coding agents (Claude Code) working under rules I set. The agents wrote the code, tests
and documents from a written spec and a step-by-step plan, and each step had to pass the tests and a separate review before the
next one started. An AI planning session proposed the idea and wrote the spec. I decided to enter, told the agents to go ahead,
set up the Firebase project and answered the questions they could not decide. For the last changes (29 and 30 Nov) the agent also
used Firebase's agent skill `firebase-ai-logic-basics`, pinned in `.claude/skills/`.
The MyKad, phone and email patterns follow my own public MyPII patterns. The sample pupils and their marks are generated by a
script with a fixed seed. The demo video narration is an ElevenLabs clone of my voice, declared in the video. Inside the app,
every model call goes through Firebase AI Logic. Details: [AI_USAGE.md](AI_USAGE.md).

## Documentation

| Document | What it covers |
| --- | --- |
| [`docs/deck.pdf`](docs/deck.pdf) | Eight slides: the problem, the split, privacy you can test, what we measured, limits, what ten educators said |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | The split, privacy layers, fallbacks, storage, configuration, glossary |
| [`docs/MEASUREMENTS.md`](docs/MEASUREMENTS.md) | Generated measurements with links to raw files |
| [`docs/bukti/`](docs/bukti/README.md) | The raw evidence files, with an index in English |
| [`docs/BUKTI-2.2.md`](docs/BUKTI-2.2.md) | Acceptance evidence: browsers, Lighthouse, timings (in Malay, with an English summary) |
| [`docs/SPIKE-NANO.md`](docs/SPIKE-NANO.md) | First Gemini Nano test that shaped the design (in Malay, with an English summary) |
| [`docs/RUPA.md`](docs/RUPA.md) | Design notes (in Malay) |
| [`CONTRIBUTING.md`](CONTRIBUTING.md), [`SECURITY.md`](SECURITY.md), [`CREDITS.md`](CREDITS.md) | Contributing, reporting a vulnerability, credits |

## Bahasa Melayu

Ulas mendraf ulasan rapor untuk setiap murid dalam kelas, dalam bahasa Melayu dan Inggeris. Nama, markah dan nota setiap
murid kekal di komputer guru, tempat Gemini Nano menulis ulasan; awan menerima satu permintaan model bagi setiap kelas, berisi
jumlah kelas sahaja.

Di sekolah rendah Malaysia, guru kelas menulis ulasan untuk setiap murid dalam rapor, dua kali setahun, selalunya dalam bahasa
Melayu dan bahasa Inggeris. Seramai 461,198 kanak-kanak memulakan Tahun Satu pada 2025 ([Timbalan Menteri Pendidikan, melalui
The Star](https://www.thestar.com.my/news/nation/2025/02/18/more-pupils-starting-school-this-session)); dengan kohort sebesar itu, Tahun 1 hingga 3 sahaja bermakna kira-kira 2.7 juta ulasan bertulis setahun. Cara cepat menulis 30 ulasan hari ini ialah menampal nama, markah dan nota tingkah laku murid ke
dalam chatbot awam. Masalah kedua muncul semasa saya menguji model terbina dalam Chrome: ia tidak menerima bahasa Melayu.
Untuk `ms`, `LanguageModel.availability()` memulangkan `unavailable` ([larian dirakam](docs/bukti/p8/video-nano.json)), dan ujian
awal dengan input Melayu menghasilkan teks bercampur perkataan Indonesia ([laporan spike](docs/SPIKE-NANO.md)).

Ulas membahagikan kerja ikut jenis data. Rekod murid kekal dalam pelayar. Awan menerima ringkasan kelas tanpa nama, sekali,
dan menulis kit kelas: bank frasa bagi setiap tahap penguasaan dalam bahasa Melayu dan Inggeris, serta senarai perkataan yang
tidak boleh dipakai. Gemini Nano dalam Chrome kemudian menulis draf Inggeris setiap murid di peranti melalui Firebase AI Logic,
ulasan Melayu dipasang di peranti dari frasa kit, dan kod menyemak setiap draf sebelum guru melihatnya.

Dibina untuk #BuildHybridAI 2026 (Google Firebase di Devpost), November 2026. Video demo bernarasi sepanjang 2 minit 17 saat:
[youtu.be/myyUh_eGZr8](https://youtu.be/myyUh_eGZr8). Bahan hantar rasmi ialah bahagian Inggeris di atas.

### Laluan juri dalam 3 langkah

Paling cepat, dalam mana-mana pelayar: buka <https://ulas-hybrid.web.app/judge>. Ia memuat kelas contoh (30 murid rekaan),
memainkan larian rakaman dan membuka ulasan bersama kad yang menunjukkan di mana setiap langkah berjalan. Tiada apa-apa dijana
atau dihantar.

1. Buka <https://ulas-hybrid.web.app> dalam Chrome desktop. Tiada log masuk. Pilihan: buka `chrome://flags`, hidupkan
   "Gemma 4 for Built-in AI" dan mulakan semula Chrome. Laman utama menunjukkan sama ada Gemini Nano sedia, perlu dimuat turun
   sekali, atau tiada dalam pelayar ini.
2. Klik "Cuba kelas contoh" (30 murid rekaan), kemudian "Semak apa yang keluar" untuk melihat JSON tepat yang ke awan, dan
   "Tulis kit". Itulah satu-satunya panggilan model untuk kelas itu; pada saat yang sama Ulas membaca Firebase Remote
   Config, tanpa data kelas.
3. Klik "Jana ulasan untuk 30 murid". Dengan Gemini Nano, klik "Sediakan model" kali pertama. Tanpa Gemini Nano, klik "Main larian rakaman":
   ia memainkan semula output Firebase AI Logic sebenar dari larian bertarikh, berlabel "recorded", dan setiap draf disemak
   semula dengan peraturan hari ini. Kad "Di mana kelas ini ditulis" di atas senarai murid kemudian menunjukkan, bagi kit, nota
   guru dan ulasan, mod Firebase AI Logic yang Ulas minta dan di mana setiap langkah benar-benar berjalan. Buka "Apa yang keluar"
   untuk melihat setiap permintaan awan.

### Apa yang diukur

Semua angka dari [`docs/MEASUREMENTS.md`](docs/MEASUREMENTS.md). Hos CPU 4 teras tanpa GPU, Chrome 158.0.8127.88, kelas contoh
Inggeris 30 murid rekaan.

| Ukuran | Chrome lalai | Bendera "Gemma 4 for Built-in AI" hidup |
| --- | --- | --- |
| Draf lulus pengesah semasa (draf tersimpan yang sama) | 21 daripada 30 | 23 daripada 30 |
| Saat setiap draf, median / maks | 28.4 / 66.6 | 24.8 / 31.3 |
| Masa peranti untuk kelas, draf dan pengelas nota | 20.1 minit | 15.3 minit |
| Nota guru berlabel dibaca: tepat / kod palsu disimpan | 78 / 0 daripada 84 | 77 / 0 daripada 84 |
| Nilai kanari murid dalam mana-mana permintaan | 0 daripada 6 | 0 daripada 6 |

Ringkasan kelas yang keluar dari pelayar ialah 466 bait bagi kelas contoh (gerbang menyekat apa-apa melebihi 8,192), dengan 0 nama
murid. Bersama prompt di sekelilingnya, keseluruhan permintaan pada 25 Nov ialah 7,436 bait. Mod templat membina 30 ulasan dalam
0.1 s.

Satu larian pada laptop saya sendiri dengan GPU (Windows 11, Chrome 158, Nvidia GeForce RTX 3060 Laptop GPU 6 GB, RAM 32 GB;
30 Nov (UTC), v1.0.11, model sudah dimuat turun): Gemini Nano menulis 30 draf dalam 3 minit 28 saat, median 6.4 s setiap murid
(maksimum 8.5 s), dan 26 daripadanya lulus pengesah. Muat turun model kali pertama melalui sambungan rumah saya mengambil
31 minit. Ini satu larian sahaja, tidak diulang.

### Kata guru

Pada 30 Nov saya menghantar aplikasi hidup kepada pendidik yang saya kenal (guru sekolah, guru sekolah agama dan seorang pensyarah
universiti) dan meminta mereka mencuba kelas contoh. Sepuluh orang membalas di WhatsApp. Saya bertanya sama ada boleh menamakan
mereka; soalan itu tidak dijawab, jadi nama tidak disebut. Ini bukan percubaan dengan kelas sebenar: mereka membaca ulasan murid rekaan.

- Laju: seorang guru berkata 30 ulasan siap dalam sekejap; secara manual dua atau tiga malam.
- Dwibahasa: ulasan BM dan Inggeris membawa maksud yang sama, sesuai untuk sekolah yang melapor dalam dua bahasa.
- Mudah: terus jumpa butang, dan ulasan tetap draf yang guru semak sebelum masuk sistem sekolah.
- Terlalu tinggi: ada ayat Inggeris yang terlalu formal untuk ibu bapa. Mereka minta perkataan yang lebih mudah.
- Terlalu lembut: ulasan untuk markah rendah masih berbunyi baik; ibu bapa perlu tahu anak mesti berusaha lagi.
- Terlalu serupa: tiga ulasan hampir sama, dan ada yang tidak menyebut apa yang murid itu benar-benar pandai.
- Pelayar: seorang guru tidak dapat membuka Ulas dalam Safari; Chrome berjalan. Safari sebelum 16.4 tidak dapat menjalankan satu
  ungkapan nalar (regex) yang Ulas pakai; v1.0.9 membuangnya.
- Permintaan: ruang untuk komen guru sendiri, pilihan ayat nasihat atau doa di hujung untuk sekolah agama, dan nada yang lebih
  matang untuk sekolah menengah.

Dibina daripadanya dalam v1.0.11 (30 Nov, UTC): notis ulasan hampir serupa, ayat guru sendiri, ayat penutup pilihan, dan peraturan prompt
untuk perkataan mudah serta ayat lebih tegas bagi dua band terendah (larian hidup sahaja; larian GPU di atas memakainya dan 26 daripada 30 draf lulus semakan; kesannya pada nada belum diukur). Nada
sekolah menengah belum dibuat.

### Had

- Setiap ulasan ialah draf. Guru mesti membacanya.
- SDK sahaja tidak menyimpan rekod murid di peranti: dalam `@firebase/ai` 3.1.0, `ONLY_ON_DEVICE` memanggil awan bila pelayar
  tiada `LanguageModel` (isu firebase-js-sdk 10635). Ulas memakai pengawalnya sendiri, dan ujian membuktikan apa yang disekat.
- Sebahagian draf Nano gagal semakan. Dengan pengesah hari ini, 21 daripada 30 draf tersimpan lulus bagi model lalai Chrome dan
  23 daripada 30 dengan bendera hidup (25 dan 27 sebelum peraturan diketatkan pada 26 Nov). Draf yang gagal diganti frasa kit dan
  ditanda. Lebih baik draf dibuang daripada mencetak dakwaan yang markah tidak sokong.
- Frasa kit ditulis Gemini dan belum disemak guru. Penapis menggantikan frasa yang mendakwa perkara yang markah tidak tunjukkan,
  dan langkah seterusnya bagi dua band teratas sentiasa dari frasa terbina Ulas. Sebahagian pujian band atas masih melampau.
- Syarat Chrome sendiri untuk Gemini Nano: Chrome desktop pada Windows, macOS, Linux atau Chromebook Plus, 22 GB ruang kosong,
  dan sama ada GPU dengan memori lebih 4 GB atau RAM 16 GB. Saya tidak tahu berapa banyak laptop guru yang memenuhinya.
  Selebihnya memakai mod templat: kit awan yang sama, tiada model di peranti, dan tetap tiada rekod murid dihantar.
- Kit peranti perlahan pada CPU. Dalam dua larian yang diukur, ia menyiapkan 1 daripada 6 band dalam setiap larian sebelum had 90 s,
  lalu Ulas memakai kit templat.
- Ulasan Melayu dipasang dari frasa kit, jadi ia kurang pelbagai berbanding draf Inggeris.
- Ulasan Melayu dan Inggeris ditulis berasingan dan boleh berbeza butirannya; guru patut membaca kedua-duanya.
- Bacaan nota tidak selalu betul: daripada 84 nota berlabel, kodnya tepat bagi 78 dan 77 dalam dua larian.
- Kit awan bergantung pada peringkat percuma Gemini. Pada 25 Nov saya mengukur 10 panggilan kit dari Google Chrome tanpa ubah suai
  dalam setiap satu daripada dua tetingkap. Antara 17:04 dan 17:35 UTC (pagi di California), kesemua 10 mendapat HTTP 500 ("high
  demand") dari model pertama dan HTTP 429 (kuota percuma habis) dari model kedua, jadi tiada kit awan. Antara 05:46 dan 06:16 UTC,
  7 daripada 10 memulangkan kit, dengan masa menunggu median 25.1 s. Pada 27 Nov, tanpa panggilan saya yang lebih awal ke
  kedua-dua model pada hari itu, 6 daripada 6 panggilan kit antara 17:29 dan 17:46 UTC memulangkan kit dari model pertama, dengan
  masa menunggu median 23.1 s. Bila awan menolak, Ulas mencuba model kedua,
  kemudian Gemini Nano menulis apa yang boleh di komputer, dan skrin kit menyatakan siapa yang menulis kit. Tanpa kit awan, skrin
  kit menyatakan kit itu daripada templat. Sebahagian puncanya daripada saya: setiap cubaan dihadkan 25 s, jawapan pertama
  mengambil 21.2 hingga 24.1 s pada 27 Nov, dan dalam tetingkap tenang 25 Nov aplikasi saya membatalkan 10 panggilan pada had itu.
  Saya menaikkannya ke 50 s. Pada 29 Nov laman hidup memulangkan kit awan dalam 24.1 s.
- Murid contoh ialah rekaan. Sepuluh pendidik mencuba kelas contoh pada 30 Nov (Kata guru, di atas); belum ada yang memakai
  Ulas dengan kelas sebenar. Seorang daripada mereka tidak dapat membukanya dalam Safari; punca (satu regex yang Safari sebelum
  16.4 tidak faham) dibuang dalam v1.0.9. Versi Safari guru itu tidak saya ketahui.

### Cara AI dipakai

Saya membina Ulas dengan ejen pengekodan AI (Claude Code) yang bekerja di bawah peraturan yang saya tetapkan. Ejen menulis kod,
ujian dan dokumen dari spesifikasi bertulis dan pelan berlangkah; setiap langkah mesti lulus ujian dan semakan berasingan. Sesi
perancangan AI mencadangkan idea dan menulis spesifikasi. Saya memutuskan untuk menyertai, menyuruh ejen meneruskan, memasang
projek Firebase dan menjawab soalan yang ejen tidak dapat putuskan. Untuk perubahan terakhir (29 dan 30 Nov) ejen turut memakai skil
ejen Firebase `firebase-ai-logic-basics`, dipin dalam `.claude/skills/`. Narasi video ialah klon suara saya
(ElevenLabs), diisytihar dalam video. Dalam aplikasi, setiap panggilan model melalui Firebase AI Logic. Butiran: [AI_USAGE.md](AI_USAGE.md).

### Jalankan dari klon

```sh
pnpm install --frozen-lockfile
pnpm dev                        # mod templat: tiada kunci Firebase, tiada panggilan awan
bash scripts/gerbang-ujian.sh   # lint, jenis, ujian unit, pariti i18n, binaan
```

Butiran projek Firebase sendiri, ujian dan tempoh pembinaan: bahagian Inggeris di atas.

## License

MIT. See [`LICENSE`](LICENSE).

## Work with Sasa Teguh

I built this project. I run [Sasa Teguh](https://sasateguh.com), a studio in Malaysia that builds websites found on Google and in AI answers, and sets up systems like this one for businesses.

[Book a call](https://sasateguh.com/book) · hello@sasateguh.com · [More from Sasa Teguh](https://github.com/sasateguh)
