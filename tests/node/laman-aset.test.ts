// J24: home page product captures (scripts/aset-laman.py) exist for every crop, language and theme, are WebP, fit the
// byte budget in config/laman.json and have the width:height ratio the page reserves (no layout shift).
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import laman from '../../config/laman.json' with { type: 'json' };

/** Width and height from a WebP header (VP8, VP8L or VP8X). */
function saizWebp(b: Buffer): { w: number; h: number } {
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') throw new Error('bukan WebP');
  const jenis = b.toString('ascii', 12, 16);
  if (jenis === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  if (jenis === 'VP8L') {
    const n = b.readUInt32LE(21);
    return { w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1 };
  }
  if (jenis === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  throw new Error(`WebP ${jenis} tidak dikenali`);
}

const varian = ['en', 'ms'].flatMap((b) => ['terang', 'gelap'].map((t) => `${b}-${t}`));

describe('aset laman J24', () => {
  it('sekurang-kurangnya tiga tangkapan (wira + tiga langkah)', () => {
    expect(Object.keys(laman.aset.potong).length).toBeGreaterThanOrEqual(3);
  });

  for (const [nama, s] of Object.entries(laman.aset.potong)) {
    it.each(varian)(`${nama}-%s.webp: WebP, <= bait_maks, nisbah = w:h config`, (v) => {
      const fail = `public/laman/${nama}-${v}.webp`;
      expect(statSync(fail).size).toBeLessThanOrEqual(laman.aset.bait_maks);
      const { w, h } = saizWebp(readFileSync(fail));
      expect(w).toBe(s.lebar_keluar);
      expect(Math.abs(w / h - s.w / s.h)).toBeLessThan(0.01);
    });
  }

  it('bajet: 150 KB setiap fail (PELAN J24)', () => {
    expect(laman.aset.bait_maks).toBeLessThanOrEqual(150 * 1024);
  });
});
