// @vitest-environment node
// P5h (PRD §2.2 Lighthouse prestasi ≥ 90): bundle awal = graf import STATIK dari src/main.tsx. Ia tidak boleh mencapai Dexie, Firebase
// atau modul skrin selain Laman; skrin lain dimuat dengan React.lazy dan data kelas dengan import() dinamik. Merah atas kod sebelum P5h
// (App.tsx mengimport semua skrin terus, Laman mengimport kelas/repo → Dexie, StatusNano mengimport SkrinUlasan).
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const akar = resolve(__dirname, '../..');
const DILARANG_PAKEJ = ['dexie', 'firebase/app', 'firebase/ai', 'firebase/app-check'];
const DILARANG_MODUL = [
  'src/kelas/SkrinMurid.tsx',
  'src/kelas/SkrinKonteks.tsx',
  'src/kelas/db.ts',
  'src/kit/SkrinKit.tsx',
  'src/ulasan/SkrinUlasan.tsx',
  'src/eksport/SkrinEksport.tsx',
  'src/keluar/SkrinKeluar.tsx',
  'src/app/skrin/SkrinHad.tsx',
];

/** Import statik sahaja (`import … from 'x'`, `import 'x'`, `export … from 'x'`); `import('x')` dinamik dan `import type` diabaikan. */
function importStatik(teks: string): string[] {
  const keluar: string[] = [];
  const corak = /^\s*(?:import|export)\s+(?!type\s)(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/gm;
  for (let m = corak.exec(teks); m; m = corak.exec(teks)) keluar.push(m[1]!);
  return keluar;
}

function selesai(dari: string, spes: string): string | null {
  if (!spes.startsWith('.')) return null;
  const asas = join(dirname(dari), spes);
  return [asas, `${asas}.ts`, `${asas}.tsx`, join(asas, 'index.ts'), join(asas, 'index.tsx')].find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

function graf(masuk: string) {
  const modul = new Set<string>();
  const pakej = new Set<string>();
  const baris = [masuk];
  while (baris.length) {
    const f = baris.pop()!;
    if (modul.has(f)) continue;
    modul.add(f);
    if (!/\.(ts|tsx)$/.test(f)) continue;
    for (const s of importStatik(readFileSync(f, 'utf8'))) {
      const r = selesai(f, s);
      if (r) baris.push(r);
      else if (!s.startsWith('.')) pakej.add(s);
    }
  }
  return { modul: [...modul].map((m) => m.slice(akar.length + 1)), pakej: [...pakej] };
}

describe('bundle awal laman utama (P5h)', () => {
  const g = graf(join(akar, 'src/main.tsx'));

  it('graf statik sampai ke Laman (kawalan: penghurai berfungsi)', () => {
    expect(g.modul).toContain('src/app/skrin/Laman.tsx');
    expect(g.modul).toContain('src/app/skrin/StatusNano.tsx');
    expect(g.pakej).toContain('react');
  });

  it('tiada Dexie atau Firebase dalam import statik', () => {
    expect(g.pakej.filter((p) => DILARANG_PAKEJ.includes(p))).toEqual([]);
  });

  it('tiada skrin selain Laman dalam import statik', () => {
    expect(g.modul.filter((m) => DILARANG_MODUL.includes(m))).toEqual([]);
  });

  it('ringkasan laman (import dinamik pertama selepas lukisan) juga tanpa Dexie dan tanpa skema rakaman penuh', () => {
    const r = graf(join(akar, 'src/kelas/infoContoh.ts'));
    expect(r.pakej).not.toContain('dexie');
    expect(r.modul.filter((m) => m === 'src/kelas/db.ts' || m === 'src/rakaman/skema.ts')).toEqual([]);
  });
});
