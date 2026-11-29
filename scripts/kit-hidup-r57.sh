#!/usr/bin/env bash
# R57h (D128): one live cloud kit on the deployed URL, recorded for the v7 video. Host side of scripts/kit-hidup-r57.ts.
#   bash scripts/kit-hidup-r57.sh <tag>
# PELAN rule 1: at most 2 runs for the whole project. The docs/bukti/r57/kit.jsonl row is written BEFORE the browser starts (ok null)
# and completed after the run from hasil.json. Raw output (frames, PNGs, kit-hidup.mp4) stays in docs/media/video/work/r57/<stamp>/
# (ignored by git, host only); the run summary is copied to docs/bukti/r57/larian-<n>.json.
set -euo pipefail
cd "$(dirname "$0")/.."
tag="${1:?tag deploy, cth v1.0.6}"
jsonl=docs/bukti/r57/kit.jsonl
mkdir -p docs/bukti/r57
n=$( (grep -c '[^[:space:]]' "$jsonl" 2>/dev/null || true) | head -1); n=${n:-0}
[ "$n" -lt 2 ] || { echo "kit-hidup-r57: $n larian sudah direkod (had projek 2); tiada larian lagi" >&2; exit 3; }
docker image inspect ulas-chrome:spike >/dev/null 2>&1 || { echo "kit-hidup-r57: imej ulas-chrome:spike tiada (bina-imej.sh dahulu)" >&2; exit 2; }
t=$(date -u +%Y-%m-%dT%H:%M:%SZ)
python3 -I -c 'import json,sys; print(json.dumps({"t": sys.argv[1], "tag": sys.argv[2], "sumber": None, "model": None, "saat": None, "ok": None}))' "$t" "$tag" >> "$jsonl"
keluar="$PWD/docs/media/video/work/r57/$(date -u +%Y%m%dT%H%M%S)"
mkdir -p "$keluar"
KELUAR_HOS="$keluar" SKRIP_NANO=scripts/kit-hidup-r57.ts bash deploy/chrome/rakam.sh "URL=$(cat deploy/url-hantar.txt)" </dev/null || echo "rakam.sh rc $?" >&2
# Complete the last row from the run summary (no summary = the run failed before the kit; ok stays false).
python3 -I - "$jsonl" "$keluar/hasil.json" <<'PY'
import json, os, sys
jsonl, hasil = sys.argv[1], sys.argv[2]
baris = [json.loads(b) for b in open(jsonl) if b.strip()]
h = json.load(open(hasil)) if os.path.exists(hasil) else {}
baris[-1].update(sumber=h.get("sumber"), model=h.get("model"), saat=h.get("saat"), ok=bool(h.get("ok")))
open(jsonl, "w").write("".join(json.dumps(b) + "\n" for b in baris))
print(json.dumps(baris[-1]))
PY
[ -f "$keluar/hasil.json" ] && cp "$keluar/hasil.json" "docs/bukti/r57/larian-$((n + 1)).json"
if [ -s "$keluar/frames.txt" ]; then
  (cd "$keluar" && ffmpeg -loglevel error -y -f concat -safe 0 -i frames.txt -vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=white,fps=30,format=yuv420p" -c:v libx264 -crf 18 kit-hidup.mp4) \
    && echo "video: $keluar/kit-hidup.mp4"
fi
echo "keluar: $keluar"
