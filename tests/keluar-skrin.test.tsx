import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app/App';
import { PembekalI18n } from '../src/i18n';
import { db } from '../src/kelas/db';
import { hantarAwan, pasangPengawalFetch } from '../src/keluar/hantarAwan';
import { binaKitRequest } from '../src/keluar/permintaan';
import ms from '../src/i18n/ms.json';

function lukis() {
  return render(
    <PembekalI18n>
      <App />
    </PembekalI18n>,
  );
}

const isi = (teks: string, n: Record<string, string | number>) => teks.replace(/\{(\w+)\}/g, (_, k: string) => String(n[k]));

beforeEach(async () => {
  window.scrollTo = () => {};
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(cleanup);

async function keKonteks() {
  lukis();
  fireEvent.click(screen.getByRole('button', { name: new RegExp('^' + ms['laman.contoh']) }));
  await screen.findByRole('table', {}, { timeout: 5000 });
  fireEvent.click(screen.getByRole('link', { name: ms['murid.seterusnya'] }));
  return screen.findByLabelText(ms['konteks.topik']);
}

describe('panel Semak apa yang keluar', () => {
  it('payload kelas contoh: lulus, medan murid 0, JSON tanpa nama murid', async () => {
    await keKonteks();
    const butang = screen.getByRole('button', { name: ms['keluar.panel_buka'] });
    expect(butang.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(butang);
    const panel = screen.getByRole('region', { name: ms['keluar.panel_tajuk'] });
    expect(within(panel).getByRole('status').textContent).toBe(ms['keluar.status.sedia']);
    expect(within(panel).getByText(ms['keluar.medan_murid']).nextElementSibling?.textContent).toBe('0');
    const json = within(panel).getByLabelText(ms['keluar.payload']).textContent ?? '';
    const murid = await db.murid.toArray();
    expect(JSON.parse(json).bilangan_murid).toBe(murid.length);
    for (const m of murid) expect(json).not.toContain(m.nama);
  });

  it('nama murid ditaip dalam topik: disekat, dengan apa dan di mana', async () => {
    const topik = await keKonteks();
    const seorang = (await db.murid.toArray()).find((m) => m.nama.includes(' binti '))!;
    const namaDiri = seorang.nama.split(' binti ')[0]!;
    fireEvent.change(topik, { target: { value: `Sajak ${namaDiri}` } });
    fireEvent.click(screen.getByRole('button', { name: ms['keluar.panel_buka'] }));
    const panel = screen.getByRole('region', { name: ms['keluar.panel_tajuk'] });
    expect(within(panel).getByRole('status').textContent).toBe(isi(ms['keluar.status.disekat'], { n: 1 }));
    expect(
      within(panel).getByText(isi(ms['keluar.padanan'], { jenis: ms['keluar.jenis.nama'], nilai: namaDiri, medan: ms['keluar.medan.topik'] })),
    ).toBeTruthy();
  });
});

describe('skrin /keluar', () => {
  it('kosong pada mula; selepas satu permintaan, log + medan murid dihantar 0', async () => {
    window.history.replaceState(null, '', '/keluar');
    lukis();
    expect(await screen.findByText(ms['keluar.log_kosong'])).toBeTruthy();
    for (const m of ['subjek', 'topik', 'taburan', 'bilangan_murid']) expect(screen.getByText(m, { selector: 'code' })).toBeTruthy();
    const konteks = { subjek: 'Sains', tahap: 'Tahun 4', penggal: 'Penggal 2', topik: 'Tumbuhan', nada: 'mesra', bahasa: 'en' as const, panjang: 'pendek' as const, komponen: [] };
    await hantarAwan(binaKitRequest(konteks, []), [], { model: 'model-ujian', hantar: async () => ({ teks: '{}', sumber: 'IN_CLOUD' as const }) });
    expect(await screen.findByText(ms['keluar.log_status.berjaya'])).toBeTruthy();
    expect(screen.getByText(ms['keluar.medan_murid_dihantar']).nextElementSibling?.textContent).toBe('0');
    expect(screen.getByText(ms['keluar.kiraan_permintaan']).nextElementSibling?.textContent).toBe('1');
    expect(screen.getByText('model-ujian')).toBeTruthy();
  });

  it('log kekal merentas muat semula (entri sesi lepas dipapar) dan guru boleh mengosongkannya', async () => {
    // Entri sehari lalu = ditulis sebelum halaman ini dimuat. Kod lama (log sejak muat halaman) tidak memaparkannya.
    const semalam = Date.now() - 86_400_000;
    await db.log_keluar.add({ id: 'lama', masa: semalam, url: 'https://contoh.invalid/x', model: 'model-semalam', saiz: 10, medan_murid: 0, status: 'berjaya', payload: '{}' });
    window.history.replaceState(null, '', '/keluar');
    lukis();
    expect(await screen.findByText('model-semalam')).toBeTruthy();
    expect(screen.getByText(ms['keluar.kiraan_permintaan']).nextElementSibling?.textContent).toBe('1');
    expect(document.querySelector('time')?.getAttribute('dateTime')).toBe(new Date(semalam).toISOString());
    fireEvent.click(screen.getByRole('button', { name: ms['keluar.kosongkan'] }));
    expect(screen.getByText(isi(ms['keluar.kosongkan_soal'], { n: 1 }))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: ms['keluar.kosongkan_batal'] }));
    expect(await db.log_keluar.count()).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: ms['keluar.kosongkan'] }));
    fireEvent.click(screen.getByRole('button', { name: ms['keluar.kosongkan_ya'] }));
    expect(await screen.findByText(ms['keluar.log_kosong'])).toBeTruthy();
    expect(await db.log_keluar.count()).toBe(0);
  });

  it('J6: butang Uji pengawal menyekat rekod kanari, tiada rangkaian, entri log pengawal', async () => {
    const rangkaian = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', rangkaian);
    const tanggal = pasangPengawalFetch();
    try {
      window.history.replaceState(null, '', '/keluar');
      lukis();
      fireEvent.click(await screen.findByRole('button', { name: ms['keluar.pengawal_uji'] }));
      expect(await screen.findByText(ms['keluar.pengawal_hasil.disekat'])).toBeTruthy();
      expect(await screen.findByText(ms['keluar.log_status.pengawal'])).toBeTruthy();
      expect(rangkaian).not.toHaveBeenCalled();
      expect(await db.log_keluar.toArray()).toEqual([expect.objectContaining({ status: 'pengawal', payload: '' })]);
    } finally {
      tanggal();
      vi.unstubAllGlobals();
    }
  });
});
