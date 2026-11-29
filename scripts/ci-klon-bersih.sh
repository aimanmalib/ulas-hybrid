#!/usr/bin/env bash
# CI awam dari klon bersih (R64, juri J64): klon repo sumber ke folder sementara, kemudian dalam kontena node:24
# (tiada state/, tiada rahsia, rangkaian hanya untuk pnpm + muat turun pelayar) jalankan langkah yang sama dengan
# .github/workflows/ci.yml: npm i -g pnpm, pnpm install --frozen-lockfile, scripts/gerbang-ujian.sh,
# playwright install --with-deps chromium, pnpm e2e --project=chromium.
#
# Guna: bash scripts/ci-klon-bersih.sh <repo-sumber> <fail-log> <ringkasan.json>
# Pemboleh ubah: CI_KLON_IMEJ (lalai node:24-bookworm-slim), CI_KLON_CPUS (lalai 4).
set -uo pipefail

sumber=${1:?repo sumber}
log=${2:?fail log}
ringkasan=${3:?ringkasan.json}
imej=${CI_KLON_IMEJ:-node:24-bookworm-slim}
cpus=${CI_KLON_CPUS:-4}
nama="ulas-ci-klon-$$"

tmp=$(mktemp -d)
bersih() { docker rm -fv "$nama" >/dev/null 2>&1 || true; rm -rf "$tmp"; }
trap bersih EXIT

git clone -q "$sumber" "$tmp/repo" || { echo "klon gagal: $sumber" >&2; exit 2; }
head_awam=$(git -C "$tmp/repo" rev-parse HEAD)
pnpm_versi=$(sed -n 's/.*"packageManager": *"pnpm@\([^"]*\)".*/\1/p' "$tmp/repo/package.json")

# Langkah dalam kontena. Salinan ke tmpfs supaya tiada fail milik root tertinggal di hos.
dalam=$(cat <<EOF
set -uo pipefail
export CI=1 NO_COLOR=1
cp -a /src/. /work/ && cd /work
langkah() { printf '\n## %s\n' "\$1"; }
langkah "node \$(node -v)"
langkah "npm i -g pnpm@${pnpm_versi} && pnpm install --frozen-lockfile"
npm i -g pnpm@${pnpm_versi} >/dev/null 2>&1 && pnpm install --frozen-lockfile --reporter=append-only 2>&1 | tail -5
s=\${PIPESTATUS[0]}; echo "STATUS install \$s"; [ "\$s" = 0 ] || exit 0
langkah "bash scripts/gerbang-ujian.sh"
bash scripts/gerbang-ujian.sh 2>&1; echo "STATUS gerbang \$?"
langkah "pnpm exec playwright install --with-deps chromium"
pnpm exec playwright install --with-deps chromium >/tmp/pw-install.log 2>&1; s=\$?
tail -3 /tmp/pw-install.log; echo "STATUS pelayar \$s"; [ "\$s" = 0 ] || exit 0
langkah "pnpm e2e --project=chromium"
pnpm e2e --project=chromium 2>&1; echo "STATUS e2e \$?"
EOF
)

mula=$(date -u +%Y-%m-%dT%H:%M:%SZ)
mkdir -p "$(dirname "$log")" "$(dirname "$ringkasan")"
{
  echo "# ci-klon-bersih: sumber=${sumber/#$HOME/\~} HEAD=$head_awam imej=$imej cpus=$cpus mula=$mula"
  docker run --rm --name "$nama" --cpus="$cpus" --shm-size=1g \
    -v "$tmp/repo:/src:ro" \
    --tmpfs /work:size=6g,exec --tmpfs /root:size=3g,exec --tmpfs /tmp:size=2g,exec \
    "$imej" bash -c "$dalam" 2>&1
  echo "# tamat=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
} | sed -e "s#$HOME#~#g" -e 's/\x1b\[[0-9;]*[A-Za-z]//g' > "$log"

python3 - "$log" "$ringkasan" "$head_awam" "$imej" "$mula" <<'PY'
import json, re, sys
log, keluar, head, imej, mula = sys.argv[1:]
teks = open(log, encoding='utf-8', errors='replace').read()
status = dict(re.findall(r'^STATUS (\w+) (\d+)$', teks, re.M))
def nombor(corak):
    m = re.search(corak, teks, re.M)
    return int(m.group(1)) if m else 0
# vitest: "Tests  N passed | M skipped (T)" atau "N failed | ..."
vt = re.search(r'^\s*Tests\s+(.*)\((\d+)\)\s*$', teks, re.M)
def vitest(kata):
    if not vt: return 0
    m = re.search(r'(\d+) ' + kata, vt.group(1))
    return int(m.group(1)) if m else 0
# playwright line reporter: "  N passed (..)", "  N failed", "  N skipped"
e2e = teks.split('## pnpm e2e', 1)[1] if '## pnpm e2e' in teks else ''
def pw(kata):
    m = re.search(r'^\s+(\d+) ' + kata + r'\b', e2e, re.M)
    return int(m.group(1)) if m else 0
r = {
    'head_awam': head, 'imej': imej, 'mula': mula,
    'status_langkah': {k: int(v) for k, v in status.items()},
    'vitest': {'lulus': vitest('passed'), 'gagal': vitest('failed'), 'langkau': vitest('skipped')},
    'e2e_chromium': {'lulus': pw('passed'), 'gagal': pw('failed'), 'langkau': pw('skipped'), 'tidak_stabil': pw('flaky')},
}
r['lulus'] = r['vitest']['lulus'] + r['e2e_chromium']['lulus']
r['gagal'] = r['vitest']['gagal'] + r['e2e_chromium']['gagal']
r['langkau'] = r['vitest']['langkau'] + r['e2e_chromium']['langkau']
siap = all(k in status for k in ('install', 'gerbang', 'pelayar', 'e2e'))
r['semua_langkah_lulus'] = siap and all(v == '0' for v in status.values())
json.dump(r, open(keluar, 'w'), ensure_ascii=False, indent=2)
open(keluar, 'a').write('\n')
print(json.dumps(r, ensure_ascii=False))
sys.exit(0 if r['semua_langkah_lulus'] else 1)
PY
