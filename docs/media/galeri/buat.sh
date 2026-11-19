#!/usr/bin/env bash
# P10b: gallery images for the submission form (3:2, 1500 x 1000 JPEG) cropped from REAL captures of Ulas.
# Sources: docs/media/ and docs/bukti/ (in git) and docs/media/video/work/aset/ (P8 captures, git-ignored; rebuild with
# docs/media/video/tangkap.py). Synthetic pupils only. Run from the repo root: bash docs/media/galeri/buat.sh
set -euo pipefail
cd "$(dirname "$0")/../../.."
K=docs/media/galeri
A=docs/media/video/work/aset
potong() { # source, crop w:h:x:y (or a full ffmpeg filter after "vf="), output name
  local vf="$2"
  [[ "$vf" == vf=* ]] && vf="${vf#vf=}" || vf="crop=$vf,scale=1500:1000"
  ffmpeg -loglevel error -y -i "$1" -vf "$vf" -q:v 2 "$K/$3.jpg"
}
potong docs/media/j8-laman-d1440-terang.png 1440:960:0:0 01-laman
potong "$A/d-konteks-semak.png" 1935:1290:250:2150 02-semak-keluar
potong docs/bukti/j1/kit-hidup-1440.png 1440:960:0:0 03-kit-awan
potong docs/bukti/p8/n-jana-luar-talian.png 2700:1800:0:0 04-nano-luar-talian
potong "$A/d-ulasan-bendera.png" 2496:1664:192:1330 05-pengesah
potong "$A/d-eksport.png" 2880:1920:0:0 06-eksport
potong docs/bukti/p5h/webkit-iphone13-ulasan.png "vf=scale=-1:1000,pad=1500:1000:(ow-iw)/2:0:color=0xe8e6e1" 07-telefon-templat
ls -la "$K"/*.jpg
