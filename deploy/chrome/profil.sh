#!/usr/bin/env bash
# #2805 (D66): volum profil Chrome (profil + model Gemini Nano, ~4 GB) dipegang di SATU tempat dan dibuang di hujung larian.
#   profil.sh nama    cetak nama volum (spike.sh, rakam.sh membacanya)
#   profil.sh buang   padam volum bila tiada kontena memakainya (larian lain serentak = dilangkau, keluar 0); volum tiada = keluar 0
# Nama volum SENGAJA tidak boleh ditindih env: alat ini tidak pernah memadam volum lain. Tiada -f, tiada prune.
set -euo pipefail
VOL=ulas-chrome-profil

case "${1:-}" in
  nama) echo "$VOL" ;;
  buang)
    dipakai="$(docker ps -a --filter "volume=$VOL" --format '{{.Names}}')"
    if [ -n "$dipakai" ]; then
      echo "profil.sh: $VOL dilangkau: dipakai $(tr '\n' ' ' <<<"$dipakai")" >&2
      exit 0
    fi
    if docker volume inspect "$VOL" >/dev/null 2>&1; then
      docker volume rm "$VOL" >/dev/null
      echo "profil.sh: volum $VOL dibuang" >&2
    fi
    ;;
  *) echo "guna: $0 nama|buang" >&2; exit 2 ;;
esac
