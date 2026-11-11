#!/usr/bin/env bash
# Jalankan spike Nano (P1) dalam kontena Chrome. Profil Chrome (model Nano ~ GB) pada volum bernama ulas-chrome-profil,
# bukan /tmp. Output ke state/spike-nano/<label>/ (diabaikan git; ringkasan disalin tangan ke docs/bukti/).
# Guna: deploy/chrome/spike.sh <label> [ENV=nilai ...]   cth: spike.sh tanpa-bendera FASA=status
set -euo pipefail
cd "$(dirname "$0")/../.."
label="${1:?label}"; shift
keluar="$PWD/state/spike-nano/$label"; mkdir -p "$keluar"
df -h / | tail -1
env_args=(); for kv in "$@"; do env_args+=(-e "$kv"); done
docker run --rm --name "ulas-chrome-spike-$label" --shm-size=2g --memory=24g --cpus=12 \
  -v ulas-chrome-profil:/profil -v "$PWD":/kerja:ro -v "$keluar":/keluar \
  "${env_args[@]}" ulas-chrome:spike node e2e/nano/spike.ts
