#!/usr/bin/env bash
# Jalankan spike Nano (P1) dalam kontena Chrome. Profil Chrome (model Nano ~ GB) pada volum bernama ulas-chrome-profil,
# bukan /tmp. Output ke state/spike-nano/<label>/ (diabaikan git; ringkasan disalin tangan ke docs/bukti/).
# Guna: deploy/chrome/spike.sh <label> [ENV=nilai ...]   cth: spike.sh tanpa-bendera FASA=status
set -euo pipefail
cd "$(dirname "$0")/../.."
label="${1:?label}"; shift
keluar="$PWD/state/spike-nano/$label"; mkdir -p "$keluar"
df -h / | tail -1
vol="$(bash deploy/chrome/profil.sh nama)"
# #2805 (D66): volum dibuang sendiri bila larian tamat (berjaya atau gagal; kod keluar asal dikekalkan). Larian berantai: SIMPAN_PROFIL=1
# pada semua kecuali yang terakhir (model ~4 GB dimuat turun sekali).
buang_profil() { local rc=$?; [ "${SIMPAN_PROFIL:-}" = 1 ] || bash deploy/chrome/profil.sh buang || echo "profil.sh buang gagal" >&2; exit "$rc"; }
trap buang_profil EXIT
env_args=(); for kv in "$@"; do env_args+=(-e "$kv"); done
docker run --rm --name "ulas-chrome-spike-$label" --shm-size=2g --memory=24g --cpus=12 \
  -v "$vol":/profil -v "$PWD":/kerja:ro -v "$keluar":/keluar \
  "${env_args[@]}" ulas-chrome:spike node e2e/nano/spike.ts
