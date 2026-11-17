// J8: kad murid telefon dilipat (nama + ringkasan) dengan butang Butiran. Penyembunyian medan = CSS (diuji e2e WebKit);
// di sini: ringkasan dari data murid, aria-expanded + data-buka bertukar, medan tetap wujud dalam DOM (desktop penuh).
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { App } from '../src/app/App';
import { PembekalI18n } from '../src/i18n';
import { db } from '../src/kelas/db';
import ms from '../src/i18n/ms.json';

const isi = (teks: string, n: Record<string, string | number>) => teks.replace(/\{(\w+)\}/g, (_, k: string) => String(n[k]));

beforeEach(async () => {
  window.scrollTo = () => {};
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(cleanup);

it('kad murid: ringkasan markah + Butiran membuka/menutup kad', async () => {
  render(
    <PembekalI18n>
      <App />
    </PembekalI18n>,
  );
  fireEvent.click(screen.getByRole('button', { name: new RegExp('^' + ms['laman.contoh']) }));
  await screen.findByRole('table', {}, { timeout: 5000 });
  const kelas = (await db.kelas.toArray())[0]!;
  const murid = (await db.murid.where('kelasId').equals(kelas.id).toArray()).sort((a, b) => a.nama.localeCompare(b.nama, 'ms'));
  const butang = screen.getByRole('button', { name: isi(ms['murid.butiran_label'], { no: 1 }) });
  const kad = butang.closest('tbody')!;
  expect(butang.getAttribute('aria-expanded')).toBe('false');
  expect(kad.hasAttribute('data-buka')).toBe(false);
  const ringkas = butang.previousElementSibling!.textContent!;
  for (const k of kelas.komponen) expect(ringkas).toContain(k.nama);
  expect(murid.some((m) => ringkas.includes(String(Object.values(m.markah)[0])))).toBe(true);
  // Medan markah masih dalam DOM semasa dilipat (CSS sahaja yang menyembunyikannya di telefon).
  expect(within(kad).getAllByRole('textbox').length).toBeGreaterThan(kelas.komponen.length);
  fireEvent.click(butang);
  expect(butang.getAttribute('aria-expanded')).toBe('true');
  expect(kad.hasAttribute('data-buka')).toBe(true);
  fireEvent.click(butang);
  expect(kad.hasAttribute('data-buka')).toBe(false);
});
