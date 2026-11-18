#!/usr/bin/env bash
# J3h (D59): rakam 30 draf Nano sebenar setiap kelas contoh dalam kontena Chrome. Prasyarat: imej ulas-chrome:spike
# (`docker build -t ulas-chrome:spike deploy/chrome`) dan kit awan langkah 1 (`node scripts/rakam-kit.ts` di hos,
# state/rakaman/kit-<kelas>.json). Output ke state/rakaman/nano/; fail <kelas>.json disalin ke data/rakaman/ selepas disemak.
# Guna: deploy/chrome/rakam.sh [ENV=nilai ...]   cth: rakam.sh KELAS=kelas-5-bestari BENDERA=
# J9 (D60): SKRIP_NANO=<pemandu dalam e2e/nano> dan KELUAR_HOS=<folder hos> memakai kontena yang sama (scripts/ukur-semua.sh).
set -euo pipefail
cd "$(dirname "$0")/../.."
keluar="${KELUAR_HOS:-$PWD/state/rakaman/nano}"; mkdir -p "$keluar"
df -h / | tail -1
vol="$(bash deploy/chrome/profil.sh nama)"
# #2805 (D66): volum dibuang sendiri bila larian tamat (berjaya atau gagal; kod keluar asal dikekalkan). Larian berantai: SIMPAN_PROFIL=1
# pada semua kecuali yang terakhir (model ~4 GB dimuat turun sekali).
buang_profil() { local rc=$?; [ "${SIMPAN_PROFIL:-}" = 1 ] || bash deploy/chrome/profil.sh buang || echo "profil.sh buang gagal" >&2; exit "$rc"; }
trap buang_profil EXIT
env_args=(); for kv in "$@"; do env_args+=(-e "$kv"); done
docker run --rm --name ulas-chrome-rakam --shm-size=2g --memory=16g --cpus="${CPU_RAKAM:-4}" \
  -v "$vol":/profil -v "$PWD":/kerja:ro -v "$keluar":/keluar \
  "${env_args[@]}" ulas-chrome:spike node "${SKRIP_NANO:-e2e/nano/rakam.ts}"
