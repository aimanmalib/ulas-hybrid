// @vitest-environment node
// J23: link preview meta tags in the raw index.html, the preview image and robots.txt, all driven by config/laman.json.
import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { suntikMeta, tagMeta, urlLaman, type ConfigLaman } from '../../scripts/meta-laman';
import { binaPrecache } from '../../scripts/pwa-vite';

const laman = JSON.parse(readFileSync('config/laman.json', 'utf8')) as ConfigLaman;
const indexHtml = readFileSync('index.html', 'utf8');
const env = {}; // no ULAS_URL_LAMAN: the config value

const TAG = [
  'name="description"',
  'property="og:type"',
  'property="og:site_name"',
  'property="og:title"',
  'property="og:description"',
  'property="og:url"',
  'property="og:image"',
  'property="og:image:width"',
  'property="og:image:height"',
  'property="og:image:alt"',
  'property="og:locale"',
  'property="og:locale:alternate"',
  'name="twitter:card"',
  'name="twitter:title"',
  'name="twitter:description"',
  'name="twitter:image"',
];

const kira = (s: string, cari: string) => s.split(cari).length - 1;
const kandungan = (html: string, attr: string) => html.match(new RegExp(`<meta ${attr} content="([^"]*)"`))?.[1];

describe('meta tags in the raw index.html', () => {
  const html = suntikMeta(indexHtml, laman, env);

  it.each(TAG)('%s appears exactly once, inside <head>', (attr) => {
    expect(kira(html, `<meta ${attr} `)).toBe(1);
    expect(html.indexOf(`<meta ${attr} `)).toBeLessThan(html.indexOf('</head>'));
  });

  it('image URLs are absolute https and point to the config image', () => {
    for (const a of ['property="og:image"', 'name="twitter:image"']) {
      expect(kandungan(html, a)).toBe(`${laman.url_laman}${laman.og_imej}`);
      expect(kandungan(html, a)).toMatch(/^https:\/\//);
    }
    expect(kandungan(html, 'name="twitter:card"')).toBe('summary_large_image');
    expect(kandungan(html, 'property="og:image:width"')).toBe(String(laman.og_imej_lebar));
  });

  it('text comes from the English config and is HTML-escaped', () => {
    expect(kandungan(html, 'property="og:title"')).toBe(laman.teks.en.tajuk.replace(/'/g, '&#39;'));
    const jahat = { ...laman, teks: { ...laman.teks, en: { ...laman.teks.en, tajuk: '"><script>x</script>' } } };
    const h = tagMeta(jahat, env);
    expect(h).not.toContain('<script>');
    expect(h).toContain('&quot;&gt;&lt;script&gt;');
  });

  it('ULAS_URL_LAMAN overrides the config URL; a non-https URL fails the build', () => {
    expect(urlLaman(laman, { ULAS_URL_LAMAN: 'https://contoh.test/' })).toBe('https://contoh.test');
    expect(kandungan(suntikMeta(indexHtml, laman, { ULAS_URL_LAMAN: 'https://contoh.test' }), 'property="og:image"')).toBe(
      `https://contoh.test${laman.og_imej}`,
    );
    expect(() => urlLaman(laman, { ULAS_URL_LAMAN: 'http://contoh.test' })).toThrow();
  });

  it('index.html itself carries no copy of these tags (one source: config)', () => {
    for (const attr of TAG) expect(indexHtml).not.toContain(attr);
  });
});

describe('config/laman.json', () => {
  it('en and ms have the same keys, descriptions fit 160 characters', () => {
    expect(Object.keys(laman.teks.ms).sort()).toEqual(Object.keys(laman.teks.en).sort());
    for (const b of ['en', 'ms'] as const) {
      expect(laman.teks[b].huraian.length).toBeLessThanOrEqual(160);
      for (const v of Object.values(laman.teks[b])) expect(v.trim()).not.toBe('');
    }
  });

  it('crawler-only files are kept out of the offline precache', () => {
    const p = binaPrecache(['index.html'], ['/favicon.svg', ...laman.bukan_precache], '<html>', laman.bukan_precache);
    expect(p.fail).toEqual(['/favicon.svg', '/index.html']);
  });
});

describe('public/og.jpg', () => {
  const jpg = readFileSync(`public${laman.og_imej}`);

  /** Width and height from the first SOFn segment of a JPEG. */
  function saizJpeg(b: Buffer): { lebar: number; tinggi: number } {
    expect(b.readUInt16BE(0)).toBe(0xffd8);
    let i = 2;
    while (i < b.length) {
      const penanda = b.readUInt16BE(i);
      const panjang = b.readUInt16BE(i + 2);
      if (penanda >= 0xffc0 && penanda <= 0xffcf && ![0xffc4, 0xffc8, 0xffcc].includes(penanda)) {
        return { tinggi: b.readUInt16BE(i + 5), lebar: b.readUInt16BE(i + 7) };
      }
      i += 2 + panjang;
    }
    throw new Error('no SOF segment');
  }

  it('is at most 300 KB and matches the size declared in config', () => {
    expect(statSync(`public${laman.og_imej}`).size).toBeLessThanOrEqual(307200);
    expect(saizJpeg(jpg)).toEqual({ lebar: laman.og_imej_lebar, tinggi: laman.og_imej_tinggi });
  });
});

describe('public/robots.txt', () => {
  const robots = readFileSync('public/robots.txt', 'utf8');
  const kumpulan = robots
    .split(/\n\s*\n/)
    .map((k) => k.split('\n').filter((b) => b && !b.startsWith('#')))
    .filter((k) => k.length > 0);

  it('has no Disallow: / anywhere', () => {
    expect(robots).not.toMatch(/^Disallow:\s*\/\s*$/m);
  });

  it.each(['*', ...laman.bot_pratonton])('%s has its own group with Allow: /', (bot) => {
    const k = kumpulan.find((g) => g.includes(`User-agent: ${bot}`));
    expect(k).toBeDefined();
    expect(k).toContain('Allow: /');
  });
});
