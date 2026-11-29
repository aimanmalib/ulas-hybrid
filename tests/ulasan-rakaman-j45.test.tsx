// J45 (jury round 5, PRAHANTAR §5 J45): after a recorded run is played, the review screen opens on the first pupil whose comment is the
// kept Gemini Nano draft (not on whoever sorts first, which in the shipped recording is a template row with flags), and the
// "write all with template" button is secondary there (one click would replace the recorded drafts). Real data/rakaman/ English class.
// Mutant check: dropping `pertamaRakaman` or the `rakaman` prop in src/ulasan/SkrinUlasan.tsx turns this file red.
import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/app/App';
import { binaLaluan } from '../src/app/laluan';
import { PembekalI18n } from '../src/i18n';
import ms from '../src/i18n/ms.json';
import { db } from '../src/kelas/db';
import { ikutNama } from '../src/kelas/guna';
import { muatContoh } from '../src/kelas/repo';
import { mainRakaman } from '../src/rakaman/main';
import { SkemaRakaman } from '../src/rakaman/skema';

const namaEn = (JSON.parse(readFileSync('config/kelas.json', 'utf8')) as { contoh_ikut_bahasa: { en: string } }).contoh_ikut_bahasa.en;

beforeEach(async () => {
  window.scrollTo = () => {};
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(cleanup);

describe('J45: review screen over a recorded run', () => {
  it('opens on the first kept Nano draft, not on a template row that sorts first; the template button is secondary', async () => {
    const kelas = await muatContoh(namaEn);
    const r = SkemaRakaman.parse(JSON.parse(readFileSync(`data/rakaman/${kelas.id}.json`, 'utf8')));
    const murid = (await db.murid.where('kelasId').equals(kelas.id).toArray()).sort(ikutNama);
    // The shipped recording happens to keep the first pupil's draft; the case J45 fixes (25 Nov recording: Adam, template with two
    // flags, shown first) is rebuilt here by making that one recorded draft unreadable, so the validator rejects it.
    const draf = r.nano.draf.map((d) => (d.muridId === murid[0]!.id ? { ...d, teks: 'not a draft' } : d));
    const h = await mainRakaman(kelas.id, { ...r, nano: { ...r.nano, draf } });
    if (h.status !== 'siap') throw new Error(h.status);
    const rakaman = new Set(h.ulasan.filter((u) => u.rakaman).map((u) => u.muridId));
    expect(rakaman.has(murid[0]!.id)).toBe(false);
    const pertama = murid.find((m) => rakaman.has(m.id))!;
    expect(pertama).toBeDefined();

    window.history.replaceState(null, '', binaLaluan('ulasan', { id: kelas.id }));
    render(
      <PembekalI18n>
        <App />
      </PembekalI18n>,
    );
    await screen.findByRole('link', { name: ms['ulasan.ke_eksport'] }, { timeout: 10_000 });
    const dipilih = (await screen.findAllByRole('button', { pressed: true })).filter((b) => b.closest('ol'));
    expect(dipilih).toHaveLength(1);
    expect(dipilih[0]!.textContent).toContain(pertama.nama);
    // Secondary style: the same class the "Next: export" link carries.
    const templat = screen.getByRole('button', { name: ms['ulasan.semula.templat'] });
    const eksport = screen.getByRole('link', { name: ms['ulasan.ke_eksport'] });
    expect(templat.className).toBe(eksport.className);
  }, 60_000);
});
