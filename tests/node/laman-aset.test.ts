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
      const tinggi = typeof s.h === 'object' ? s.h[v.split('-')[0] as 'en' | 'ms'] : s.h; // R65: h per bahasa
      expect(Math.abs(w / h - s.w / tinggi)).toBeLessThan(0.01);
    });
  }

  it('bajet: 150 KB setiap fail (PELAN J24)', () => {
    expect(laman.aset.bait_maks).toBeLessThanOrEqual(150 * 1024);
  });
});

// J36: the hero and step 3 come from a pupil whose recorded on-device draft was KEPT (badge "Built-in AI · recorded", no
// "Validator checks" list), not from the flagged/template screen; README uses the new home page captures.
describe('wajah produk J36', () => {
  const tangkap = readFileSync('docs/media/video/tangkap.py', 'utf8');
  const readme = readFileSync('README.md', 'utf8');

  it('wira dan langkah-3 dipotong dari skrin draf dikekalkan (aset.henti)', () => {
    expect(laman.aset.henti).toBe('d-ulasan-dikekal');
    expect(laman.aset.potong.wira.fail).toBe(laman.aset.henti);
    expect(laman.aset.potong['langkah-3'].fail).toBe(laman.aset.henti);
  });

  it('tangkap.py memilih baris berlencana rakaman TANPA senarai bendera, dan gagal bila tiada', () => {
    expect(tangkap).toContain(`tangkap(pg, "${laman.aset.henti}"`);
    expect(tangkap).toContain(`[data-status='rakaman']`);
    expect(tangkap).toMatch(/get_by_role\("list", name=EN\["ulasan\.bendera"\]\)\.count\(\) == 0/);
    expect(tangkap).toContain('no recorded draft without validator flags');
  });

  it('murid_pilihan: senarai nama bagi setiap bahasa tangkapan', () => {
    for (const b of ['en', 'ms'] as const) {
      expect(Array.isArray(laman.aset.murid_pilihan[b])).toBe(true);
      expect(laman.aset.murid_pilihan[b].length).toBeGreaterThan(0);
    }
  });

  it('README: tiada tangkapan laman 17 Nov; tangkapan baharu wujud', () => {
    expect(readme).not.toContain('j8-laman-');
    for (const f of ['docs/media/laman-d1440.jpg', 'docs/media/laman-iphone13.jpg', 'docs/media/ulas-demo.gif']) {
      expect(readme).toContain(f);
      expect(statSync(f).size).toBeGreaterThan(0);
    }
  });

  it('GIF README <= 1 MiB (tayangan slaid tangkapan tajam)', () => {
    expect(statSync('docs/media/ulas-demo.gif').size).toBeLessThanOrEqual(1024 * 1024);
  });
});
