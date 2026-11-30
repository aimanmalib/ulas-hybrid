# Contributing

Thanks for helping. Ulas handles pupil records, so any change to what can reach the network gets extra scrutiny.

## Set up

Node.js 24 (see `.nvmrc`) and pnpm 12.9.1 (pinned in `package.json`).

```sh
pnpm install --frozen-lockfile
bash scripts/gerbang-ujian.sh      # lint, type check, unit tests, i18n parity, static rules, production build
pnpm e2e --project=chromium        # Playwright end-to-end suite; the cloud is mocked with page.route
pnpm dev                           # local app in template mode (no Firebase keys needed)
```

A build without Firebase keys runs in template mode: the class kit comes from `config/kit-lalai.json` and no cloud call is made.
To use your own Firebase project, see "Run it from a clone" in the [README](README.md).

## Rules the code follows

- `src/keluar/hantarAwan.ts` is the only path to the cloud. Nothing else may call `fetch` towards a model endpoint.
  `getGenerativeModel` appears only in `src/kit/` and `src/ulasan/`.
- Pupil records never go to the cloud, not even masked. A change in this area needs a test that fails without it.
- User-facing text lives only in `src/i18n/ms.json` and `src/i18n/en.json`, with the same keys (a test checks parity).
- Values that may change (model names, limits, thresholds, lengths, banned words) live in `config/*.json`. Code reads them.
- Sample data is synthetic and generated with a fixed seed (`scripts/jana-contoh.ts`). Never add real pupil data anywhere,
  including issues, screenshots and test fixtures.
- No analytics, Performance Monitoring, external fonts or CDNs. Remote Config only in `src/kit/remoteConfig.ts`, only at "Write kit".
- No animated `filter: blur` or `backdrop-filter` (Safari on iPhone crashes).

Module names are in Malay. The glossary in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) maps them to English.

## Before you open a pull request

- Run `bash scripts/gerbang-ujian.sh`. CI runs the same script and the Chromium end-to-end suite.
- One topic per pull request; describe how you tested it.

## Reporting security issues

Please don't open a public issue. See [SECURITY.md](SECURITY.md).

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE) and that you follow the
[Code of Conduct](CODE_OF_CONDUCT.md).
