// J4 (kesan pertama): bahasa awal ikut pelayar; pilihan guru yang disimpan menang; `<html lang>` dikemas setiap tukar.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appConfig } from '../src/config';
import { PembekalI18n, pilihBahasa, useI18n } from '../src/i18n';
import { tetapkanBahasaPelayar } from './setup';

describe('pilihBahasa', () => {
  it('awalan ms dan id → BM; selainnya EN', () => {
    expect(pilihBahasa(null, ['ms-MY'])).toBe('ms');
    expect(pilihBahasa(null, ['id-ID', 'en'])).toBe('ms');
    expect(pilihBahasa(null, ['MS'])).toBe('ms');
    expect(pilihBahasa(null, ['en-US', 'en'])).toBe('en');
    expect(pilihBahasa(null, ['fr-FR', 'de'])).toBe('en');
    expect(pilihBahasa(null, ['zh-CN', 'ms'])).toBe('ms');
    expect(pilihBahasa(null, [])).toBe(appConfig.bahasa_lalai);
    expect(pilihBahasa(null, undefined)).toBe(appConfig.bahasa_lalai);
  });

  it('pilihan guru yang disimpan menang atas pelayar; nilai rosak diabaikan', () => {
    expect(pilihBahasa('en', ['ms-MY'])).toBe('en');
    expect(pilihBahasa('ms', ['en-US'])).toBe('ms');
    expect(pilihBahasa('xx', ['en-US'])).toBe('en');
  });

  it('lalai tanpa padanan ialah EN (juri en-US tidak mendarat dalam BM)', () => {
    expect(appConfig.bahasa_lalai).toBe('en');
  });
});

function Pengintip() {
  const { tukarBahasa } = useI18n();
  return (
    <button type="button" onClick={() => tukarBahasa('ms')}>
      ms
    </button>
  );
}
const lukis = () =>
  render(
    <PembekalI18n>
      <Pengintip />
    </PembekalI18n>,
  );

describe('PembekalI18n', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    tetapkanBahasaPelayar(['ms-MY', 'ms']);
  });

  it('pelayar en-US → <html lang="en">; ms-MY → "ms"', () => {
    tetapkanBahasaPelayar(['en-US', 'en']);
    lukis();
    expect(document.documentElement.lang).toBe('en');
    cleanup();
    tetapkanBahasaPelayar(['ms-MY']);
    lukis();
    expect(document.documentElement.lang).toBe('ms');
  });

  it('tukar bahasa mengemas <html lang> dan disimpan untuk muat semula', () => {
    tetapkanBahasaPelayar(['en-US']);
    lukis();
    fireEvent.click(screen.getByRole('button', { name: 'ms' }));
    expect(document.documentElement.lang).toBe('ms');
    expect(localStorage.getItem(appConfig.kunci_storan.bahasa)).toBe('ms');
    cleanup();
    lukis();
    expect(document.documentElement.lang).toBe('ms');
  });
});
