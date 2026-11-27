#!/usr/bin/env bash
# J9 (D60): repeatable measurements behind docs/MEASUREMENTS.md. Raw files in docs/bukti/j9/, the document is generated from them.
#   bash scripts/ukur-semua.sh awan      live URL, fresh browser context, one real cloud kit (run it under your own browser queue if you have one)
#   bash scripts/ukur-semua.sh peranti   Chrome container (deploy/chrome, image ulas-chrome:spike): each flag set in config/ukuran.json,
#                                        30 students of the English sample class each (about 15 to 30 minutes per flag set on 4 CPU cores)
#   bash scripts/ukur-semua.sh awan20   J2h (D65): 20 timed cloud kits, 3 minutes apart, only 17:00 to 19:00 UTC; each attempt queues
#                                        for the shared browser slot itself -> docs/bukti/j2/awan-20.json (raw lines in state/ukur/j2/)
#   bash scripts/ukur-semua.sh nota      J38 (D104): Chrome container, each flag set: every labelled note (e2e/nano/ukurPemerhatian.ts) ->
#                                        docs/bukti/j38/<label>/ and docs/bukti/j38/ringkasan.json (kod_palsu must be 0; J19h record stays in j19/;
#                                        slow model download: TUNGGU_MINIT=<minutes>, one flag set: UKURAN_CONFIG=<file with that set>)
#   bash scripts/ukur-semua.sh awan-chrome  J31h (D88): unmodified Google Chrome (deploy/chrome container), one profile for the window,
#                                        config/ukuran.json awan_chrome (attempts, spacing, windows) -> appended to docs/bukti/j31/cuba.jsonl,
#                                        then docs/bukti/j31/hasil.json (raw run folder + screenshots stay in state/ukur/j31/)
#   bash scripts/ukur-semua.sh rakam-kit J20b (D90): record one cloud kit per sample class (same Chrome) -> state/rakaman/kit-<class>.json
#   bash scripts/ukur-semua.sh draf      J33/J34: stored 25 Nov Nano drafts re-checked with the current rules (no model) -> docs/bukti/j33/ringkasan.json
#   bash scripts/ukur-semua.sh skema     J32: one kit attempt, every cloud call sent to SKEMA_MODEL -> docs/bukti/j32/skema.json
#   bash scripts/ukur-semua.sh puncak-j32  J32u (D106): the awan-chrome harness, N=6 at most, rows converted by scripts/j32u.ts
#                                        -> appended to docs/bukti/j32/cuba.jsonl, then docs/bukti/j32/hasil.json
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
    # #2805 (D66): satu volum profil untuk semua set bendera (SIMPAN_PROFIL=1), dibuang sekali di hujung walaupun gelung gagal.
    trap 'rc=$?; bash deploy/chrome/profil.sh buang || echo "profil.sh buang gagal" >&2; exit "$rc"' EXIT
    UKURAN_CONFIG="${UKURAN_CONFIG:-config/ukuran.json}" node -e 'for (const b of require(require("node:path").resolve(process.env.UKURAN_CONFIG)).bendera) console.log(`${b.label} ${b.chrome.join(",")}`)' |
    while read -r label bendera; do
      keluar="$PWD/state/ukur/j9/$label"
      rm -rf "$keluar"; mkdir -p "$keluar"
      SIMPAN_PROFIL=1 KELUAR_HOS="$keluar" SKRIP_NANO=e2e/nano/ukurSemua.ts bash deploy/chrome/rakam.sh "BENDERA=$bendera" </dev/null
      mkdir -p "$bukti/peranti-$label"
      # chrome.log stays in state/ (browser internals, not evidence).
      find "$keluar" -maxdepth 1 -type f ! -name chrome.log -exec cp {} "$bukti/peranti-$label/" \;
    done
    ;;
  nota)
    df -h / | tail -1
    trap 'rc=$?; bash deploy/chrome/profil.sh buang || echo "profil.sh buang gagal" >&2; exit "$rc"' EXIT
    UKURAN_CONFIG="${UKURAN_CONFIG:-config/ukuran.json}" node -e 'for (const b of require(require("node:path").resolve(process.env.UKURAN_CONFIG)).bendera) console.log(`${b.label} ${b.chrome.join(",")}`)' |
    while read -r label bendera; do
      keluar="$PWD/state/ukur/j38/$label"
      rm -rf "$keluar"; mkdir -p "$keluar"
      SIMPAN_PROFIL=1 KELUAR_HOS="$keluar" SKRIP_NANO=e2e/nano/ukurPemerhatian.ts bash deploy/chrome/rakam.sh "BENDERA=$bendera" "TUNGGU_MINIT=${TUNGGU_MINIT:-30}" </dev/null
      rm -rf "docs/bukti/j38/$label"; mkdir -p "docs/bukti/j38/$label"
      cp "$keluar/hasil.jsonl" "$keluar/ringkasan.json" "$keluar/status.json" "docs/bukti/j38/$label/"
    done
    node scripts/tulis-ukuran.ts --ringkas-j38 > docs/bukti/j38/ringkasan.json
    ;;
  awan20)
    jam=$(date -u +%H)
    if [ "$jam" -lt 17 ] || [ "$jam" -ge 19 ]; then echo "di luar tetingkap 17:00 hingga 19:00 UTC" >&2; exit 3; fi
    mentah="state/ukur/j2/awan-20-$(date -u +%Y%m%dT%H%M).jsonl"
    mkdir -p state/ukur/j2 docs/bukti/j2
    for i in $(seq 1 20); do
      mula=$(date +%s)
      node scripts/ukur-awan.ts cubaan "$mentah" </dev/null || echo "cubaan $i: rc $?" >&2
      baki=$(( 180 - ($(date +%s) - mula) ))
      if [ "$i" -lt 20 ] && [ "$baki" -gt 0 ]; then sleep "$baki"; fi
    done
    node scripts/ukur-awan.ts tulis "$mentah" docs/bukti/j2/awan-20.json
    ;;
  awan-chrome)
    df -h / | tail -1
    keluar="$PWD/state/ukur/j31/$(date -u +%Y%m%dT%H%M)"
    mkdir -p "$keluar" docs/bukti/j31
    KELUAR_HOS="$keluar" SKRIP_NANO=scripts/ukur-awan-chrome.ts bash deploy/chrome/rakam.sh "N=${N:-}" </dev/null || echo "rakam.sh rc $?" >&2
    if [ -s "$keluar/cuba.jsonl" ]; then cat "$keluar/cuba.jsonl" >> docs/bukti/j31/cuba.jsonl; fi
    node scripts/ukur-awan-chrome.ts tulis docs/bukti/j31/cuba.jsonl docs/bukti/j31/hasil.json
    ;;
  puncak-j32)
    df -h / | tail -1
    keluar="$PWD/state/ukur/j32u/$(date -u +%Y%m%dT%H%M)"
    mkdir -p "$keluar" docs/bukti/j32
    KELUAR_HOS="$keluar" SKRIP_NANO=scripts/ukur-awan-chrome.ts bash deploy/chrome/rakam.sh "N=${N:-6}" </dev/null || echo "rakam.sh rc $?" >&2
    if [ -s "$keluar/cuba.jsonl" ]; then node scripts/j32u.ts "$keluar/cuba.jsonl" docs/bukti/j32/cuba.jsonl docs/bukti/j32/hasil.json; fi
    ;;
  skema)
    # J32: one kit attempt with every AI Logic call sent to SKEMA_MODEL (default gemini-4-hydrogen) -> docs/bukti/j32/skema.json
    df -h / | tail -1
    keluar="$PWD/state/ukur/j32/skema-$(date -u +%Y%m%dT%H%M)"
    mkdir -p "$keluar" docs/bukti/j32
    KELUAR_HOS="$keluar" SKRIP_NANO=scripts/ukur-awan-chrome.ts bash deploy/chrome/rakam.sh "SKEMA_MODEL=${SKEMA_MODEL:-gemini-4-hydrogen}" </dev/null || echo "rakam.sh rc $?" >&2
    # Every attempt is kept in skema-cuba.jsonl; skema.json = the latest attempt (the one J32 cites).
    if [ -s "$keluar/skema.json" ]; then
      cp "$keluar/skema.json" docs/bukti/j32/skema.json
      python3 -c 'import json,sys; print(json.dumps(json.load(open(sys.argv[1])), ensure_ascii=False))' "$keluar/skema.json" >> docs/bukti/j32/skema-cuba.jsonl
    fi
    ;;
  draf)
    # J33 (d): no Nano run; replays docs/bukti/j9/peranti-*/draf.jsonl and data/rakaman/ (English class) through the current validator.
    # J35: also the re-recorded sample classes (docs/bukti/j35/ringkasan.json; run facts in docs/bukti/j35/larian.json).
    TULIS_BUKTI=1 pnpm -s vitest run tests/draf-j33-bukti.test.ts tests/rakaman-j20b.test.ts tests/rakaman-j35.test.ts
    ;;
  rakam-kit)
    # J20b (D90): one cloud kit per sample class from the same unmodified Chrome -> state/rakaman/kit-<class>.json (deploy/chrome/rakam.sh step 2)
    df -h / | tail -1
    mkdir -p state/rakaman
    KELUAR_HOS="$PWD/state/rakaman" SKRIP_NANO=scripts/ukur-awan-chrome.ts bash deploy/chrome/rakam.sh "RAKAM_KIT=${RAKAM_KIT:-en,ms}" "RAKAM_CUBA=${RAKAM_CUBA:-4}" "JARAK_S=${JARAK_S:-120}" </dev/null
    ;;
  tulis)
    node scripts/tulis-ukuran.ts > docs/MEASUREMENTS.md
    echo "docs/MEASUREMENTS.md: $(wc -l < docs/MEASUREMENTS.md) baris"
    ;;
  *) echo "guna: $0 awan|peranti|nota|awan20|awan-chrome|puncak-j32|skema|draf|rakam-kit|tulis" >&2; exit 2 ;;
esac
