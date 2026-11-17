// Skrin Ulasan (P4a, PRD §4.1 skrin 5): jsdom tiada model peranti = mod templat; jana kelas contoh, pandangan murid, sunting disemak semula.
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/app/App';
import { PembekalI18n } from '../src/i18n';
import ms from '../src/i18n/ms.json';
import { db } from '../src/kelas/db';
import { setKilangUjian } from '../src/kit/kerja';
import { setSemulaStatusModel } from '../src/model/status';
import { setKilangPenulisUjian } from '../src/ulasan/baris';

// Kelas contoh dikecilkan ke MURID_UJIAN murid dan had tunggu dinaikkan: 30 murid di jsdom mengambil 7 hingga 10 s pada beban hos tinggi
// (penyemak P4a: 3/5 larian gagal pada had 5 s). Baris gilir diuji tanpa DOM (ulasan-baris.test.ts); kelas penuh dalam e2e kanari.
const MURID_UJIAN = 5;
configure({ asyncUtilTimeout: 15_000 });

const isi = (teks: string, n: Record<string, string | number>) => teks.replace(/\{(\w+)\}/g, (_, k: string) => String(n[k]));

beforeEach(async () => {
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  setSemulaStatusModel();
  setKilangPenulisUjian(async () => null);
  setKilangUjian(async () => null);
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(cleanup);

async function keUlasan() {
  render(
    <PembekalI18n>
      <App />
    </PembekalI18n>,
  );
  fireEvent.click(screen.getByRole('button', { name: new RegExp('^' + ms['laman.contoh']) }));
  await screen.findByRole('table');
  const lebih = (await db.murid.toArray()).slice(MURID_UJIAN).map((m) => m.id);
  await db.murid.bulkDelete(lebih);
  fireEvent.click(screen.getByRole('link', { name: ms['murid.seterusnya'] }));
  await screen.findByLabelText(ms['konteks.topik']);
  fireEvent.click(screen.getByRole('button', { name: ms['konteks.tulis_kit'] }));
  const jana = await screen.findByRole('link', { name: /^Jana ulasan untuk/ });
  fireEvent.click(jana);
  await screen.findByRole('heading', { level: 1, name: ms['ulasan.tajuk'] });
}

describe('skrin Ulasan', { timeout: 60_000 }, () => {
  it('tanpa model peranti: lencana templat dengan sebab, jana semua murid, pandangan murid dengan BM dan EN', async () => {
    await keUlasan();
    expect(await screen.findByText(ms['ulasan.model.bukan_chrome'])).toBeTruthy();
    const n = await db.murid.count();
    expect(n).toBe(MURID_UJIAN);
    fireEvent.click(screen.getByRole('button', { name: isi(ms['ulasan.jana.templat'], { n }) }));
    expect(await screen.findByText(isi(ms['ulasan.kemajuan.siap'], { selesai: n, jumlah: n }))).toBeTruthy();
    expect(await db.ulasan.count()).toBe(n);
    const bm = await screen.findByRole('textbox', { name: ms['ulasan.teks.ms'] });
    const en = screen.getByRole('textbox', { name: ms['ulasan.teks.en'] });
    expect((bm as HTMLTextAreaElement).value.length).toBeGreaterThan(20);
    expect((en as HTMLTextAreaElement).value.length).toBeGreaterThan(20);
    expect(screen.getByRole('button', { name: ms['ulasan.semula.templat'] })).toBeTruthy();
  });

  it('sunting dengan perkataan larangan = bendera ralat dan murid ditanda dalam senarai', async () => {
    await keUlasan();
    const n = await db.murid.count();
    fireEvent.click(await screen.findByRole('button', { name: isi(ms['ulasan.jana.templat'], { n }) }));
    const bm = (await screen.findByRole('textbox', { name: ms['ulasan.teks.ms'] })) as HTMLTextAreaElement;
    fireEvent.change(bm, { target: { value: `${bm.value} Dia malas.` } });
    fireEvent.blur(bm);
    const senarai = within(screen.getByRole('region', { name: isi(ms['ulasan.senarai'], { n }) }));
    await waitFor(() => expect(senarai.getAllByText(ms['ulasan.status.bendera'])).toHaveLength(1));
    expect(screen.getByText(/perkataan larangan "malas"/)).toBeTruthy();
    const u = (await db.ulasan.toArray()).find((x) => x.disunting)!;
    expect(u.bendera[0]).toMatchObject({ kod: 'larangan', tahap: 'ralat' });
    // Regresi J8: senarai bendera pengesah berlabel sendiri, bukan arahan bendera Chrome dengan placeholder mentah.
    const label = screen.getByText(/perkataan larangan "malas"/).closest('ul')!.getAttribute('aria-label')!;
    expect(label).toBe(ms['ulasan.bendera']);
    expect(label).not.toContain('{');
  });
});
