// Skrin Kit (P3a, PRD §4.1 skrin 3 dan 4): "Tulis kit" dari Konteks, lencana sumber, sebab templat, suntingan bank frasa.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app/App';
import { PembekalI18n } from '../src/i18n';
import { db } from '../src/kelas/db';
import type { JawapanAwan } from '../src/keluar/hantarAwan';
import { setKilangUjian } from '../src/kit/kerja';
import { kitConfig } from '../src/kit/config';
import ms from '../src/i18n/ms.json';
import { tarikhRakaman } from '../src/rakaman/label';

const isi = (teks: string, n: Record<string, string | number>) => teks.replace(/\{(\w+)\}/g, (_, k: string) => String(n[k]));

beforeEach(async () => {
  window.scrollTo = () => {};
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(cleanup);

async function tulisDariKonteks() {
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
  await screen.findByRole('heading', { level: 1, name: ms['kit.tajuk'] });
}

describe('skrin Kit', () => {
  it('awan dipalsukan: Tulis kit dari Konteks → kit Awan, butang jana ulasan dengan bilangan murid, satu permintaan', async () => {
    const band = kitConfig.band[0]!.kod;
    const jawapan: JawapanAwan = {
      teks: JSON.stringify({
        frasa: [{ band, pembuka: { ms: ['{nama} ayat awan.'], en: ['{nama} cloud line.'] }, kekuatan: [], langkah: [], kehadiran: { baik: { ms: 'b', en: 'b' }, sederhana: { ms: 's', en: 's' }, rendah: { ms: 'r', en: 'r' } } }],
        larangan: [],
      }),
      sumber: 'IN_CLOUD',
    };
    const hantar = vi.fn(async () => jawapan);
    setKilangUjian(async () => ({ model: 'model-ujian', hantar }));
    await tulisDariKonteks();
    expect(await screen.findByText(ms['kit.sumber.IN_CLOUD'], {}, { timeout: 5000 })).toBeTruthy();
    expect(hantar).toHaveBeenCalledTimes(1);
    const bilangan = await db.murid.count();
    expect(screen.getByRole('link', { name: isi(ms['kit.jana_ulasan'], { n: bilangan }) })).toBeTruthy();
    const pembuka = screen.getByLabelText(`${band} · ${ms['kit.pembuka']} · ${ms['app.bahasa.ms']}`) as HTMLTextAreaElement;
    expect(pembuka.value).toBe('{nama} ayat awan.');

    // Suntingan guru disimpan ke kit cache bila keluar dari medan.
    fireEvent.change(pembuka, { target: { value: '{nama} disunting.\n\n{nama} kedua.' } });
    await act(async () => {
      fireEvent.blur(pembuka);
    });
    await waitFor(async () => {
      const kit = (await db.kit.toArray())[0]!;
      expect(kit.frasa[band]!.pembuka.ms).toEqual(['{nama} disunting.', '{nama} kedua.']);
    });

    // Tulis semula serta-merta = had kadar, tiada permintaan kedua.
    fireEvent.click(screen.getByRole('button', { name: ms['kit.tulis_semula'] }));
    expect(await screen.findByText(/^Tunggu \d+ saat/)).toBeTruthy();
    expect(hantar).toHaveBeenCalledTimes(1);
  });

  it('awan belum dipasang: kit Templat dengan sebab yang jelas', async () => {
    setKilangUjian(async () => null);
    await tulisDariKonteks();
    expect(await screen.findByText(ms['kit.sumber.TEMPLAT'], {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText(ms['kit.sebab.tiada_awan'])).toBeTruthy();
    expect(screen.getAllByRole('group').length).toBeGreaterThan(kitConfig.band.length);
  });

  it('D71: kit rakaman memapar tarikh rakaman di baris Ditulis, bukan masa main semula', async () => {
    setKilangUjian(async () => null);
    await tulisDariKonteks();
    await screen.findByText(ms['kit.sumber.TEMPLAT'], {}, { timeout: 5000 });
    const kit = (await db.kit.toArray())[0]!;
    await act(async () => {
      await db.kit.update(kit.id, { sumber: 'IN_CLOUD', rakaman: { tarikh: '2026-11-17', prompt_sama: true } });
    });
    const dd = () => screen.getByText(ms['kit.dicipta'], { selector: 'dt' }).nextElementSibling?.textContent;
    await waitFor(() => expect(dd()).toBe(tarikhRakaman('2026-11-17', 'ms')));
  });

  // J31 (PRAHANTAR §5 J31 (b)): HTTP 500/503/429 semasa mencuba semula = "tahap percuma Gemini sibuk", larian rakaman kekal ditawarkan.
  it('J31: 500 → mesej sibuk + butang rakaman kelihatan; memilih rakaman menghentikan awan dan jawapan awan lewat tidak menindihnya', async () => {
    const ralat500 = Object.assign(new Error('[500 ] This model is currently experiencing high demand'), { customErrorData: { status: 500 } });
    let lepas: (j: JawapanAwan) => void = () => {};
    const hantar = vi
      .fn<(json: string, isyarat?: AbortSignal) => Promise<JawapanAwan>>()
      .mockRejectedValueOnce(ralat500)
      .mockImplementation(() => new Promise<JawapanAwan>((r) => (lepas = r)));
    // J32: two models, so the next attempt exists whatever `cuba_semula` the owner sets (0 = next model, 1 = same model again).
    setKilangUjian(async () => [{ model: 'model-sibuk', hantar }, { model: 'model-dua', hantar }]);
    await tulisDariKonteks();
    expect(await screen.findByText(ms['kit.sibuk.500'], {}, { timeout: 5000 })).toBeTruthy();
    const butang = await screen.findByRole('button', { name: ms['rakaman.main'] }, { timeout: 5000 }); // butang datang dari muatan rakaman tak segerak (CI perlahan)
    expect(screen.queryByText(ms['kit.sebab.app_check'])).toBeNull();
    await act(async () => {
      fireEvent.click(butang);
    });
    await waitFor(async () => expect((await db.kit.toArray())[0]?.rakaman).toBeTruthy(), { timeout: 5000 });
    // Larian rakaman membawa guru ke skrin ulasan; tunggu di sini supaya navigasinya tidak bocor ke ujian seterusnya.
    await waitFor(() => expect(window.location.pathname).not.toMatch(/kit/), { timeout: 5000 });
    await act(async () => lepas({ teks: '{"x":1}', sumber: 'IN_CLOUD' }));
    await new Promise((r) => setTimeout(r, 50));
    const kit = await db.kit.toArray();
    expect(kit).toHaveLength(1);
    expect(kit[0]!.rakaman).toBeTruthy();
  });

  it('J31: 500 lalu 403 → mesej sibuk semasa mencuba, kemudian mesej App Check sahaja', async () => {
    const ralat = (status: number, teks: string) => Object.assign(new Error(`[${status} ] ${teks}`), { customErrorData: { status } });
    let tolak403: (e: Error) => void = () => {};
    const hantar = vi
      .fn<(json: string, isyarat?: AbortSignal) => Promise<JawapanAwan>>()
      .mockRejectedValueOnce(ralat(500, 'high demand'))
      .mockImplementation(() => new Promise<JawapanAwan>((_, t) => (tolak403 = t)));
    // J32: two models, so the next attempt exists whatever `cuba_semula` the owner sets (0 = next model, 1 = same model again).
    setKilangUjian(async () => [{ model: 'model-sibuk', hantar }, { model: 'model-dua', hantar }]);
    await tulisDariKonteks();
    expect(await screen.findByText(ms['kit.sibuk.500'], {}, { timeout: 5000 })).toBeTruthy();
    await waitFor(() => expect(hantar).toHaveBeenCalledTimes(2));
    await act(async () => tolak403(ralat(403, 'App Check token is invalid')));
    expect(await screen.findByText(ms['kit.sebab.app_check'], {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByText(ms['kit.sibuk.500'])).toBeNull();
    expect(screen.queryByText(/HTTP 403/)).toBeNull();
  });

  it('J2: semasa menulis, skrin memapar cubaan n daripada m dan model yang sedang dicuba', async () => {
    let lepas: (j: JawapanAwan) => void = () => {};
    const hantar = vi.fn(() => new Promise<JawapanAwan>((r) => (lepas = r)));
    setKilangUjian(async () => [
      { model: 'model-pertama', hantar },
      { model: 'model-kedua', hantar },
    ]);
    await tulisDariKonteks();
    const m = 2 * (1 + (await import('../src/kit/config')).aiConfig.cuba_semula);
    const kemajuan = await screen.findByText(isi(ms['kit.cubaan'], { n: 1, m, model: 'model-pertama', s: 0 }), {}, { timeout: 5000 });
    expect(kemajuan.getAttribute('data-ujian')).toBe('kemajuan-kit');
    await act(async () => lepas({ teks: '{"x":1}', sumber: 'IN_CLOUD' }));
    await waitFor(() => expect(screen.queryByText(/model-pertama ·/)).toBeNull());
  });

  it('J7: awan gagal + Nano: skrin memapar band n daripada m dan had saat; Berhenti = kit templat dengan sebab yang jelas', async () => {
    const { aiConfig } = await import('../src/kit/config');
    const tulis = vi.fn((_p: string, _s: Record<string, unknown>, isyarat: AbortSignal) => new Promise<string>((_, tolak) => isyarat.addEventListener('abort', () => tolak(new Error('AbortError')))));
    setKilangUjian(
      async () => ({ model: 'awan-ujian', hantar: async () => Promise.reject(Object.assign(new Error('[400 ] ujian'), { customErrorData: { status: 400 } })) }),
      async () => ({ model: 'nano-ujian', tulis }),
    );
    await tulisDariKonteks();
    await screen.findByText(ms['kit.peranti.menulis'], {}, { timeout: 5000 });
    const kemajuan = screen.getByText((_, el) => el?.getAttribute('data-ujian') === 'kemajuan-kit');
    const had = aiConfig.sandaran_peranti.had_masa_s;
    expect(kemajuan.textContent).toMatch(new RegExp(`^Band \\S+ · 1 daripada \\d+ · \\d+ s daripada had ${had} s$`));
    fireEvent.click(screen.getByRole('button', { name: ms['kit.peranti.batal'] }));
    await screen.findByText(isi(ms['kit.sebab.peranti_batal'], {}), {}, { timeout: 5000 });
    expect((await screen.findAllByText(ms['kit.sumber.TEMPLAT'], {}, { timeout: 5000 })).length).toBeGreaterThan(0);
    expect(tulis.mock.calls[0]![2].aborted).toBe(true);
    expect(screen.queryByRole('button', { name: ms['kit.peranti.batal'] })).toBeNull();
  });
});
