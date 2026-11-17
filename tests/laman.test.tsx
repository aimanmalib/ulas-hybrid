// Laman utama J8 (PRD §4.1 skrin 1, §4.7): ayat janji, status Nano langsung, CTA kelas contoh dengan bilangan dari fail,
// rajah dua lajur dengan SATU anak panah berlabel, privasi tiga baris + pautan.
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

vi.mock('../src/kit/config', async (asal) => ({ ...(await asal<typeof import('../src/kit/config')>()), firebaseAsas: () => true }));
// Rakaman J3h kini wujud dalam `data/rakaman/`; ujian "tiada fail rakaman" memaksa ketiadaannya di sini, bukan bergantung pada
// ringkasan kelas belum dimuat ketika ia menegaskan (perlumbaan yang gagal di pelari Depot yang lebih pantas, 17 Nov).
const rakamanPalsu = vi.hoisted(() => ({ tiada: false }));
vi.mock('../src/kelas/infoContoh', async (asal) => {
  const m = await asal<typeof import('../src/kelas/infoContoh')>();
  return { infoContoh: async (nama: string) => ({ ...(await m.infoContoh(nama)), ...(rakamanPalsu.tiada ? { rakaman: false } : {}) }) };
});

import { App } from '../src/app/App';
import { keadaanNano } from '../src/app/skrin/StatusNano';
import { PembekalI18n } from '../src/i18n';
import ms from '../src/i18n/ms.json';
import kelasCfg from '../config/kelas.json';
import { setSemulaStatusModel, tetapStatusModel } from '../src/model/status';

const isi = (teks: string, n: Record<string, string | number>) => teks.replace(/\{(\w+)\}/g, (_, k: string) => String(n[k]));
const bilanganFail = (JSON.parse(readFileSync(`data/contoh/${kelasCfg.contoh_ikut_bahasa.ms}.json`, 'utf8')) as { murid: unknown[] }).murid.length;

function lukis() {
  return render(
    <PembekalI18n>
      <App />
    </PembekalI18n>,
  );
}

beforeEach(() => {
  window.scrollTo = () => {};
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  setSemulaStatusModel();
  rakamanPalsu.tiada = false;
});
afterEach(cleanup);

describe('laman utama J8', () => {
  it('CTA kelas contoh menyebut bilangan murid dari fail contoh, bukan nombor tertanam', async () => {
    lukis();
    const nama = `${ms['laman.contoh']} ${isi(ms['laman.contoh_bilangan'], { n: bilanganFail })}`;
    const butang = await screen.findByRole('button', { name: new RegExp('^' + ms['laman.contoh']) });
    await waitFor(() => expect(butang.textContent?.replace(/\s+/g, ' ')).toBe(nama));
  });

  it('rajah: dua lajur (komputer ini, awan) dan satu label anak panah', () => {
    lukis();
    const rajah = screen.getByRole('figure', { name: ms['laman.rajah.tajuk'] });
    expect(within(rajah).getByRole('region', { name: ms['laman.rajah.komputer'] })).toBeTruthy();
    expect(within(rajah).getByRole('region', { name: ms['laman.rajah.awan'] })).toBeTruthy();
    expect(within(rajah).getAllByText(ms['laman.rajah.panah'])).toHaveLength(1);
  });

  it('privasi: tiga baris + pautan Apa yang keluar dan Had', () => {
    lukis();
    const privasi = screen.getByRole('region', { name: ms['laman.privasi.tajuk'] });
    expect(privasi.querySelectorAll('li')).toHaveLength(3);
    expect(within(privasi).getByRole('link', { name: ms['laman.pautan.keluar'] }).getAttribute('href')).toBe('/keluar');
    expect(within(privasi).getByRole('link', { name: ms['laman.pautan.had'] }).getAttribute('href')).toBe('/had');
  });

  it.each([
    [{ status: 'available' } as const, 'laman.status.available'],
    [{ status: 'downloadable' } as const, 'laman.status.downloadable'],
    [{ status: 'downloading', pecahan: 0.42 } as const, 'laman.status.downloading'],
    [{ status: 'unavailable', sebab: 'bukan_chrome' } as const, 'laman.status.tiada'],
  ])('lencana status langsung %j', async (s, kunci) => {
    lukis();
    await screen.findByText(ms['laman.status.tiada']);
    act(() => tetapStatusModel(s));
    const status = await screen.findByRole('region', { name: ms['laman.status.label'] });
    const teks = isi(ms[kunci as keyof typeof ms], { n: 5, p: 42 }).replace(/\d+ minit/, '');
    expect(within(status).getByRole('status').textContent).toContain(teks.split(',')[0]);
    expect(status.getAttribute('data-keadaan')).toBe(keadaanNano(s));
    expect(within(status).queryByText(ms['laman.status.templat'], { exact: false }) !== null).toBe(kunci === 'laman.status.tiada');
  });

  it('tiada fail rakaman: status "tiada" tidak menawarkan larian rakaman', async () => {
    rakamanPalsu.tiada = true;
    lukis();
    tetapStatusModel({ status: 'unavailable', sebab: 'perkakasan' });
    await screen.findByText(ms['laman.status.templat'], { exact: false });
    // Tunggu ringkasan kelas contoh dimuat (CTA menyebut bilangan) supaya penegasan tidak menang perlumbaan.
    const cta = await screen.findByRole('button', { name: new RegExp('^' + ms['laman.contoh']) });
    await waitFor(() => expect(cta.textContent).toContain(String(bilanganFail)));
    expect(screen.queryByRole('button', { name: ms['laman.status.rakaman'] })).toBeNull();
  });

  it('ada fail rakaman kelas contoh: status "tiada" menawarkan larian rakaman', async () => {
    lukis();
    tetapStatusModel({ status: 'unavailable', sebab: 'perkakasan' });
    expect(await screen.findByRole('button', { name: ms['laman.status.rakaman'] })).toBeTruthy();
  });
});

describe('keadaanNano', () => {
  it('memetakan status model kepada lencana laman', () => {
    expect(keadaanNano({ status: 'menyemak' })).toBe('menyemak');
    expect(keadaanNano({ status: 'available' })).toBe('available');
    expect(keadaanNano({ status: 'unavailable', sebab: 'telefon' })).toBe('tiada');
  });
});
