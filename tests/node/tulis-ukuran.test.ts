// @vitest-environment node
// J9 (D60): docs/MEASUREMENTS.md is generated from raw files; every number links to evidence; missing measurements are said plainly.
import { describe, expect, it } from 'vitest';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bacaInput, janaUkuran, median, type Input, type Peranti } from '../../scripts/tulis-ukuran.ts';

const ringkasan = (o: Partial<Peranti['ringkasan']> = {}, draf_ms = [30000, 10000, 20000]): Peranti => ({ draf_ms, pengesah: { murid: 3, lulus: 2, ditolak: 1 }, ringkasan: {
  chrome: 'Chrome/1.2.3', model: 'not exposed', model_dipasang: [{ komponen: '2025.1.1', asas: 'v3Nano', versi_asas: '2025.01.01' }], baris_arahan: '--enable-features=AIApiFoundationalModel:model_version/v4,X', status_awal: 'available',
  status_akhir: 'available', muat_turun_s: null, murid: 3, draf: 3, ralat: [], masa_draf_s: [30, 10, 20],
  pengesah: { murid: 3, lulus: 2, ditolak: 1 }, kit_peranti: { siap: 2, jumlah: 3, henti: 'tamat', masa_s: 90.2, had_s: 90 },
  templat: [{ murid: 3, masa_ms: 400 }, { murid: 3, masa_ms: 200 }, { murid: 3, masa_ms: 300 }],
  permintaan_http: 5, hos: ['localhost:8124'], kanari_diuji: 6, kanari_jumpa: [], tamat: 'x', ...o } });
const asas = (o: Partial<Input> = {}): Input => ({
  bendera: [{ label: 'lalai', chrome: [], nama: 'Default' }, { label: 'gemma4', chrome: ['gemma4-for-built-in-ai@1'], nama: 'Gemma' }],
  peranti: { lalai: ringkasan(), gemma4: null },
  awan: { url: 'https://u', masa: 't', sumber_kit: 'IN_CLOUD', saat_ke_kit: 36, status_ai_logic: [200], bait_badan_ai_logic: [5221], had_bait: 8192,
    medan_murid_dalam_badan: 0, kanari_dalam_badan: 0 },
  awan20: null, awanLain: [{ fail: 'p3b/kit-hidup.json', status: [200] }, { fail: 'j1/kit-hidup.json', status: [500] }], gpu: null, ...o });

describe('MEASUREMENTS.md generator (J9)', () => {
  it('median of even and odd lists', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it('device numbers come from the raw run and link to evidence files', () => {
    const t = janaUkuran(asas());
    expect(t).toContain('[2 of 3](bukti/j9/peranti-lalai/pengesah.json)');
    expect(t).toContain('[20.0 / 30.0](bukti/j9/peranti-lalai/draf.jsonl)');
    expect(t).toContain('`AIApiFoundationalModel:model_version/v4`');
    expect(t).toContain('(stopped: time limit reached)');
    expect(t).toContain('[0.3 s](bukti/j9/peranti-lalai/templat.json) (median of 3 runs');
    expect(t).toContain('not exposed (`chrome://on-device-internals`');
    expect(t).toContain('[`v3Nano` 2025.01.01 (component 2025.1.1)](bukti/j9/peranti-lalai/model-manifest.json)');
    // A flag set without files is reported as not measured, never as numbers.
    expect(t).toMatch(/### Gemma\n\nNot measured: no files in `docs\/bukti\/j9\/peranti-gemma4\/`/);
    expect(t).not.toMatch(/TBD/);
    expect(t).not.toContain('same installed base model'); // only one flag set has files
    expect(janaUkuran(asas({ peranti: { lalai: ringkasan(), gemma4: ringkasan() } }))).toContain('same installed base model');
    const lain = ringkasan({ model_dipasang: [{ komponen: '2026.1.1', asas: 'v4', versi_asas: '2026.01.01' }] });
    expect(janaUkuran(asas({ peranti: { lalai: ringkasan(), gemma4: lain } }))).not.toContain('same installed base model');
  });

  it('per-draft median comes from unrounded milliseconds (no double rounding)', () => {
    const t = janaUkuran(asas({ peranti: { lalai: ringkasan({}, [23756, 23890]), gemma4: null } }));
    expect(t).toContain('[23.8 / 23.9](bukti/j9/peranti-lalai/draf.jsonl)');
  });

  it('device numbers are read from the linked files, not from ringkasan.json', () => {
    const akar = join(import.meta.dirname, '..', '..');
    const tmp = mkdtempSync(join(tmpdir(), 'ukur-'));
    try {
      cpSync(join(akar, 'config/ukuran.json'), join(tmp, 'config/ukuran.json'));
      cpSync(join(akar, 'docs/bukti/j9/peranti-lalai'), join(tmp, 'docs/bukti/j9/peranti-lalai'), { recursive: true });
      const f = join(tmp, 'docs/bukti/j9/peranti-lalai/pengesah.json');
      const pg = JSON.parse(readFileSync(f, 'utf8')) as { murid: number; lulus: number };
      const asal = janaUkuran(bacaInput(tmp));
      expect(asal).toContain(`[${pg.lulus} of ${pg.murid}](bukti/j9/peranti-lalai/pengesah.json)`);
      writeFileSync(f, JSON.stringify({ ...pg, lulus: pg.lulus - 5 }));
      expect(janaUkuran(bacaInput(tmp))).toContain(`[${pg.lulus - 5} of ${pg.murid}](bukti/j9/peranti-lalai/pengesah.json)`);
      const fd = join(tmp, 'docs/bukti/j9/peranti-lalai/draf.jsonl');
      const baris = readFileSync(fd, 'utf8').split('\n').filter((x) => x.trim());
      writeFileSync(fd, baris.slice(1).join('\n'));
      expect(janaUkuran(bacaInput(tmp))).toContain(`[${baris.length - 1} / `);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('every evidence link in MEASUREMENTS.md points to a file that git keeps (not ignored)', () => {
    const akar = join(import.meta.dirname, '..', '..');
    const abai = readFileSync(join(akar, '.gitignore'), 'utf8').split('\n').map((x) => /^\*(\.[\w.]+)$/.exec(x.trim())?.[1]).filter(Boolean) as string[];
    const t = readFileSync(join(akar, 'docs/MEASUREMENTS.md'), 'utf8');
    const fail = [...t.matchAll(/\]\((bukti\/[^)]+)\)/g)].map((m) => m[1]);
    expect(fail.length).toBeGreaterThan(0);
    for (const f of fail) {
      expect(abai.some((e) => f.endsWith(e)), f).toBe(false);
      expect(existsSync(join(akar, 'docs', f)), f).toBe(true);
    }
  });

  it('cloud success rate only from the 20-attempt file; without it no rate is claimed', () => {
    const tanpa = janaUkuran(asas());
    expect(tanpa).toContain('1 of 2 returned HTTP 200');
    expect(tanpa).toContain('no success rate is claimed');
    expect(tanpa).not.toMatch(/Success rate/);
    const cubaan = Array.from({ length: 20 }, (_, k) => ({ masa: 't', model: 'm', http: k < 17 ? 200 : 503, saat: k + 1, bait: 1 }));
    const dengan = janaUkuran(asas({ awan20: cubaan }));
    expect(dengan).toContain('[17 of 20 (85%)](bukti/j2/awan-20.json)');
    expect(dengan).toContain('median [9.0 s](bukti/j2/awan-20.json)');
  });

  it('GPU line says not measured until the owner laptop file exists', () => {
    expect(janaUkuran(asas())).toContain('Not measured on GPU.');
    expect(janaUkuran(asas({ gpu: { peranti: 'Laptop', chrome: '157', murid: 30, median_s: 4.25, maks_s: 9 } }))).toContain('median [4.3 s](bukti/j9/gpu.json)');
  });

  it('the committed docs/MEASUREMENTS.md equals the generator output over the committed evidence (no hand edits)', () => {
    const akar = join(import.meta.dirname, '..', '..');
    expect(readFileSync(join(akar, 'docs/MEASUREMENTS.md'), 'utf8')).toBe(`${janaUkuran(bacaInput(akar))}\n`);
  });
});
