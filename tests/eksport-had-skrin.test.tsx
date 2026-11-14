// Skrin Eksport dan Had (P5): salin semua menulis TSV, CSV dimuat turun sebagai Blob ber-BOM, cetak; Had memapar setiap bahagian config.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import had from '../config/had.json';
import { App } from '../src/app/App';
import { perenggan } from '../src/app/skrin/SkrinHad';
import { PembekalI18n } from '../src/i18n';
import ms from '../src/i18n/ms.json';
import en from '../src/i18n/en.json';
import { db } from '../src/kelas/db';
import type { Kelas, Murid, Ulasan } from '../src/kelas/skema';
import { setSemulaStatusModel } from '../src/model/status';

const kelas: Kelas = {
  id: 'k1', nama: 'Kelas Ujian', subjek: 'Sains', tahap: 'Tahun 4', penggal: 'Penggal 1', topik: '', nada: 'mesra', bahasa: 'both',
  panjang: 'pendek', komponen: [{ kod: 'A', nama: 'Amali', min: 0, maks: 100 }], kitId: 'kit1', dicipta: 1, dikemaskini: 1,
};
const murid: Murid[] = ['Aina', 'Badrul', 'Chandra'].map((nama, i) => ({ id: `m${i}`, kelasId: 'k1', nama, markah: { A: 80 }, kehadiran: null, nota: '' }));
const ulasan: Ulasan[] = murid.slice(0, 2).map((m) => ({
  id: `u${m.id}`, kelasId: 'k1', muridId: m.id, kitId: 'kit1', sumber: 'TEMPLAT', pilihan: { band: 'TP5', kekuatan: [], langkah: 'A', kehadiran: null },
  teks: { ms: `${m.nama} rajin.`, en: `${m.nama} works hard.` }, bendera: [], disunting: false, masa_ms: 1,
}));

function buka(laluan: string) {
  window.history.replaceState(null, '', laluan);
  render(
    <PembekalI18n>
      <App />
    </PembekalI18n>,
  );
}

beforeEach(async () => {
  localStorage.clear();
  setSemulaStatusModel();
  await Promise.all(db.tables.map((t) => t.clear()));
  await db.kelas.add(kelas);
  await db.murid.bulkAdd(murid);
  await db.kit.add({ id: 'kit1', kelasId: 'k1', sumber: 'TEMPLAT', model: 'templat', dicipta: 1, band: [{ kod: 'TP5', label_ms: 'TP 5', label_en: 'Level 5', julat: [70, 84] }], frasa: {}, larangan: [], gaya: { orang: 'ketiga', nama: 'pertama' } });
  await db.ulasan.bulkAdd(ulasan);
});
afterEach(cleanup);

describe('skrin Eksport', () => {
  it('pratonton semua murid; salin semua = TSV; salin satu; CSV ber-BOM; cetak', async () => {
    const tulis = vi.fn<(s: string) => Promise<void>>(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: tulis }, configurable: true });
    const blob: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => (blob.push(b), 'blob:ujian'));
    URL.revokeObjectURL = vi.fn();
    const klik = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const cetak = vi.spyOn(window, 'print').mockImplementation(() => {});
    buka('/kelas/k1/eksport');

    const jadual = await screen.findByRole('table');
    expect(within(jadual).getAllByRole('row')).toHaveLength(4);
    expect(within(jadual).getByText(ms['eksport.belum'])).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: ms['eksport.salin_semua'] }));
    await vi.waitFor(() => expect(tulis).toHaveBeenCalledTimes(1));
    const tsv = tulis.mock.calls[0]![0];
    expect(tsv.split('\n')).toHaveLength(4);
    expect(tsv.split('\n')[1]).toContain('Aina\tTP 5\tAina rajin.\tAina works hard.');

    fireEvent.click(screen.getByRole('button', { name: ms['eksport.salin_satu_label'].replace('{nama}', 'Badrul') }));
    await vi.waitFor(() => expect(tulis).toHaveBeenLastCalledWith('Badrul rajin.\n\nBadrul works hard.'));
    expect(await screen.findByText(ms['eksport.salin_satu_siap'])).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: ms['eksport.csv'] }));
    expect(klik).toHaveBeenCalledTimes(1);
    const bait = new Uint8Array(await blob[0]!.arrayBuffer());
    expect([...bait.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);

    fireEvent.click(screen.getByRole('button', { name: ms['eksport.cetak'] }));
    expect(cetak).toHaveBeenCalledTimes(1);
  });

  it('tiada ulasan: mesej dan pautan ke skrin Ulasan, tiada butang eksport', async () => {
    await db.ulasan.clear();
    buka('/kelas/k1/eksport');
    expect(await screen.findByText(ms['eksport.kosong'])).toBeTruthy();
    expect(screen.queryByRole('button', { name: ms['eksport.csv'] })).toBeNull();
  });
});

describe('skrin Had', () => {
  it('setiap bahagian config ada tajuk dan sekurang-kurangnya satu perenggan dalam BM dan EN, dan dipapar', async () => {
    buka('/had');
    await screen.findByRole('heading', { level: 1, name: ms['had.tajuk'] });
    for (const id of had.bahagian) {
      const tajuk = `had.${id}.tajuk`;
      expect(ms[tajuk as keyof typeof ms], tajuk).toBeTruthy();
      expect(en[tajuk as keyof typeof en], tajuk).toBeTruthy();
      expect(perenggan(id).length, id).toBeGreaterThan(0);
      expect(screen.getByRole('heading', { level: 2, name: ms[tajuk as keyof typeof ms] })).toBeTruthy();
    }
    expect(screen.getByText(ms['ulasan.model.bukan_chrome'])).toBeTruthy();
  });
});
