#!/usr/bin/env bash
# J9 (D60): repeatable measurements behind docs/MEASUREMENTS.md. Raw files in docs/bukti/j9/, the document is generated from them.
#   bash scripts/ukur-semua.sh awan      live URL, fresh browser context, one real cloud kit (run it under your own browser queue if you have one)
#   bash scripts/ukur-semua.sh peranti   Chrome container (deploy/chrome, image ulas-chrome:spike): each flag set in config/ukuran.json,
#                                        30 students of the English sample class each (about 15 to 30 minutes per flag set on 4 CPU cores)
#   bash scripts/ukur-semua.sh tulis     regenerate docs/MEASUREMENTS.md from docs/bukti/ (also after J2h writes docs/bukti/j2/awan-20.json)
# Flag sets come from config/ukuran.json. GPU numbers are not measured here (owner laptop, S10).
set -euo pipefail
cd "$(dirname "$0")/.."
langkah="${1:-tulis}"
bukti=docs/bukti/j9

case "$langkah" in
  awan)
    node scripts/bukti-kit-hidup.ts "$(cat deploy/url-hantar.txt)" "$bukti/awan"
    ;;
  peranti)
    df -h / | tail -1
    node -e 'for (const b of require("./config/ukuran.json").bendera) console.log(`${b.label} ${b.chrome.join(",")}`)' |
    while read -r label bendera; do
      keluar="$PWD/state/ukur/j9/$label"
      rm -rf "$keluar"; mkdir -p "$keluar"
      KELUAR_HOS="$keluar" SKRIP_NANO=e2e/nano/ukurSemua.ts bash deploy/chrome/rakam.sh "BENDERA=$bendera" </dev/null
      mkdir -p "$bukti/peranti-$label"
      # chrome.log stays in state/ (browser internals, not evidence).
      find "$keluar" -maxdepth 1 -type f ! -name chrome.log -exec cp {} "$bukti/peranti-$label/" \;
    done
    ;;
  tulis)
    node scripts/tulis-ukuran.ts > docs/MEASUREMENTS.md
    echo "docs/MEASUREMENTS.md: $(wc -l < docs/MEASUREMENTS.md) baris"
    ;;
  *) echo "guna: $0 awan|peranti|tulis" >&2; exit 2 ;;
esac
