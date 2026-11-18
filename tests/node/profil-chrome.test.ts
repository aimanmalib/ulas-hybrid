// #2805 (D66): skrip Chrome membuang volum profil sendiri di hujung larian. Skrip SEBENAR dijalankan dari salinan dalam folder
// sementara (cd mereka relatif kepada fail, jadi tiada apa ditulis ke repo) dengan `docker` palsu di depan PATH yang merekod argumen.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const akar = resolve(__dirname, '../..');
const VOL = 'ulas-chrome-profil';
const SKRIP = ['deploy/chrome/profil.sh', 'deploy/chrome/spike.sh', 'deploy/chrome/rakam.sh', 'scripts/ukur-semua.sh'];

const dockerPalsu = `#!/usr/bin/env bash
echo "$*" >> "$DOCKER_LOG"
case "$1" in
  ps) [ -n "\${DOCKER_PS:-}" ] && echo "$DOCKER_PS"; exit 0 ;;
  run) exit "\${DOCKER_RUN_RC:-0}" ;;
  volume) [ "$2" = inspect ] && { [ "\${DOCKER_VOL_ADA:-1}" = 1 ] || exit 1; }; exit 0 ;;
esac
exit 0
`;

let t: string;
beforeEach(() => {
  t = mkdtempSync(join(tmpdir(), 'profil-chrome-'));
  for (const f of SKRIP) { mkdirSync(join(t, f, '..'), { recursive: true }); cpSync(join(akar, f), join(t, f)); }
  mkdirSync(join(t, 'bin'));
  writeFileSync(join(t, 'bin/docker'), dockerPalsu);
  chmodSync(join(t, 'bin/docker'), 0o755);
});
afterEach(() => rmSync(t, { recursive: true, force: true }));

function lari(skrip: string, args: string[], env: Record<string, string> = {}) {
  const r = spawnSync('bash', [join(t, skrip), ...args], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${join(t, 'bin')}:${process.env.PATH}`, DOCKER_LOG: join(t, 'docker.log'),
      KELUAR_HOS: join(t, 'keluar'), SIMPAN_PROFIL: '', ...env },
  });
  const log = existsSync(join(t, 'docker.log')) ? readFileSync(join(t, 'docker.log'), 'utf8').trim().split('\n') : [];
  return { rc: r.status, log, stderr: r.stderr };
}
const rm = (log: string[]) => log.filter((l) => l.startsWith('volume rm'));
const run = (log: string[]) => log.filter((l) => l.startsWith('run '));

describe('profil Chrome dibuang di hujung larian (#2805)', () => {
  it('(a) rakam.sh: volume rm sekali, selepas run, atas volum profil sahaja', () => {
    const { rc, log } = lari('deploy/chrome/rakam.sh', ['BENDERA=']);
    expect(rc).toBe(0);
    expect(run(log)).toHaveLength(1);
    expect(run(log)[0]).toContain(`-v ${VOL}:/profil`);
    expect(rm(log)).toEqual([`volume rm ${VOL}`]);
    expect(log.findIndex((l) => l.startsWith('volume rm'))).toBeGreaterThan(log.findIndex((l) => l.startsWith('run ')));
    expect(log.findIndex((l) => l.startsWith('ps -a'))).toBeLessThan(log.findIndex((l) => l.startsWith('volume rm')));
  });

  it('(b) docker run gagal rc 3: buang tetap jalan, skrip keluar 3', () => {
    const { rc, log } = lari('deploy/chrome/rakam.sh', [], { DOCKER_RUN_RC: '3' });
    expect(rc).toBe(3);
    expect(rm(log)).toEqual([`volume rm ${VOL}`]);
  });

  it('(c) SIMPAN_PROFIL=1: tiada volume rm', () => {
    const { rc, log } = lari('deploy/chrome/rakam.sh', [], { SIMPAN_PROFIL: '1' });
    expect(rc).toBe(0);
    expect(run(log)).toHaveLength(1);
    expect(rm(log)).toEqual([]);
  });

  it('(d) kontena lain memakai volum: dilangkau, rc 0', () => {
    const { rc, log, stderr } = lari('deploy/chrome/rakam.sh', [], { DOCKER_PS: 'ulas-chrome-spike-x' });
    expect(rc).toBe(0);
    expect(rm(log)).toEqual([]);
    expect(stderr).toContain('dilangkau: dipakai ulas-chrome-spike-x');
  });

  it('(d2) profil.sh buang: volum tiada = keluar 0 tanpa rm; nama volum tidak boleh ditindih env', () => {
    const tiada = lari('deploy/chrome/profil.sh', ['buang'], { DOCKER_VOL_ADA: '0' });
    expect(tiada.rc).toBe(0);
    expect(rm(tiada.log)).toEqual([]);
    const env = lari('deploy/chrome/profil.sh', ['buang'], { VOL: 'volum-lain', VOLUM: 'volum-lain', PROFIL_VOL: 'volum-lain' });
    expect(rm(env.log)).toEqual([`volume rm ${VOL}`]);
  });

  it('(e) spike.sh: volume rm sekali selepas run', () => {
    const { rc, log } = lari('deploy/chrome/spike.sh', ['ujian', 'FASA=status']);
    expect(rc).toBe(0);
    expect(run(log)).toHaveLength(1);
    expect(rm(log)).toEqual([`volume rm ${VOL}`]);
    expect(log.findIndex((l) => l.startsWith('volume rm'))).toBeGreaterThan(log.findIndex((l) => l.startsWith('run ')));
  });

  it('(f) ukur-semua.sh peranti: run setiap set bendera, volume rm TEPAT sekali selepas run terakhir', () => {
    const cfg = join(akar, 'tests/fixtures/ukuran-palsu.json');
    const n = (JSON.parse(readFileSync(cfg, 'utf8')) as { bendera: unknown[] }).bendera.length;
    const { rc, log } = lari('scripts/ukur-semua.sh', ['peranti'], { UKURAN_CONFIG: cfg });
    expect(rc).toBe(0);
    expect(run(log)).toHaveLength(n);
    expect(run(log)[1]).toContain('BENDERA=bendera-palsu@1');
    expect(rm(log)).toEqual([`volume rm ${VOL}`]);
    expect(log.findIndex((l) => l.startsWith('volume rm'))).toBeGreaterThan(log.findLastIndex((l) => l.startsWith('run ')));
  });

  it('(f2) ukur-semua.sh peranti gagal pada set pertama: buang tetap sekali, rc dikekalkan', () => {
    const cfg = join(akar, 'tests/fixtures/ukuran-palsu.json');
    const { rc, log } = lari('scripts/ukur-semua.sh', ['peranti'], { UKURAN_CONFIG: cfg, DOCKER_RUN_RC: '5' });
    expect(rc).toBe(5);
    expect(run(log)).toHaveLength(1);
    expect(rm(log)).toEqual([`volume rm ${VOL}`]);
  });

  it('(g) tiada panggilan prune atau -f/--force', () => {
    const log = [
      ...lari('deploy/chrome/rakam.sh', []).log,
      ...lari('deploy/chrome/spike.sh', ['g']).log,
      ...lari('scripts/ukur-semua.sh', ['peranti'], { UKURAN_CONFIG: join(akar, 'tests/fixtures/ukuran-palsu.json') }).log,
    ];
    expect(log.length).toBeGreaterThan(0);
    for (const l of log) {
      expect(l).not.toMatch(/prune/);
      expect(l).not.toMatch(/(^|\s)(-[a-z]*f|--force)(\s|$)/);
    }
  });
});
