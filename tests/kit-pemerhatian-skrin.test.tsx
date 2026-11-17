// J11 (D64): ayat pemerhatian dalam bank frasa kit boleh disunting guru; kit lama tanpa medan itu diisi templat dahulu.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { App } from '../src/app/App';
import { PembekalI18n } from '../src/i18n';
import { db } from '../src/kelas/db';
import { kitLalai } from '../src/kit/config';
import { setKilangUjian } from '../src/kit/kerja';
import { kodPemerhatian } from '../src/ulasan/pemerhatian';
import ms from '../src/i18n/ms.json';

beforeEach(async () => {
  window.scrollTo = () => {};
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(cleanup);

it('suntingan satu ayat pemerhatian disimpan ke kit; kod lain kekal (kit lama tanpa medan)', async () => {
  setKilangUjian(async () => null);
  render(
    <PembekalI18n>
      <App />
    </PembekalI18n>,
  );
  fireEvent.click(screen.getByRole('button', { name: new RegExp('^' + ms['laman.contoh']) }));
  await screen.findByRole('table', {}, { timeout: 5000 });
  fireEvent.click(screen.getByRole('link', { name: ms['murid.seterusnya'] }));
  await screen.findByLabelText(ms['konteks.topik']);
  // Kit lama (sebelum J11) dalam IndexedDB: medan pemerhatian dibuang sebaik kit ditulis.
  db.kit.hook('creating', (_k, obj) => void delete (obj as { pemerhatian?: unknown }).pemerhatian);
  fireEvent.click(screen.getByRole('button', { name: ms['konteks.tulis_kit'] }));
  await screen.findByText(ms['kit.sumber.TEMPLAT'], {}, { timeout: 5000 });
  expect((await db.kit.toArray())[0]!.pemerhatian).toBeUndefined();
  const [kod] = kodPemerhatian();
  const medan = screen.getByLabelText(`${ms['kit.pemerhatian']} · ${ms[`pemerhatian.kod.${kod!}` as keyof typeof ms]} · ${ms['app.bahasa.en']}`) as HTMLTextAreaElement;
  expect(medan.value).toBe(kitLalai.pemerhatian[kod!]!.en);
  fireEvent.change(medan, { target: { value: '{nama} disunting guru.' } });
  await act(async () => {
    fireEvent.blur(medan);
  });
  await waitFor(async () => {
    const p = (await db.kit.toArray())[0]!.pemerhatian!;
    expect(p[kod!]).toEqual({ ms: kitLalai.pemerhatian[kod!]!.ms, en: '{nama} disunting guru.' });
    expect(Object.keys(p).sort()).toEqual(kodPemerhatian().sort());
  });
});
