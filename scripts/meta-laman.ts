// Link preview and search meta tags (J23). Values live in config/laman.json; this file only renders them into the raw
// index.html, so crawlers that do not run JavaScript (WhatsApp, Facebook, X, LinkedIn, Slack) see them.
// The raw HTML is English (the judges' language, `<html lang="en">`); the Malay text in config is kept for parity (D78).
import type { Plugin } from 'vite';

export type TeksLaman = { tajuk: string; huraian: string; alt_imej: string };
export type ConfigLaman = {
  url_laman: string;
  og_imej: string;
  og_imej_lebar: number;
  og_imej_tinggi: number;
  og_locale: string;
  og_locale_lain: string;
  bukan_precache: string[];
  bot_pratonton: string[];
  teks: Record<'en' | 'ms', TeksLaman>;
};

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c]);

/** Absolute site URL without a trailing slash. `ULAS_URL_LAMAN` overrides the config value (staging, preview channels). */
export function urlLaman(c: ConfigLaman, env: Record<string, string | undefined> = process.env): string {
  const url = (env.ULAS_URL_LAMAN || c.url_laman).replace(/\/+$/, '');
  if (!/^https:\/\//.test(url)) throw new Error(`url_laman must be absolute https, got "${url}"`);
  return url;
}

/** The meta tags as HTML lines. Pure, so the test checks exactly what the build injects. */
export function tagMeta(c: ConfigLaman, env: Record<string, string | undefined> = process.env): string {
  const t = c.teks.en;
  const url = urlLaman(c, env);
  const imej = url + c.og_imej;
  const nama: [string, string][] = [
    ['description', t.huraian],
    ['twitter:card', 'summary_large_image'],
    ['twitter:title', t.tajuk],
    ['twitter:description', t.huraian],
    ['twitter:image', imej],
  ];
  const sifat: [string, string | number][] = [
    ['og:type', 'website'],
    ['og:site_name', 'Ulas'],
    ['og:title', t.tajuk],
    ['og:description', t.huraian],
    ['og:url', url + '/'],
    ['og:image', imej],
    ['og:image:width', c.og_imej_lebar],
    ['og:image:height', c.og_imej_tinggi],
    ['og:image:alt', t.alt_imej],
    ['og:locale', c.og_locale],
    ['og:locale:alternate', c.og_locale_lain],
  ];
  return [
    ...nama.map(([k, v]) => `<meta name="${k}" content="${escHtml(v)}" />`),
    ...sifat.map(([k, v]) => `<meta property="${k}" content="${escHtml(String(v))}" />`),
  ].join('\n    ');
}

export function suntikMeta(html: string, c: ConfigLaman, env: Record<string, string | undefined> = process.env): string {
  if (!html.includes('</head>')) throw new Error('index.html has no </head>');
  return html.replace('</head>', `  ${tagMeta(c, env)}\n  </head>`);
}

export function metaLaman(c: ConfigLaman): Plugin {
  return { name: 'meta-laman', transformIndexHtml: (html) => suntikMeta(html, c) };
}
