import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import ms from './ms.json';
import en from './en.json';
import { appConfig, type Bahasa } from '../config';

export type KunciTeks = keyof typeof ms;
export const kamus: Record<Bahasa, Record<KunciTeks, string>> = { ms, en };

/** Gantikan {nama} dalam teks dengan nilai; kunci tiada = kunci itu sendiri (nampak dalam ujian). */
export function terjemah(bahasa: Bahasa, kunci: KunciTeks, nilai?: Record<string, string | number>): string {
  const teks = kamus[bahasa][kunci] ?? kunci;
  if (!nilai) return teks;
  return teks.replace(/\{(\w+)\}/g, (asal, nama: string) => (nama in nilai ? String(nilai[nama]) : asal));
}

function bahasaAwal(): Bahasa {
  const simpan = globalThis.localStorage?.getItem(appConfig.kunci_storan.bahasa);
  return appConfig.bahasa.find((b) => b === simpan) ?? appConfig.bahasa_lalai;
}

interface NilaiI18n {
  bahasa: Bahasa;
  tukarBahasa: (b: Bahasa) => void;
  t: (kunci: KunciTeks, nilai?: Record<string, string | number>) => string;
}

const I18nKonteks = createContext<NilaiI18n | null>(null);

export function PembekalI18n({ children }: { children: ReactNode }) {
  const [bahasa, setBahasa] = useState<Bahasa>(bahasaAwal);

  useEffect(() => {
    document.documentElement.lang = bahasa;
    document.title = terjemah(bahasa, 'app.nama');
  }, [bahasa]);

  const tukarBahasa = useCallback((b: Bahasa) => {
    globalThis.localStorage?.setItem(appConfig.kunci_storan.bahasa, b);
    setBahasa(b);
  }, []);

  const nilai = useMemo<NilaiI18n>(
    () => ({ bahasa, tukarBahasa, t: (k, n) => terjemah(bahasa, k, n) }),
    [bahasa, tukarBahasa],
  );
  return <I18nKonteks.Provider value={nilai}>{children}</I18nKonteks.Provider>;
}

export function useI18n(): NilaiI18n {
  const nilai = useContext(I18nKonteks);
  if (!nilai) throw new Error('useI18n di luar PembekalI18n');
  return nilai;
}
