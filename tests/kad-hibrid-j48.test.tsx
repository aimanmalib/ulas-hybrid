// J48 (D116): the "Where this class was written" card. Counts come from the stored kit and the comments of the current kit only; the
// place shown is where each step ran (kit `sumber`, comment `sumber`), not the requested mode. Replayed on the real recorded run of the
// English sample class, the card on the Comments and Export screens says what the run did: recorded cloud kit, Gemini Nano notes and
// drafts, and the template rows the validator built. Mutant check: counting comments of every kit, or showing the requested mode as the
// place, turns this file red.
import { readFileSync } from 'node:fs';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/app/App';
import { binaLaluan } from '../src/app/laluan';
import { PembekalI18n } from '../src/i18n';
import ms from '../src/i18n/ms.json';
import { db } from '../src/kelas/db';
import { muatContoh } from '../src/kelas/repo';
import type { Kit, Murid, Ulasan } from '../src/kelas/skema';
import { tarikhRakaman } from '../src/rakaman/label';
import { mainRakaman } from '../src/rakaman/main';
import { SkemaRakaman } from '../src/rakaman/skema';
import { ringkasHibrid } from '../src/ulasan/KadHibrid';

const isi = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k]));
const namaEn = (JSON.parse(readFileSync('config/kelas.json', 'utf8')) as { contoh_ikut_bahasa: { en: string } }).contoh_ikut_bahasa.en;

const kit = (sumber: Kit['sumber'], id = 'k1'): Kit => ({ id, kelasId: 'c', sumber, model: sumber === 'TEMPLAT' ? 'templat' : 'gemini-3.5-flash-lite' }) as Kit;
const murid = (id: string, nota = ''): Murid => ({ id, kelasId: 'c', nama: id, nota }) as Murid;
const ulasan = (muridId: string, sumber: Ulasan['sumber'], kitId = 'k1', pemerhatian?: string[]): Ulasan =>
  ({ id: `${muridId}-${kitId}`, kelasId: 'c', muridId, kitId, sumber, pilihan: { band: 'TP3', kekuatan: [], langkah: '', kehadiran: null, ...(pemerhatian ? { pemerhatian } : {}) } }) as unknown as Ulasan;

describe('J48: ringkasHibrid', () => {
  it('counts only the current kit; place = where it ran', () => {
    const m = [murid('a', 'quiet'), murid('b', 'writes well'), murid('c')];
    const u = [ulasan('a', 'ON_DEVICE', 'k1', ['needs_confidence']), ulasan('b', 'TEMPLAT', 'k1', []), ulasan('c', 'ON_DEVICE', 'lama')];
    expect(ringkasHibrid(kit('IN_CLOUD'), m, u)).toEqual({
      kit: { tempat: 'awan', sumber: 'IN_CLOUD', model: 'gemini-3.5-flash-lite' },
      nota: { ada: 2, dibaca: 1 },
      ulasan: { jumlah: 2, peranti: 1, templat: 1 },
    });
  });

  it('a template kit and template comments show no cloud and no device', () => {
    const r = ringkasHibrid(kit('TEMPLAT'), [murid('a', 'x')], [ulasan('a', 'TEMPLAT')]);
    expect(r.kit.tempat).toBe('templat');
    expect(r.ulasan).toEqual({ jumlah: 1, peranti: 0, templat: 1 });
    expect(ringkasHibrid(kit('ON_DEVICE'), [], []).kit.tempat).toBe('peranti');
  });
});

beforeEach(async () => {
  window.scrollTo = () => {};
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(cleanup);

describe('J48: the card over the recorded run (English sample class)', () => {
  it('Comments and Export screens show the recorded kit, the notes read and the drafts kept, with the mode codes', async () => {
    const kelas = await muatContoh(namaEn);
    const r = SkemaRakaman.parse(JSON.parse(readFileSync(`data/rakaman/${kelas.id}.json`, 'utf8')));
    const h = await mainRakaman(kelas.id, r);
    if (h.status !== 'siap') throw new Error(h.status);
    const m = await db.murid.where('kelasId').equals(kelas.id).toArray();
    const ringkas = ringkasHibrid(h.kit, m, h.ulasan);
    const kekal = h.ulasan.filter((u) => u.sumber === 'ON_DEVICE').length;
    expect(ringkas.ulasan).toMatchObject({ jumlah: h.ulasan.length, peranti: kekal, templat: h.ulasan.length - kekal });
    expect(r.tarikh_kit).toBeTruthy();
    expect(ringkas.kit).toMatchObject({ tempat: 'awan', rakaman: r.tarikh_kit });
    expect(ringkas.nota.dibaca).toBeGreaterThan(0);

    for (const skrin of ['ulasan', 'eksport'] as const) {
      cleanup();
      window.history.replaceState(null, '', binaLaluan(skrin, { id: kelas.id }));
      render(
        <PembekalI18n>
          <App />
        </PembekalI18n>,
      );
      const kad = within(await screen.findByRole('region', { name: ms['hibrid.tajuk'] }, { timeout: 10_000 }));
      expect(kad.getByText(isi(ms['hibrid.kit.rakaman'], { tarikh: tarikhRakaman(r.tarikh_kit!, 'ms') }))).toBeTruthy();
      expect(kad.getByText(isi(ms['hibrid.ulasan.peranti'], { n: kekal, m: h.ulasan.length - kekal }))).toBeTruthy();
      expect(kad.getByText(isi(ms['hibrid.nota.dibaca'], { n: ringkas.nota.dibaca, m: ringkas.nota.ada }))).toBeTruthy();
      expect(kad.getAllByText(ms['hibrid.mod.peranti'])).toHaveLength(2);
      expect(kad.getByText(ms['hibrid.mod.kit'])).toBeTruthy();
      expect(kad.getByRole('link', { name: ms['hibrid.pautan_keluar'] })).toBeTruthy();
    }
  }, 60_000);
});
