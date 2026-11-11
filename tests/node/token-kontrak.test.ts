// @vitest-environment node
// Kontrak warna keadaan (D37): cincin fokus tidak berona ralat/amaran, kontras >= 3:1 (WCAG 1.4.11),
// dan medan berisu yang difokus mempunyai cincin tahapnya sendiri. Node sahaja, tanpa pelayar.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const token = readFileSync('src/app/token.css', 'utf8');
const kelasCss = readFileSync('src/kelas/Kelas.module.css', 'utf8');

function pasangan(nama: string): [string, string] {
  const m = token.match(new RegExp(`--${nama}:\\s*light-dark\\((#[0-9a-fA-F]{6}),\\s*(#[0-9a-fA-F]{6})\\)`));
  if (!m) throw new Error(`token --${nama} tiada atau bukan light-dark(#hex, #hex)`);
  return [m[1]!.toLowerCase(), m[2]!.toLowerCase()];
}

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];

function luminans(h: string) {
  const [r, g, b] = rgb(h).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function kontras(a: string, b: string) {
  const [x, y] = [luminans(a), luminans(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

function rona(h: string) {
  const [r, g, b] = rgb(h);
  const maks = Math.max(r, g, b);
  const d = maks - Math.min(r, g, b);
  if (d === 0) return null; // kelabu: neutral
  const asas = maks === r ? ((g - b) / d) % 6 : maks === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (asas * 60 + 360) % 360;
}

const MOD = ['terang', 'gelap'] as const;
const fokus = pasangan('warna-fokus');

describe('kontrak warna keadaan (token.css)', () => {
  it.each(MOD.map((m, i) => [m, i] as const))('fokus %s: rona di luar merah/oren/kuning', (_m, i) => {
    const h = rona(fokus[i]!);
    if (h !== null) expect(h > 60 && h < 330, `rona ${h.toFixed(0)} untuk ${fokus[i]!}`).toBe(true);
  });

  it.each(MOD.map((m, i) => [m, i] as const))('fokus %s: kontras >= 3:1 atas latar dan permukaan', (_m, i) => {
    for (const latar of ['warna-latar', 'warna-permukaan']) {
      expect(kontras(fokus[i]!, pasangan(latar)[i]!), latar).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(MOD.map((m, i) => [m, i] as const))('%s: ralat, amaran, fokus dan warna status semuanya berbeza', (_m, i) => {
    const nilai = ['warna-ralat', 'warna-amaran', 'warna-fokus', 'warna-peranti', 'warna-awan', 'warna-templat'].map(
      (n) => pasangan(n)[i],
    );
    expect(new Set(nilai).size).toBe(nilai.length);
  });

  it.each(['amaran', 'ralat'])('medan data-isu=%s yang difokus memakai cincin warna tahapnya', (tahap) => {
    for (const el of ['input', 'textarea']) {
      expect(kelasCss).toContain(`${el}[data-isu='${tahap}']:focus-visible`);
    }
    const blok = kelasCss.match(new RegExp(`\\[data-isu='${tahap}'\\]:focus-visible\\s*\\{([^}]*)\\}`));
    expect(blok?.[1]).toMatch(new RegExp(`outline-color:\\s*var\\(--warna-${tahap}\\)`));
  });
});
