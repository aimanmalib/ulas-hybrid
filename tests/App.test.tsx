import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/app/App';
import { PembekalI18n } from '../src/i18n';
import { appConfig } from '../src/config';
import ms from '../src/i18n/ms.json';
import en from '../src/i18n/en.json';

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
});
afterEach(cleanup);

describe('shell aplikasi', () => {
  it('laman utama: tajuk, dua butang, tiga baris privasi', () => {
    lukis();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(ms['laman.tajuk']);
    expect(screen.getByRole('button', { name: ms['laman.mula'] })).toBeTruthy();
    expect(screen.getByRole('button', { name: new RegExp('^' + ms['laman.contoh']) })).toBeTruthy();
    const privasi = screen.getByRole('region', { name: ms['laman.privasi.tajuk'] });
    expect(privasi.querySelectorAll('li')).toHaveLength(3);
    expect(document.documentElement.lang).toBe('ms');
  });

  it('tukar bahasa ke EN, disimpan, lang dikemas kini', () => {
    lukis();
    fireEvent.click(screen.getByRole('button', { name: en['app.bahasa.en'] }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(en['laman.tajuk']);
    expect(localStorage.getItem(appConfig.kunci_storan.bahasa)).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('tema gelap memasang data-tema, auto membuangnya', () => {
    lukis();
    fireEvent.click(screen.getByRole('button', { name: ms['app.tema.gelap'] }));
    expect(document.documentElement.dataset.tema).toBe('gelap');
    fireEvent.click(screen.getByRole('button', { name: ms['app.tema.auto'] }));
    expect(document.documentElement.hasAttribute('data-tema')).toBe(false);
  });

  it('pautan dalaman menavigasi tanpa muat semula dan butang kembali berfungsi', async () => {
    lukis();
    fireEvent.click(screen.getByRole('link', { name: ms['nav.had'] }));
    expect(window.location.pathname).toBe('/had');
    // Skrin Had dimuat malas (P5h): tunggu tajuknya.
    expect((await screen.findByRole('heading', { level: 1, name: ms['had.tajuk'] })).textContent).toBe(ms['had.tajuk']);
    expect(document.activeElement?.id).toBe('kandungan');
    await act(async () => {
      window.history.back();
      await new Promise((r) => window.addEventListener('popstate', r, { once: true }));
    });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(ms['laman.tajuk']);
  });

  it('alamat tidak dikenali = skrin tidak dijumpai dengan laluan', () => {
    window.history.replaceState(null, '', '/tiada-di-sini');
    lukis();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(ms['tidak_jumpa.tajuk']);
    expect(screen.getByText(/\/tiada-di-sini/)).toBeTruthy();
  });
});
