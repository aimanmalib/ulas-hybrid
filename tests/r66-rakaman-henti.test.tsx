// R66 (D132, red team 30 Nov): the home button "Watch a recorded run" opens /judge inside the app (R58), so work that is still going for
// the same sample class must stop before the replay. (a) A cloud kit write in flight when the judge opens the recorded run: the late
// cloud answer saves nothing, and the recorded kit and recorded rows stay. Before R66 the late answer replaced the recorded kit and every
// row turned to "Waiting" (reproduced by an independent review). (b) The Kit screen does not count a write the teacher stopped for the
// recorded run as a failed cloud attempt: with no kit it keeps the neutral sentence.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/kit/config', async (asal) => ({
  ...(await asal<typeof import('../src/kit/config')>()),
  firebaseAsas: () => true,
}));

import ms from '../src/i18n/ms.json';
import rakaman from '../data/rakaman/kelas-5-bestari.json';
import { App } from '../src/app/App';
import { binaLaluan } from '../src/app/laluan';
import { PembekalI18n } from '../src/i18n';
import { db } from '../src/kelas/db';
import { muatContoh } from '../src/kelas/repo';
import { batalKit, mulaTulisKit, setKilangUjian } from '../src/kit/kerja';
import { SEBAB_RAKAMAN } from '../src/kit/tulisKit';
import kelasCfg from '../config/kelas.json';
import { setSemulaStatusModel, tetapStatusModel } from '../src/model/status';

const ayat1 = (teks: string) => teks.split('. ')[0] ?? teks;

beforeEach(async () => {
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
  localStorage.clear();
  localStorage.setItem('ulas.bahasa', 'ms');
  window.history.replaceState(null, '', '/');
  setSemulaStatusModel();
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(cleanup);

describe('R66: work for the sample class stops before the recorded run', () => {
  it('(a) a cloud kit answering after /judge leaves the recorded run in place', async () => {
    let jawab!: (v: { teks: string; sumber: 'IN_CLOUD' }) => void;
    const tunggu = new Promise<{ teks: string; sumber: 'IN_CLOUD' }>((r) => (jawab = r));
    const hantar = vi.fn(() => tunggu);
    setKilangUjian(async () => ({ model: 'model-ujian', hantar }));
    render(
      <PembekalI18n>
        <App />
      </PembekalI18n>,
    );
    act(() => tetapStatusModel({ status: 'unavailable', sebab: 'bukan_chrome' }));
    fireEvent.click(await screen.findByRole('button', { name: new RegExp('^' + ms['laman.contoh']) }));
    await screen.findByRole('table', {}, { timeout: 20_000 });
    fireEvent.click(screen.getByRole('link', { name: ms['murid.seterusnya'] }));
    await screen.findByLabelText(ms['konteks.topik']);
    fireEvent.click(screen.getByRole('button', { name: ms['konteks.tulis_kit'] }));
    await waitFor(() => expect(hantar).toHaveBeenCalledTimes(1), { timeout: 20_000 });

    // The judge goes home with the brand link and presses "Watch a recorded run" while the cloud is still writing.
    fireEvent.click(screen.getByRole('link', { name: ms['app.nama'] }));
    fireEvent.click(await screen.findByRole('link', { name: ms['laman.rakaman'] }));
    await waitFor(() => expect(window.location.pathname).toMatch(/\/ulasan$/), { timeout: 30_000 });
    const sebelum = (await screen.findAllByText(ms['ulasan.status.rakaman'], {}, { timeout: 20_000 })).length;
    expect(sebelum).toBeGreaterThan(0);

    // The cloud answers late with a valid kit.
    await act(async () => {
      jawab({ teks: rakaman.kit.teks, sumber: 'IN_CLOUD' });
      await new Promise((r) => setTimeout(r, 300));
    });
    const kelas = await db.kelas.get(rakaman.kelas);
    expect((await db.kit.get(kelas!.kitId!))?.rakaman, 'the recorded kit is still the class kit').toBeDefined();
    expect((await db.kit.toArray()).filter((k) => !k.rakaman), 'no kit saved from the late answer').toHaveLength(0);
    expect(screen.queryAllByText(ms['ulasan.status.rakaman'])).toHaveLength(sebelum);
    expect(screen.queryAllByText(ms['ulasan.status.menunggu'])).toHaveLength(0);
  }, 90_000);

  it('(b) a write stopped for the recorded run is not a failed cloud attempt on the Kit screen', async () => {
    const hantar = vi.fn(() => new Promise<{ teks: string; sumber: 'IN_CLOUD' }>(() => {}));
    setKilangUjian(async () => ({ model: 'model-ujian', hantar }));
    const kelas = await muatContoh(kelasCfg.contoh_ikut_bahasa.ms);
    window.history.replaceState(null, '', binaLaluan('kit', { id: kelas.id }));
    render(
      <PembekalI18n>
        <App />
      </PembekalI18n>,
    );
    act(() => tetapStatusModel({ status: 'unavailable', sebab: 'bukan_chrome' }));
    let hasil!: Promise<unknown>;
    act(() => {
      hasil = mulaTulisKit(kelas.id);
    });
    await waitFor(() => expect(hantar).toHaveBeenCalledTimes(1), { timeout: 20_000 });
    await act(async () => {
      batalKit(kelas.id, SEBAB_RAKAMAN);
      expect(await hasil).toEqual({ status: 'dibatal' });
    });
    expect(await screen.findByText(ayat1(ms['rakaman.tawar.kit_baru']), { exact: false })).toBeTruthy();
    expect(screen.queryByText(ayat1(ms['rakaman.tawar.kit']), { exact: false })).toBeNull();
  }, 60_000);
});
