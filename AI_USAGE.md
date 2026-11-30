# How AI was used to build Ulas

This file covers two separate things: the AI tools used to build the project, and the AI models the app itself calls.
The short version is also in the README under "How AI was used".

## Tools used to build the project

- **Claude Code**, an AI coding agent running Anthropic Claude models. It worked under rules I set. It wrote the code, the
  tests, the documents, the measurement scripts and the script for the demo video.
- **ElevenLabs** voice cloning for the demo video narration. The voice is a clone of my own voice, and the video says so.
- **Firebase agent skills.** On 29 Nov 2026 I added Firebase's own skill `firebase-ai-logic-basics`
  ([`.claude/skills/firebase-ai-logic-basics/`](.claude/skills/firebase-ai-logic-basics/), pinned at firebase/agent-skills
  `99954a3`, Apache-2.0) to the repository for Claude Code. It was used for the last changes: the check of model names,
  App Check and debug tokens against Firebase's guidance, and the Remote Config decision (left out on 29 Nov to keep one
  request per class, added on 30 Nov for the kit model names, read only at "Write kit", D137). Earlier work did not use it.
- No other generative tool produced code, text, images or audio in this repository. The screenshots and the preview image
  are captures of the real app.

## What I did

- Decided to enter #BuildHybridAI 2026 and told my agents to go ahead.
- Confirmed I was eligible, and answered the questions the agents could not decide.
- Set up the Firebase project from a click list the agents wrote.
- Read the submission text before submitting it, and am responsible for everything here. The agents drafted the submission
  text.

## What the agents did

- An AI planning session proposed the idea and wrote the product spec: what runs on the device, what goes to the cloud, what
  is out of scope.
- Wrote the app (Vite, React and TypeScript), the outbound gate, the validator, template mode, export and offline support.
- Wrote the unit, screen and end-to-end tests, the scripts that generate the invented sample classes with a fixed seed, and
  the drivers that run Gemini Nano in real Google Chrome in a container.
- Ran the measurements and wrote the documents, including [`docs/MEASUREMENTS.md`](docs/MEASUREMENTS.md), which is generated
  from the raw files in `docs/bukti/`.
- Recorded each technical decision with its reason and a way back in an internal log that is not part of this public copy.

## How the work was checked

- Each step of the plan had to pass the same mechanical gate before the step was accepted: lint, type check, Vitest unit and
  screen tests, an i18n parity test, a static check for banned code patterns, the build, and a check that the built page
  loads nothing from outside.
- End-to-end tests in Playwright run in Chromium and in WebKit on an iPhone 13 profile. The canary test records every
  request body and fails if any planted pupil value appears in one.
- A separate AI review session read the diff and the running app for each step, and steps were sent back when it found
  problems.
- Numbers in the README and the submission text come from `docs/MEASUREMENTS.md` and the raw files it links to, not from
  memory.

## AI inside the app

Every model call in Ulas goes through Firebase AI Logic (`@firebase/ai`). No other model API is called.

- **Cloud, `PREFER_IN_CLOUD`:** Gemini through Firebase AI Logic writes the class kit from an anonymous class summary.
  The request passes through one outbound gate (`src/keluar/hantarAwan.ts`). It scans the request for every pupil name in
  the class, MyKad-style numbers, phone numbers and email addresses, and blocks it on a match.
- **On device, `ONLY_ON_DEVICE`:** Gemini Nano in Chrome writes each pupil's English draft. Code checks every draft before
  the teacher sees it. In `@firebase/ai` 3.1.0, `ONLY_ON_DEVICE` falls back to the cloud when the browser has no
  `LanguageModel`, so Ulas adds its own on-device guard and `fetch` guard, and the tests show what they block.

## Limits

- No human security audit has been done.
- The MyKad, phone and email patterns in the outbound gate follow my own public MyPII patterns.
- All pupils in the repository and the demo are invented. I have not tested Ulas with teachers yet.
