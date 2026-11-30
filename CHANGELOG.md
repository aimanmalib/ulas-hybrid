# Changelog

Notable changes to Ulas. Each version is a git tag, deployed to <https://ulas-hybrid.web.app> from the tagged commit. Dates are UTC.
The numbers are in [`docs/MEASUREMENTS.md`](docs/MEASUREMENTS.md).

## v1.0.13 (30 Nov 2026)

- Each comment names the components in its own language. In an English class the Malay comment read "Writing ialah kekuatan yang
  menonjol" and now reads "Menulis ialah kekuatan yang menonjol"; in a Malay class the English comment read "For the Menulis
  component" and now reads "For the Writing component". The names are in `config/kit.json` (`nama_komponen`); a name not listed
  stays as the class wrote it. Table headers, flags, the hybrid card and every count are unchanged: the full outputs of both sample
  classes, recorded run and template mode, were compared word by word before and after, and differ only in these names.

## v1.0.12 (30 Nov 2026)

- The home page measurement line adds the GPU time: the class of 30 took 3 minutes 28 seconds on a laptop GPU (RTX 3060),
  next to 15.3 to 20.1 minutes on a 4-core CPU with no GPU. It now says "1 model request" instead of "1 cloud request": writing
  the kit also makes the Firebase Installations and Remote Config requests (no class data; listed on the "What leaves the device"
  screen) and an App Check token request.
- The model download estimate says "about 5 minutes on a fast connection and longer on a slow one": the first setup on a home
  connection took 31 minutes in the GPU run.
- `docs/MEASUREMENTS.md` prints every GPU number the README quotes (class time, drafts kept, first download), from
  `docs/bukti/j9/gpu.json`. `docs/SPIKE-NANO.md` and `docs/BUKTI-2.2.md` start with an English summary, and `docs/bukti/` has an
  index in English.
- The slide deck (`docs/deck.pdf`) shows the GPU time and the educators' trial of 30 Nov.
- v1.0.10 and v1.0.11 were made on 30 Nov (UTC). Their headings here said 1 Dec, the date in Malaysia at the time; the README
  now gives the UTC date for v1.0.11 and for the GPU run as well.
- A test pins each README link to a line of code (`#L…`) to the code that line must hold, so a code edit that shifts a line
  fails the gate instead of leaving a link that points at the wrong code.

## v1.0.11 (30 Nov 2026)

- The Comments screen marks a comment that is very close to another pupil's comment (shared word pairs, threshold in
  `config/ulasan.json`), so the teacher can vary it. It is a notice only: no draft is kept or replaced because of it.
- An optional closing line for the class, set on the class context screen: encouragement or a short prayer, in Malay and English,
  from `config/penutup.json`. Off by default.
- A field for the teacher's own sentence about each pupil, in each language. It stays in the browser, goes into every export, and
  regenerating never overwrites it.
- The prompts ask for plain words a parent understands and, for the two lowest bands, a clear and kind line that the pupil must
  work harder on the weakest component. Recorded runs are unchanged.

## v1.0.10 (30 Nov 2026)

- Opening the judge link directly no longer draws a focus ring around the whole page; the main area still takes focus for screen
  readers after each screen change.
- The home page links the demo video and the measurements file now that both are public.

## v1.0.9 (30 Nov 2026)

- Ulas loads in Safari before 16.4 (older iPhones and Macs). A teacher could not open it in Safari on 30 Nov; the cause was a
  regular expression feature (lookbehind) that those versions cannot read. The code no longer uses it, and the gate now rejects
  it in the source and in every chunk of the built app.

## v1.0.8 (30 Nov 2026)

- The class kit reads its cloud model names from Firebase Remote Config when the teacher presses "Write kit", the Firebase AI Logic
  pattern for changing model names without a release (`remoteconfig.template.json`, `src/kit/remoteConfig.ts`). Remote Config can also
  add blocked kit phrases, never remove them. A failure, an invalid value or more than 3 seconds means the models in `config/ai.json`,
  and the kit screen says which one set the model.
- The two Firebase requests this adds (Installations and Remote Config) carry no class data and are listed with their bodies, tokens
  hidden, on the "What leaves the device" screen. Nothing leaves the browser before "Write kit", and the judge path still sends nothing.

## v1.0.7 (29 Nov 2026)

- Opening the recorded run from the home page while the cloud is still writing the kit, or while a comment run waits for the
  model, stops that work first. Before, a late cloud answer could replace the recorded run on the Comments screen.
- A comment run stops without saving when the class kit is replaced while a pupil is being written.
- The home page, the README and the submission text say when Ulas asks the second cloud model: when the cloud is busy or too slow.
  The alt text of the home page capture now fits both the desktop and the phone crop.

## v1.0.6 (29 Nov 2026)

- Each cloud kit attempt may take up to 50 seconds, up from 25. A model that runs out of time is not asked again; the next model
  is. On 29 Nov the live app returned the cloud kit in 24.1 seconds.
- "Watch a recorded run" sits beside the sample class in every Gemini Nano state, and the Comments screen offers the recorded
  run while the model can still be downloaded.
- The recorded run opens with the first pupil and comment in view on a 1440 by 900 screen. It takes the phrases for mastery
  levels 3 and 4 from the built-in kit, because the recorded kit was written before the prompt rule for those levels.
- The built-in opening for mastery level 6 no longer compares a pupil with classmates.
- Phones get their own capture of a comment on the home page, so its text is readable (15.9 px, was 4.5 px).
- The CI of the public repository passes from a clean clone in a Node 24 container.

## v1.0.5 (29 Nov 2026)

- One link for judges, <https://ulas-hybrid.web.app/judge>: it loads the sample class, plays the recorded run and opens the
  comments with the card that shows where each step ran. No request leaves the browser.

## v1.0.4 (29 Nov 2026)

- Fourteen more blocked kit phrases for praise a primary mark cannot show ("unmatched work standards", "extraordinarily great
  public speaking mastery", "unggul dan mengagumkan"). Three recorded Gemini Nano drafts had copied "top-level creativity and
  mature language style"; the validator now rejects them, so the recorded run keeps 16 of 30 English drafts.
- The note on a recorded kit names the two kit prompt rules added after it was recorded.
- Problem size with a cited source in the README and the deck; Firebase's agent skill `firebase-ai-logic-basics` in the
  repository; this changelog.

## v1.0.3 (29 Nov 2026)

- A card on the Comments and Export screens, "Where this class was written", shows for the class kit, the teacher notes and the
  comments the Firebase AI Logic mode Ulas asks for and where each step actually ran, from the SDK's `inferenceSource`.
- Ten more blocked kit phrases in English and Malay, taken from mastery level 4 phrases of the recorded kit ("very mature",
  "perfection", "speech contests"). The recorded run keeps the same 19 of 30 Gemini Nano drafts.
- An eight-slide deck, [`docs/deck.pdf`](docs/deck.pdf). Gallery images, README captures and video scenes taken again.

## v1.0.2 (29 Nov 2026)

- Next steps for the top two mastery levels (TP5, TP6) always come from the built-in kit, so a strong pupil is not given an
  activity beyond their age. Sixteen more blocked kit phrases.
- The recorded run plays the drafts of 26 Nov: 19 of 30 English drafts kept, up from 13.
- Over a recorded run, the Comments screen opens on the first kept Gemini Nano draft.
- Pass rates in the text come from the current validator: 21 and 23 of 30.
- Pupil names no longer break in the middle of a word; text links on phones have 44 px touch targets.

## v1.0.1 (27 Nov 2026)

- Validator: kept drafts always carry the kit attendance sentence, "The student" becomes the pupil's name, more patterns.
- Third pass of blocked kit phrases in Malay and English, and two kit prompt rules (school year, wording for levels 3 and 4).
- Two new observation codes for teacher notes, measured again on 84 labelled notes.
- Home page, gallery and GIF built from kept Gemini Nano drafts. Final submission text.

## v1.0.0 (25 Nov 2026)

- Cloud kit: retries within a wait budget, a second model, and a clear message when the free tier is busy.
- Kit phrases may only say what marks can show; the Gemini Nano prompt asks for performance only.
- A sentence from a teacher note must be supported by the words of the note.
- Both sample classes recorded again in full for the recorded run.
- Home page with the live Gemini Nano status and real product captures. `AI_USAGE.md` and link previews.

## v0.9.0 (18 Nov 2026), feature freeze

- The outbound gate, the only path to the cloud: strict schema, scan for pupil names, MyKad-style numbers, phone numbers and
  email addresses, size limit, log.
- Class kit in the cloud with Firebase AI Logic `PREFER_IN_CLOUD`, protected by App Check (reCAPTCHA Enterprise).
- Pupil comments and teacher-note reading on the device with `ONLY_ON_DEVICE` and Gemini Nano, a guard for
  firebase-js-sdk issue 10635, and a `fetch` guard for model requests.
- Validator, template mode, export (CSV, copy, print), offline support, Malay and English interface, light and dark.
- Recorded run for browsers without Gemini Nano; phrase rewrite with `PREFER_ON_DEVICE`.
