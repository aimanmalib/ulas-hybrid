import { describe, expect, it } from 'vitest';
// @ts-expect-error skrip .mjs tanpa jenis
import { semak } from '../scripts/semak-larangan.mjs';

type Langgar = { id: string; laluan: string; baris: number };
const id = (laluan: string, isi: string) => (semak([{ laluan, isi }]) as Langgar[]).map((l) => l.id);

describe('semak-larangan', () => {
  it('menangkap blur dan backdrop-filter dalam CSS', () => {
    expect(id('src/a.css', '.x { backdrop-filter: saturate(2); }')).toEqual(['webkit-blur']);
    expect(id('src/a.css', '.x { filter: blur(4px); }')).toEqual(['webkit-blur']);
    expect(id('src/a.css', '.x { filter: grayscale(1); }')).toEqual([]);
  });

  it('D9: analitik, Performance Monitoring, fon/CDN luar; Remote Config hanya dalam satu modul (D137)', () => {
    expect(id('src/a.ts', "import 'firebase/analytics';")).toEqual(['d9-analitik']);
    expect(id('src/a.ts', "await import('firebase/performance');")).toEqual(['d9-analitik']);
    expect(id('src/kit/remoteConfig.ts', "import 'firebase/analytics';")).toEqual(['d9-analitik']);
    expect(id('src/kit/remoteConfig.ts', "import('@firebase/performance')")).toEqual(['d9-analitik']);
    expect(id('src/a.ts', "import { x } from 'firebase/remote-config';")).toEqual(['d9-remote-config']);
    expect(id('src/kit/awan.ts', "await import('@firebase/remote-config')")).toEqual(['d9-remote-config']);
    expect(id('src/kit/remoteConfig.ts', "import type { RemoteConfig } from 'firebase/remote-config';")).toEqual([]);
    expect(id('src/kit/remoteConfig.ts', "await import('firebase/remote-config')")).toEqual([]);
    expect(id('index.html', '<link href="https://fonts.example/x.css">')).toEqual(['d9-luar']);
    expect(id('src/a.css', "@import url('https://cdn.example/a.css');")).toEqual(['d9-luar']);
  });

  it('getGenerativeModel hanya dalam src/kit dan src/ulasan', () => {
    expect(id('src/kit/awan.ts', 'getGenerativeModel(ai)')).toEqual([]);
    expect(id('src/ulasan/peranti.ts', 'getGenerativeModel(ai)')).toEqual([]);
    expect(id('src/app/x.ts', 'getGenerativeModel(ai)')).toEqual(['model-tempat']);
  });

  it('D5: rangkaian hanya dalam hantarAwan', () => {
    expect(id('src/keluar/hantarAwan.ts', 'await fetch(url)')).toEqual([]);
    expect(id('src/kelas/x.ts', 'await fetch(url)')).toEqual(['d5-rangkaian']);
    expect(id('src/kelas/x.ts', 'navigator.sendBeacon(u)')).toEqual(['d5-rangkaian']);
    // Pengecualian service worker SEMPIT (D44): fail itu sahaja, bukan folder src/pwa/.
    expect(id('src/sw.ts', 'fetch(e.request)')).toEqual([]);
    expect(id('src/pwa/daftar.ts', 'fetch(u)')).toEqual(['d5-rangkaian']);
    expect(id('src/pwa/sw.ts', 'fetch(e.request)')).toEqual(['d5-rangkaian']);
  });

  it('D140: tiada regex lookbehind (Safari sebelum 16.4)', () => {
    expect(id('src/a.ts', 'const r = /(?<=[.!?])\\s+/;')).toEqual(['safari-lookbehind']);
    expect(id('src/a.ts', 'new RegExp(`(?<![a-z])x`)')).toEqual(['safari-lookbehind']);
    expect(id('src/a.ts', 'const r = /(?:^|[^a-z])x(?![a-z])/;')).toEqual([]);
    expect(id('src/a.ts', 'const r = /(?<nama>x)/;')).toEqual([]);
  });

  it('melaporkan nombor baris', () => {
    const [l] = semak([{ laluan: 'src/a.css', isi: 'a{}\nb{ backdrop-filter: none }' }]) as Langgar[];
    expect(l?.baris).toBe(2);
  });
});
