import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/app/App';
import { PembekalI18n } from '../src/i18n';
import { db } from '../src/kelas/db';
import { appConfig, kelasConfig } from '../src/config';
import ms from '../src/i18n/ms.json';
import { julat } from '../src/kelas/BarisMurid';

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

describe('skrin murid', () => {
  it('Muat kelas contoh: ke /kelas/:id/murid, jadual penuh, amaran kanari dipapar', async () => {
    lukis();
    fireEvent.click(screen.getByRole('button', { name: new RegExp('^' + ms['laman.contoh']) }));
    const jadual = await screen.findByRole('table', {}, { timeout: 5000 });
    const kelas = await db.kelas.toArray();
    expect(kelas).toHaveLength(1);
    expect(window.location.pathname).toBe(`/kelas/${kelas[0]!.id}/murid`);
    const bil = await db.murid.count();
    await waitFor(() => expect(within(jadual).getAllByRole('rowgroup')).toHaveLength(bil + 1));
    expect(screen.getByText(isi(ms['murid.kiraan'], { n: bil, had: appConfig.had_murid_kelas }))).toBeTruthy();
    expect(screen.getAllByText(ms['isu.nota_mykad']).length).toBeGreaterThan(0);
  });

  it('Mula kelas baharu: tampal TSV → pratonton lajur → masukkan → jadual; sunting markah tidak sah = ralat, tidak disimpan', async () => {
    lukis();
    fireEvent.click(screen.getByRole('button', { name: ms['laman.mula'] }));
    const kawasan = await screen.findByLabelText(ms['import.tampal']);
    fireEvent.change(kawasan, { target: { value: 'Nama\tMembaca\tKehadiran\nAli bin Abu\t70\t57/60\nTan Wei Jia\t\t95%' } });
    fireEvent.click(screen.getByRole('button', { name: ms['import.baca'] }));
    expect(screen.getByText(isi(ms['import.dikesan'], { n: 2 }))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: ms['import.masukkan'] }));

    const jadual = await screen.findByRole('table', {}, { timeout: 5000 });
    await waitFor(() => expect(within(jadual).getAllByRole('rowgroup')).toHaveLength(3));
    expect(within(jadual).getByText(isi(ms['isu.markah_kosong'], { komponen: 'Membaca' }))).toBeTruthy();

    const medan = screen.getByLabelText(isi(ms['murid.label_medan'], { medan: 'Membaca', no: 1 }));
    fireEvent.change(medan, { target: { value: 'tujuh' } });
    fireEvent.blur(medan);
    expect(medan.getAttribute('aria-invalid')).toBe('true');
    const ali = (await db.murid.toArray()).find((m) => m.nama === 'Ali bin Abu');
    expect(ali?.markah).toEqual({ MEMBACA: 70 });

    fireEvent.change(medan, { target: { value: '88' } });
    fireEvent.blur(medan);
    await waitFor(async () => expect((await db.murid.get(ali!.id))?.markah).toEqual({ MEMBACA: 88 }));
  });

  it('semakan setiap murid: baris amaran sahaja ditanda, ringkasan boleh diklik ke murid bermasalah pertama', async () => {
    lukis();
    fireEvent.click(screen.getByRole('button', { name: ms['laman.mula'] }));
    const kawasan = await screen.findByLabelText(ms['import.tampal']);
    const tampal = ['Nama\tMembaca\tNota', 'Ali bin Abu\t70\tBaik', 'Siti binti Omar\t80\tTel 012-3456789', 'Tan Wei Jia\t\tRajin'];
    fireEvent.change(kawasan, { target: { value: tampal.join('\n') } });
    fireEvent.click(screen.getByRole('button', { name: ms['import.baca'] }));
    fireEvent.click(screen.getByRole('button', { name: ms['import.masukkan'] }));
    const jadual = await screen.findByRole('table', {}, { timeout: 5000 });
    await waitFor(() => expect(within(jadual).getAllByRole('rowgroup')).toHaveLength(4));

    const kumpulan = within(jadual).getAllByRole('rowgroup').slice(1);
    expect(kumpulan.map((k) => k.getAttribute('data-isu'))).toEqual(['ok', 'amaran', 'ralat']);
    // Semakan = baris sendiri dalam kumpulan murid itu (bukan lajur yang perlu ditatal).
    expect(within(kumpulan[1]!).getAllByRole('row')).toHaveLength(2);
    expect(within(kumpulan[1]!).getByText(ms['isu.nota_telefon'])).toBeTruthy();
    expect(within(kumpulan[0]!).getAllByRole('row')).toHaveLength(1);

    const tatal: Element[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      tatal.push(this);
    };
    fireEvent.click(screen.getByRole('button', { name: isi(ms['murid.kiraan_ralat'], { n: 1 }) }));
    expect(tatal.at(-1)).toBe(kumpulan[2]);
    const medanRalat = screen.getByLabelText(isi(ms['murid.label_medan'], { medan: 'Membaca', no: 3 }));
    expect(document.activeElement).toBe(medanRalat);
    expect(medanRalat.getAttribute('data-isu')).toBe('ralat');
    expect(medanRalat.getAttribute('aria-invalid')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: isi(ms['murid.kiraan_amaran'], { n: 1 }) }));
    expect(tatal.at(-1)).toBe(kumpulan[1]);
    // Amaran nota = fokus medan nota (bukan nama), dan nota ialah textarea supaya nombor yang ditanda kelihatan penuh.
    const medanNota = screen.getByLabelText(isi(ms['murid.label_medan'], { medan: ms['murid.lajur.nota'], no: 2 }));
    expect(document.activeElement).toBe(medanNota);
    expect(medanNota.tagName).toBe('TEXTAREA');
    // Amaran bukan ralat: medan nota ditanda ambar (data-isu="amaran"), tidak memakai penanda/warna ralat.
    expect(medanNota.getAttribute('data-isu')).toBe('amaran');
    expect(medanNota.getAttribute('aria-invalid')).toBeNull();
    expect(medanNota.matches('[data-isu="ralat"], [aria-invalid="true"]')).toBe(false);
    expect(screen.getByLabelText(isi(ms['murid.label_medan'], { medan: ms['murid.lajur.nama'], no: 2 })).getAttribute('aria-invalid')).toBeNull();
  });

  it('julat markah tidak terbalut di tengah (label kad telefon)', () => {
    const teks = julat({ min: 0, maks: 100 });
    expect(teks.replace(/\u2060/g, '')).toBe('0–100');
    expect(teks).toMatch(/^0\u2060–\u2060100$/);
  });

  it('kelas tiada dalam pelayar = mesej jelas', async () => {
    window.history.replaceState(null, '', '/kelas/tiada/murid');
    lukis();
    expect(await screen.findByText(ms['kelas.tiada.tajuk'])).toBeTruthy();
  });
});

describe('skrin konteks', () => {
  it('nilai dari kelas, ubah nada dan topik, simpan ke IndexedDB', async () => {
    lukis();
    fireEvent.click(screen.getByRole('button', { name: new RegExp('^' + ms['laman.contoh']) }));
    await screen.findByRole('table', {}, { timeout: 5000 });
    fireEvent.click(screen.getByRole('link', { name: ms['murid.seterusnya'] }));
    const topik = await screen.findByLabelText(ms['konteks.topik']);
    const asal = (await db.kelas.toArray())[0]!;
    expect((topik as HTMLInputElement).value).toBe(asal.topik);
    const nadaLain = kelasConfig.nada.find((n) => n !== asal.nada)!;
    fireEvent.click(screen.getByLabelText(ms[`konteks.nada.${nadaLain}` as keyof typeof ms]));
    fireEvent.change(topik, { target: { value: '  Puisi  ' } });
    fireEvent.click(screen.getByRole('button', { name: ms['konteks.simpan'] }));
    await screen.findByText(ms['konteks.disimpan']);
    expect(await db.kelas.get(asal.id)).toMatchObject({ nada: nadaLain, topik: 'Puisi' });
  });

  it('komponen min >= maks menyekat simpan', async () => {
    lukis();
    fireEvent.click(screen.getByRole('button', { name: ms['laman.mula'] }));
    await screen.findByLabelText(ms['import.tampal']);
    fireEvent.click(screen.getByRole('link', { name: ms['murid.seterusnya'] }));
    fireEvent.click(await screen.findByRole('button', { name: ms['konteks.komponen_tambah'] }));
    fireEvent.change(screen.getByLabelText(isi(ms['konteks.komponen_min'], { no: 1 })), { target: { value: '100' } });
    expect(screen.getByText(ms['konteks.komponen_tidak_sah'])).toBeTruthy();
    expect((screen.getByRole('button', { name: ms['konteks.simpan'] }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('config kelas ↔ i18n', () => {
  it('setiap nada, bahasa ulasan dan panjang ada teks dalam ms.json', () => {
    for (const n of kelasConfig.nada) expect(ms).toHaveProperty([`konteks.nada.${n}`]);
    for (const b of kelasConfig.bahasa_ulasan) expect(ms).toHaveProperty([`konteks.bahasa.${b}`]);
    for (const p of Object.keys(appConfig.panjang_ulasan)) expect(ms).toHaveProperty([`konteks.panjang.${p}`]);
  });
});
