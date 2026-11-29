// R58 (juri J58): the recorded run is reachable in every Gemini Nano state. Home-screen button = tests/laman.test.tsx (R58). Here:
// (b) the Comments screen offers the recorded run when the on-device model is `downloadable` (not downloaded yet), with a sentence that
// does not call it "not available"; (c) the Kit screen's offer is neutral before any cloud attempt ("No kit has been written for this
// class yet") and says "The cloud did not write this kit" only after a failed attempt or when a kit from elsewhere is on screen. EN + BM.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/kit/config', async (asal) => ({
  ...(await asal<typeof import('../src/kit/config')>()),
  firebaseAsas: () => true,
}));

import fixture from './fixtures/rakaman-3-murid.json';
import en from '../src/i18n/en.json';
import ms from '../src/i18n/ms.json';
import { App } from '../src/app/App';
import { binaLaluan } from '../src/app/laluan';
import { PembekalI18n } from '../src/i18n';
import { db } from '../src/kelas/db';
import { muatContoh } from '../src/kelas/repo';
import type { Kit } from '../src/kelas/skema';
import { PanelRakaman } from '../src/rakaman/PanelRakaman';
import { SkemaRakaman } from '../src/rakaman/skema';
import kelasCfg from '../config/kelas.json';
import { setSemulaStatusModel, tetapStatusModel } from '../src/model/status';

const rakaman = SkemaRakaman.parse(fixture);
const cari = async () => rakaman;
const ayat1 = (teks: string) => teks.split('. ')[0] ?? teks;

beforeEach(async () => {
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  setSemulaStatusModel();
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(cleanup);

function panel(bahasa: 'en' | 'ms', p: Partial<Parameters<typeof PanelRakaman>[0]>) {
  localStorage.setItem('ulas.bahasa', bahasa);
  return render(
    <PembekalI18n>
      <PanelRakaman kelasId={rakaman.kelas} tawar tempat="kit" cari={cari} {...p} />
    </PembekalI18n>,
  );
}

describe('R58 (c): Kit screen offer before and after a cloud attempt', () => {
  for (const [bahasa, t] of [
    ['en', en],
    ['ms', ms],
  ] as const) {
    it(`${bahasa}: no kit, no attempt = neutral sentence; failed attempt or non-cloud kit = "the cloud did not write this kit"`, async () => {
      const a = panel(bahasa, {});
      expect(
        await screen.findByText(ayat1(t['rakaman.tawar.kit_baru']), {
          exact: false,
        }),
      ).toBeTruthy();
      expect(screen.queryByText(ayat1(t['rakaman.tawar.kit']), { exact: false })).toBeNull();
      a.unmount();
      const b = panel(bahasa, { cubaGagal: true });
      expect(
        await screen.findByText(ayat1(t['rakaman.tawar.kit']), {
          exact: false,
        }),
      ).toBeTruthy();
      b.unmount();
      panel(bahasa, { kit: { id: 'k', sumber: 'TEMPLAT' } as unknown as Kit });
      expect(
        await screen.findByText(ayat1(t['rakaman.tawar.kit']), {
          exact: false,
        }),
      ).toBeTruthy();
    });

    it(`${bahasa}: Comments screen offer when Gemini Nano is not downloaded yet does not say "not available"`, async () => {
      panel(bahasa, { tempat: 'ulasan', nanoMuat: true });
      expect(
        await screen.findByText(ayat1(t['rakaman.tawar.ulasan_muat']), {
          exact: false,
        }),
      ).toBeTruthy();
      expect(screen.queryByText(ayat1(t['rakaman.tawar.ulasan']), { exact: false })).toBeNull();
    });
  }
});

describe('R58 (b): Comments screen offers the recorded run when the model is downloadable', () => {
  it.each([
    [{ status: 'downloadable' } as const, true],
    [{ status: 'unavailable', sebab: 'bukan_chrome' } as const, true],
    [{ status: 'available' } as const, false],
  ])('%j: offer = %s', async (s, ada) => {
    const kelas = await muatContoh(kelasCfg.contoh_ikut_bahasa.ms);
    window.history.replaceState(null, '', binaLaluan('ulasan', { id: kelas.id }));
    render(
      <PembekalI18n>
        <App />
      </PembekalI18n>,
    );
    await screen.findByRole('heading', { level: 1, name: ms['ulasan.tajuk'] });
    act(() => tetapStatusModel(s));
    if (ada) expect(await screen.findByRole('button', { name: ms['rakaman.main'] })).toBeTruthy();
    else {
      await new Promise((r) => setTimeout(r, 100));
      expect(screen.queryByRole('button', { name: ms['rakaman.main'] })).toBeNull();
    }
  });
});
