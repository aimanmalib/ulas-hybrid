#!/usr/bin/env bash
# P10b: gallery images for the submission form (3:2, 1500 x 1000 JPEG) cropped from REAL captures of Ulas.
# J36 (26 Nov): sources come from the current app: docs/bukti/j36/ (scripts/tangkap-laman-j24.py --keluar docs/bukti/j36),
# docs/media/video/work/aset/ (docs/media/video/tangkap.py, recorded run: kit 25 Nov, drafts 26 Nov) and docs/media/video/work/galeri/
# (scripts/tangkap-galeri-j36.py); work/ is git-ignored. Image 4 stays the live Gemini Nano capture of 18 Nov (D103).
# Also writes the two README home page captures. Synthetic pupils only. Run from the repo root: bash docs/media/galeri/buat.sh
set -euo pipefail
cd "$(dirname "$0")/../../.."
K=docs/media/galeri
A=docs/media/video/work/aset
potong() { # source, crop w:h:x:y (or a full ffmpeg filter after "vf="), output name
  local vf="$2"
  [[ "$vf" == vf=* ]] && vf="${vf#vf=}" || vf="crop=$vf,scale=1500:1000"
  ffmpeg -loglevel error -y -i "$1" -vf "$vf" -q:v 2 "$K/$3.jpg"
}
potong docs/bukti/j36/laman-d1440-terang.jpg 1440:960:0:0 01-laman
potong "$A/d-konteks-semak.png" 2010:1340:432:2144 02-semak-keluar
potong "$A/d-kit-rakaman.png" 1920:1280:480:1000 03-kit-awan
potong docs/bukti/p8/n-jana-luar-talian.png 2700:1800:0:0 04-nano-luar-talian
potong "$A/d-ulasan-bendera.png" 2560:1706:160:1480 05-pengesah
potong "$A/d-eksport.png" 2880:1920:0:0 06-eksport
potong docs/media/video/work/galeri/telefon-templat.png "vf=scale=-1:1000,pad=1500:1000:(ow-iw)/2:0:color=0xe8e6e1" 07-telefon-templat
# J48: the hybrid card, centred in a 3:2 crop of the Comments screen (box from kotak.json, CSS px; capture is 2x).
KAD=$(python3 -c "import json;k=json.load(open('$A/kotak.json'))['d-ulasan-rakaman']['hibrid'];p=40;w=k['w']+2*p;h=round(w/1.5);y=max(0,round(k['y']+k['h']/2-h/2));print('%d:%d:%d:%d' % (w*2,h*2,(k['x']-p)*2,y*2))")
potong "$A/d-ulasan-rakaman.png" "$KAD" 08-hibrid
# README: home page, desktop (top 1000 px of the 1440 capture) and iPhone 13 (full page), light theme.
ffmpeg -loglevel error -y -i docs/bukti/j36/laman-d1440-terang.jpg -vf crop=1440:1000:0:0 -q:v 3 docs/media/laman-d1440.jpg
cp docs/bukti/j36/laman-iphone13-terang.jpg docs/media/laman-iphone13.jpg
ls -la "$K"/*.jpg docs/media/laman-d1440.jpg docs/media/laman-iphone13.jpg
