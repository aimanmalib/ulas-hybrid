#!/usr/bin/env bash
# Gerbang tempatan + Depot CI: lint, tsc, vitest (termasuk pariti i18n), build, larangan statik.
set -euo pipefail
cd "$(dirname "$0")/.."

langkah() { printf '\n== %s\n' "$1"; }

langkah lint;            pnpm -s lint
langkah tsc;             pnpm -s typecheck
langkah 'vitest (pariti i18n, config, laluan, larangan)'
pnpm -s exec vitest run --reporter=dot
langkah larangan;        node scripts/semak-larangan.mjs
langkah build;           pnpm -s build >/dev/null
langkah 'larangan dist'
# Bundle tidak memuatkan apa-apa dari luar (D9): tiada URL http(s) dalam index.html terbina.
if grep -Eq '(src|href)="https?://' dist/index.html; then
  echo 'dist/index.html memuatkan sumber luar' >&2
  exit 1
fi
# D140: tiada regex lookbehind dalam mana-mana chunk (Safari sebelum 16.4 gagal memuat skrip), termasuk pustaka pihak ketiga.
if grep -lE '\(\?<[=!]' dist/assets/*.js >/dev/null 2>&1; then
  echo 'dist/assets: regex lookbehind (Safari < 16.4)' >&2
  grep -lE '\(\?<[=!]' dist/assets/*.js >&2
  exit 1
fi
printf '\ngerbang-ujian: LULUS\n'
