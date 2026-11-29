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
import lamanCfg from '../config/laman.json';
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

  it('tiada fail rakaman: tiada butang larian rakaman', async () => {
    rakamanPalsu.tiada = true;
    lukis();
    tetapStatusModel({ status: 'unavailable', sebab: 'perkakasan' });
    await screen.findByText(ms['laman.status.templat'], { exact: false });
    // Tunggu ringkasan kelas contoh dimuat (CTA menyebut bilangan) supaya penegasan tidak menang perlumbaan.
    const cta = await screen.findByRole('button', { name: new RegExp('^' + ms['laman.contoh']) });
    await waitFor(() => expect(cta.textContent).toContain(String(bilanganFail)));
    expect(screen.queryByRole('link', { name: ms['laman.rakaman'] })).toBeNull();
  });

  // R58 (juri J58): "Watch a recorded run" sits beside "Try the sample class" in EVERY Gemini Nano state, not only when Nano is absent,
  // and opens /judge (which plays the recorded run). Exactly one way to the recorded run is shown on the home screen.
  it.each([
    { status: 'menyemak' } as const,
    { status: 'available' } as const,
    { status: 'downloadable' } as const,
    { status: 'downloading', pecahan: 0.42 } as const,
    { status: 'unavailable', sebab: 'bukan_chrome' } as const,
  ])('R58: butang "Tonton larian rakaman" dalam keadaan %j menunjuk ke /judge', async (s) => {
    lukis();
    act(() => tetapStatusModel(s));
    const pautan = await screen.findByRole('link', { name: ms['laman.rakaman'] });
    expect(pautan.getAttribute('href')).toBe('/judge');
    expect(screen.getAllByText(ms['laman.rakaman'])).toHaveLength(1);
    const tindakan = pautan.parentElement!;
    expect(within(tindakan).getByRole('button', { name: new RegExp('^' + ms['laman.contoh']) })).toBeTruthy();
  });
});

describe('keadaanNano', () => {
  it('memetakan status model kepada lencana laman', () => {
    expect(keadaanNano({ status: 'menyemak' })).toBe('menyemak');
    expect(keadaanNano({ status: 'available' })).toBe('available');
    expect(keadaanNano({ status: 'unavailable', sebab: 'telefon' })).toBe('tiada');
  });
});

describe('laman utama J24', () => {
  it('kepala: tanda jenama dari favicon.svg + slogan, di setiap skrin', () => {
    lukis();
    const kepala = screen.getByRole('banner');
    expect(kepala.querySelector('img[src="/favicon.svg"]')).not.toBeNull();
    expect(within(kepala).getByText(ms['app.slogan'])).toBeTruthy();
  });

  it('wira = teks §6.14 (BM setara) + tangkapan produk berbingkai, satu fail terang dan satu gelap setiap tangkapan', () => {
    lukis();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(ms['laman.tajuk']);
    expect(screen.getByText(ms['laman.lede'])).toBeTruthy();
    const wira = screen.getByRole('figure', { name: ms['laman.tangkap.kapsyen'] });
    const imej = [...wira.querySelectorAll('img')].map((i) => i.getAttribute('src'));
    expect(imej).toEqual(['/laman/wira-ms-terang.webp', '/laman/wira-ms-gelap.webp']);
    for (const i of wira.querySelectorAll('img')) {
      expect(i.getAttribute('alt')).toBe(ms['laman.tangkap.alt']);
      expect(Number(i.getAttribute('width')) / Number(i.getAttribute('height'))).toBeCloseTo(
        lamanCfg.aset.potong.wira.w / lamanCfg.aset.potong.wira.h,
      );
    }
  });

  it('R65 (J65): wira di telefon = tangkapan telefon sendiri melalui <picture>, ulasan terbaca (>= 11 px pada iPhone 13)', () => {
    lukis();
    const wira = screen.getByRole('figure', { name: ms['laman.tangkap.kapsyen'] });
    const sumber = [...wira.querySelectorAll('picture > source')];
    expect(sumber.map((s) => s.getAttribute('srcset'))).toEqual(['/laman/wira-telefon-ms-terang.webp', '/laman/wira-telefon-ms-gelap.webp']);
    const tel = lamanCfg.aset.potong['wira-telefon'];
    for (const s of sumber) {
      expect(s.getAttribute('media')).toBe(lamanCfg.aset.media_telefon);
      expect(Number(s.getAttribute('width')) / Number(s.getAttribute('height'))).toBeCloseTo(tel.w / tel.h.ms);
    }
    // Teks ulasan aplikasi 16 px; bingkai wira pada iPhone 13 = 390 - 2 x 16 (padding) - 2 (sempadan) = 356 px.
    const lebarTelefon = Number(lamanCfg.aset.telefon.split('x')[0]);
    expect((16 * (lebarTelefon - 34)) / tel.w).toBeGreaterThanOrEqual(11);
    // Tangkapan desktop = panel ulasan sahaja, bukan skrin penuh (J24 lama: 1280 px CSS = 8 px teks dalam lajur wira).
    expect(lamanCfg.aset.potong.wira.kotak).toEqual(['butiran']);
  });

  it('cara kerja: tiga langkah bertertib, setiap satu bergambar dengan alt; baris angka + rujukan fail ukuran', () => {
    lukis();
    const cara = screen.getByRole('region', { name: ms['laman.cara.tajuk'] });
    const langkah = within(cara).getAllByRole('listitem');
    expect(langkah).toHaveLength(3);
    langkah.forEach((li, i) => {
      expect(within(li).getAllByRole('img', { name: ms[`laman.cara.${i + 1}.alt` as keyof typeof ms] })).toHaveLength(2);
      expect(li.textContent).toContain(ms[`laman.cara.${i + 1}.tajuk` as keyof typeof ms]);
    });
    expect(within(cara).getByText(ms['laman.ukur.baris'])).toBeTruthy();
    // Tiada URL repo awam dalam config = nama fail sebagai teks, bukan pautan mati.
    expect(lamanCfg.pautan_ukuran ? within(cara).getByRole('link', { name: ms['laman.ukur.pautan'] }) : within(cara).getByText(ms['laman.ukur.fail'])).toBeTruthy();
  });

  it('empat jawapan ringkas; pautan video hanya bila config ada URL YouTube', () => {
    lukis();
    for (const n of [1, 2, 3, 4]) expect(screen.getByRole('heading', { level: 2, name: ms[`laman.soal.${n}.tajuk` as keyof typeof ms] })).toBeTruthy();
    expect(screen.queryByRole('link', { name: ms['laman.video'] }) !== null).toBe(lamanCfg.video_youtube !== '');
  });
});
