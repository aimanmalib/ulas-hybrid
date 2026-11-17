#!/usr/bin/env bash
# Bukti P5h (PRD §2.2): Lighthouse pada halaman utama URL hidup, Chromium Playwright, profil mudah alih lalai dan pratetap desktop,
# 3 larian setiap profil (median dilapor). LIGHTHOUSE_FAIL / LIGHTHOUSE_MESIN = nama fail ringkasan dan label mesin (cth pelari Depot). Laporan penuh kekal dalam folder sementara; ringkasan skor + metrik ke docs/bukti/p5h/lighthouse.json.
# Guna (di hos): bash scripts/lighthouse.sh [url]
set -euo pipefail
cd "$(dirname "$0")/.."
URL="${1:-$(tr -d '[:space:]' < deploy/url-hantar.txt)}"
KELUAR=docs/bukti/p5h
FAIL="${LIGHTHOUSE_FAIL:-lighthouse.json}"
# Label mesin dalam ringkasan (hos dikongsi lawan pelari CI); nproc dicatat supaya pembaca boleh menilai CPU.
MESIN="${LIGHTHOUSE_MESIN:-hos}, $(nproc) CPU"
LARIAN="${LIGHTHOUSE_LARIAN:-3}"
CHROME_PATH="${CHROME_PATH:-$(node -e "console.log(require('@playwright/test').chromium.executablePath())")}"
export CHROME_PATH
SEMENTARA="$(mktemp -d)"
trap 'rm -rf "$SEMENTARA"' EXIT
mkdir -p "$KELUAR"
for profil in mudah_alih desktop; do
  tambahan=()
  [ "$profil" = desktop ] && tambahan=(--preset=desktop)
  for i in $(seq 1 "$LARIAN"); do
    npx -y lighthouse@12 "$URL" --quiet --output=json --output-path="$SEMENTARA/$profil-$i.json" \
      --only-categories=performance,accessibility,best-practices --chrome-flags="--headless=new --no-sandbox" "${tambahan[@]}"
  done
done
node scripts/ringkas-lighthouse.mjs "$SEMENTARA" "$URL" "$MESIN" > "$KELUAR/$FAIL"
cat "$KELUAR/$FAIL"
