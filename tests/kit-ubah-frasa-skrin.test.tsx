// J10 (D63): alat "Tulis semula frasa" dalam bank frasa: hanya di bawah medan aktif, baris di kursor, lencana sumber, "Guna ini" menyimpan.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app/App';
import { PembekalI18n } from '../src/i18n';
import { db } from '../src/kelas/db';
import { setKilangUjian } from '../src/kit/kerja';
import { aiConfig, kitConfig } from '../src/kit/config';
import type { HasilUbah } from '../src/kit/ubahFrasa';
import ms from '../src/i18n/ms.json';

const palsu = vi.hoisted(() => ({ ubahFrasa: vi.fn() }));
vi.mock('../src/kit/ubahFrasa', async (asal) => ({ ...(await asal<typeof import('../src/kit/ubahFrasa')>()), ubahFrasa: palsu.ubahFrasa }));

const isi = (teks: string, n: Record<string, string | number>) => teks.replace(/\{(\w+)\}/g, (_, k: string) => String(n[k]));

beforeEach(async () => {
  window.scrollTo = () => {};
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  palsu.ubahFrasa.mockReset();
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(cleanup);

async function bukaKitTemplat() {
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
  fireEvent.click(screen.getByRole('button', { name: ms['konteks.tulis_kit'] }));
  await screen.findByText(ms['kit.sumber.TEMPLAT'], {}, { timeout: 5000 });
}

describe('bank frasa: tulis semula frasa', () => {
  it('alat muncul hanya di bawah medan aktif; baris di kursor ditulis semula; Guna ini menggantikan baris itu dan menyimpan', async () => {
    await bukaKitTemplat();
    expect(screen.queryByRole('group', { name: ms['kit.ubah_frasa.tajuk'] })).toBeNull();
    const band = kitConfig.band[0]!.kod;
    const medan = screen.getByLabelText(`${band} · ${ms['kit.pembuka']} · ${ms['app.bahasa.en']}`) as HTMLTextAreaElement;
    const baris = medan.value.split('\n');
    expect(baris.length).toBeGreaterThan(1);
    fireEvent.focus(medan);
    medan.setSelectionRange(baris[0]!.length + 2, baris[0]!.length + 2);
    fireEvent.select(medan);
    const alat = await screen.findByRole('group', { name: ms['kit.ubah_frasa.tajuk'] });
    expect(alat.textContent).toContain(isi(ms['kit.ubah_frasa.baris'], { n: 2 }));
    expect(screen.getAllByRole('group', { name: ms['kit.ubah_frasa.tajuk'] })).toHaveLength(1);

    const baru = `${kitConfig.pemegang_nama} shines when reading aloud.`;
    let lepas: (h: HasilUbah) => void = () => {};
    palsu.ubahFrasa.mockImplementation(() => new Promise<HasilUbah>((r) => (lepas = r)));
    fireEvent.click(screen.getByRole('button', { name: ms['kit.ubah_frasa.gaya.warmer'] }));
    expect(await screen.findByText(ms['kit.ubah_frasa.menulis'])).toBeTruthy();
    // ubahFrasa dipanggil selepas nama murid dibaca dari IndexedDB (async), bukan serta-merta selepas klik.
    await waitFor(() => expect(palsu.ubahFrasa).toHaveBeenCalledTimes(1));
    const [frasa, gaya, bahasa, konteks] = palsu.ubahFrasa.mock.calls[0]!;
    expect([frasa, gaya, bahasa]).toEqual([baris[1]!.trim(), 'warmer', 'en']);
    // Gerbang menerima nama murid kelas ini (untuk menyekat), bukan payload.
    expect((konteks as { senaraiNama: string[] }).senaraiNama.length).toBe(await db.murid.count());

    await act(async () => lepas({ status: 'siap', teks: baru, sumber: 'ON_DEVICE', model: aiConfig.ubah_frasa.model_peranti }));
    expect(screen.getByText(isi(ms['kit.ubah_frasa.sumber.ON_DEVICE'], { model: aiConfig.ubah_frasa.model_peranti })).getAttribute('data-sumber')).toBe('ON_DEVICE');
    fireEvent.click(screen.getByRole('button', { name: ms['kit.ubah_frasa.guna'] }));
    expect(medan.value.split('\n')).toEqual([baris[0], baru, ...baris.slice(2)]);
    await waitFor(async () => {
      const kit = (await db.kit.toArray())[0]!;
      expect(kit.frasa[band]!.pembuka.en[1]).toBe(baru);
    });
  });

  it('jawapan ditolak pengesah: sebab dipapar dengan lencana awan, frasa tidak berubah; medan larangan tiada alat', async () => {
    await bukaKitTemplat();
    const band = kitConfig.band[0]!.kod;
    const medan = screen.getByLabelText(`${band} · ${ms['kit.pembuka']} · ${ms['app.bahasa.ms']}`) as HTMLTextAreaElement;
    const asal = medan.value;
    palsu.ubahFrasa.mockResolvedValue({ status: 'ditolak', sebab: 'pemegang', sumber: 'IN_CLOUD', model: 'model-ujian' } satisfies HasilUbah);
    fireEvent.focus(medan);
    fireEvent.click(await screen.findByRole('button', { name: ms['kit.ubah_frasa.gaya.simpler'] }));
    expect(await screen.findByText(isi(ms['kit.ubah_frasa.sebab.pemegang'], { nama: kitConfig.pemegang_nama }))).toBeTruthy();
    expect(screen.getByText(isi(ms['kit.ubah_frasa.sumber.IN_CLOUD'], { model: 'model-ujian' }))).toBeTruthy();
    expect(palsu.ubahFrasa).toHaveBeenLastCalledWith(expect.any(String), 'simpler', 'ms', expect.anything());
    expect(medan.value).toBe(asal);

    fireEvent.focus(screen.getByLabelText(ms['kit.larangan_nota']));
    await waitFor(() => expect(screen.queryByRole('group', { name: ms['kit.ubah_frasa.tajuk'] })).toBeNull());
  });
});
