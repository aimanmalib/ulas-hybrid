# Architecture

Ulas is a static web app (Vite, React, TypeScript) served from Firebase Hosting. There is no server of our own. All pupil data
lives in the browser's IndexedDB. The only network calls to a model go through Firebase AI Logic, and the only code path that
makes them is `src/keluar/hantarAwan.ts`.

![Two columns: the teacher's computer on the left, Firebase in the cloud on the right, with one arrow carrying class totals and 0 student fields](seni-bina.svg)

## The split

| Work | Where it runs | Firebase AI Logic mode | What the model sees |
| --- | --- | --- | --- |
| Class kit: phrase bank per mastery band (TP1 to TP6) in Malay and English, banned words, one sentence per observation code | Cloud first | `PREFER_IN_CLOUD` (`src/kit/awan.ts`) | Subject, year, topic, tone, component names, how many pupils fall in each mark range. No names, marks, attendance or notes |
| Class kit when the cloud fails | This computer | `ONLY_ON_DEVICE` (`src/kit/peranti.ts`), English only, stops after a time limit from `config/ai.json` | The same class summary |
| One English draft per pupil | This computer | `ONLY_ON_DEVICE` with a `responseConstraint` schema (`src/ulasan/peranti.ts`) | One pupil record with the name replaced by a placeholder, plus the choices the app computed |
| Teacher note to observation codes | This computer | `ONLY_ON_DEVICE` (`src/ulasan/pemerhatian.ts`) | One teacher note |
| "Rewrite this phrase" on a kit phrase | Device first, then cloud | `PREFER_ON_DEVICE` (`src/kit/ubahFrasa.ts`) | One kit phrase, which never contains pupil data |

The app, not the model, decides the band, two strengths, one next step and the attendance category for each pupil
(`src/templat/pilihan.ts`). The model writes. The Malay comment is assembled on the device from the kit's Malay phrases
(`src/templat/pasang.ts`), because Gemini Nano in Chrome reports `unavailable` for Malay (see `docs/SPIKE-NANO.md`).

## Privacy layers

1. **Outbound gate** (`src/keluar/hantarAwan.ts`, `permintaan.ts`, `semak.ts`). A cloud request is a strict zod schema with no
   pupil fields. The serialised JSON is scanned for every pupil name in the class (whole words, including bin, binti, a/l, a/p
   and Chinese name forms), MyKad-style numbers, Malaysian phone numbers and email addresses. A match blocks the request. The
   teacher sees the exact JSON before the call ("Check what leaves"), and every attempt is logged in IndexedDB ("What leaves the
   device", `src/keluar/log.ts`).
2. **`fetch` guard** (`pasangPengawalFetch` in `src/keluar/hantarAwan.ts`, installed in `src/main.tsx` before Firebase loads).
   Any `generateContent` request whose body is not exactly a request the gate approved is refused and logged. The "Test the
   guard" button on the outbound screen sends a planted record and shows it being blocked.
3. **On-device guard** (`adaModelPeranti` in `src/ulasan/peranti.ts`). In `@firebase/ai` 3.1.0, `ONLY_ON_DEVICE` sends the request
   to the cloud when the browser has no `LanguageModel` (firebase-js-sdk issue 10635). Ulas does not build the device writer
   without `LanguageModel`, checks again before every call, and rejects any answer whose `inferenceSource` is not `ON_DEVICE`.
   `tests/juri-peranti-tanpa-languagemodel.test.ts` runs the real SDK without `LanguageModel` and proves that a planted record
   never reaches `fetch`.
4. **No other traffic.** No analytics, no Performance Monitoring, no external fonts or CDNs. The only other requests are Firebase
   Installations and Remote Config, made when the teacher presses "Write kit" (D137); they carry no class data and are written to the
   outbound log before they leave. `scripts/semak-larangan.mjs` fails the gate (`scripts/gerbang-ujian.sh`) on a Firebase analytics or
   performance import, on a Remote Config import outside `src/kit/remoteConfig.ts`, and on any external `src`, `href` or CSS `url()`. The service worker caches app assets only.

App Check (reCAPTCHA Enterprise) protects the cloud model. The Firebase web API key and the reCAPTCHA site key are public values
injected at build time from environment variables (see the README).

## Fallbacks

| Situation | What happens |
| --- | --- |
| Cloud error 5xx, 429 or network | No retry on the same model (`cuba_semula: 0` in `config/ai.json`); the next model in the list is tried (`src/kit/cubaSemula.ts`, which backs off with jitter only when retries are set) |
| All cloud attempts fail | Device kit (English) if Gemini Nano is ready, otherwise the template kit from `config/kit-lalai.json`; the screen says which |
| No Gemini Nano (phone, other browser, older laptop) | Template mode: the kit phrases without a model, or the recorded run for the sample class |
| A device draft fails the validator | The kit text replaces it and the teacher sees the reason (`src/pengesah/index.ts`) |

The recorded run (`src/rakaman/`, data in `data/rakaman/`) replays real Firebase AI Logic output saved on a dated host run. Every
replayed draft goes through the current validator, and the badge says "recorded" with the date and Chrome version.

## Storage

One IndexedDB database `ulas` with five tables (`src/kelas/db.ts`): `kelas` (class), `murid` (pupils), `kit`, `ulasan` (comments)
and `log_keluar` (outbound log). Nothing is synced. Export is CSV with a UTF-8 BOM, copy as a table, or print (`src/eksport/`).

## Configuration

Values that may change live in `config/*.json` and are parsed with zod at start-up (`src/config.ts`, `src/kit/config.ts`,
`src/ulasan/config.ts`, `src/pengesah/config.ts`). Examples: `ai.json` (cloud models, retries, time limits), `pengesah.json`
(validator thresholds and word lists), `keluar.json` (request size limit, guard), `kit-lalai.json` (template kit in both
languages), `ulasan.json` (lengths, Chrome flag text). User-facing text is only in `src/i18n/ms.json` and `src/i18n/en.json`.

## Glossary: Malay module names

| Name | English | What it holds |
| --- | --- | --- |
| `app/` | app | Shell, routes (`laluan` = routes), theme (`tema`), design tokens, home page (`skrin/Laman` = landing) |
| `kelas/` | class | Class list import, row checks (`sahkan` = validate), IndexedDB (`db`, `repo`), class context screen (`konteks`) |
| `murid` | pupil | One row of the class list |
| `keluar/` | outbound | The cloud gate, the `fetch` guard and the outbound log |
| `kit/` | class kit | Cloud kit, device kit fallback (`peranti`), retries (`cubaSemula`), phrase bank (`BankFrasa`), rewrite a phrase (`ubahFrasa`) |
| `ulasan/` | comments | On-device writer (`peranti`), queue (`baris` = queue), build one comment (`jana` = generate), note classifier (`pemerhatian` = observation) |
| `templat/` | template | Choices computed from marks (`pilihan` = choices) and the comment assembler (`pasang` = assemble) |
| `pengesah/` | validator | Every rule a draft must pass |
| `model/` | model | On-device model status |
| `rakaman/` | recording | Recorded run: schema, replay (`main` = play), recorder (`perakam`), measurer (`pengukur`), labels |
| `eksport/` | export | CSV, table copy, print |
| `pwa/` | PWA | Service worker registration and cache strategy (`strategi`) |
| `prompt/` | prompt | Prompt text for the cloud kit, the device kit and the phrase rewrite |
| `i18n/` | i18n | Malay (`ms.json`) and English (`en.json`) text |

Common words in identifiers: `awan` cloud, `peranti` device, `bina` build, `tulis` write, `semak` check, `hantar` send,
`sandaran` fallback, `bendera` flag, `band` mastery band, `markah` marks, `kehadiran` attendance, `nota` teacher note,
`larangan` banned words, `had` limit or limits page, `bukti` evidence, `ukur` measure.

## Tests

- Unit and screen tests (Vitest, jsdom and node) in `tests/`: outbound gate, `fetch` guard, the SDK test without `LanguageModel`,
  kit retries and fallbacks, validator rules, template assembler, export, i18n parity, recorded run, a contract test for state
  colours in `src/app/token.css`.
- End-to-end tests (Playwright) in `e2e/`: language choice, the canary test that records every request body and asserts 0
  planted values, kit fallback, the guard, the recorded run, the home page, the phrase rewrite and the note classifier. The cloud
  is mocked with `page.route`.
- Real Gemini Nano runs in Google Chrome in a container (`deploy/chrome/`, drivers in `e2e/nano/`). Their raw output is in
  `docs/bukti/`, summarised by `scripts/tulis-ukuran.ts` into [`MEASUREMENTS.md`](MEASUREMENTS.md).
