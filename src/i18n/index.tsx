import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import ms from './ms.json';
import en from './en.json';
import { appConfig, type Bahasa } from '../config';

export type KunciTeks = keyof typeof ms;
export const kamus: Record<Bahasa, Record<KunciTeks, string>> = { ms, en };

/**
 * Gantikan {nama} dalam teks dengan nilai; kunci tiada = kunci itu sendiri (nampak dalam ujian). Bila `n` = 1 dan kunci
 * `<kunci>.satu` wujud, bentuk tunggal itu dipakai ("1 comment", bukan "1 comments"; BM menyalin teks asal).
 */
export function terjemah(bahasa: Bahasa, kunci: KunciTeks, nilai?: Record<string, string | number>): string {
  const satu = nilai?.n === 1 ? (kamus[bahasa] as Record<string, string | undefined>)[`${kunci}.satu`] : undefined;
  const teks = satu ?? kamus[bahasa][kunci] ?? kunci;
  if (!nilai) return teks;
  return teks.replace(/\{(\w+)\}/g, (asal, nama: string) => (nama in nilai ? String(nilai[nama]) : asal));
}

/**
 * Bahasa awal (J4): pilihan guru yang disimpan menang; jika tiada, bahasa pertama dalam `navigator.languages` yang awalannya
 * ada dalam `bahasa_pelayar` (cth `ms-MY`, `id` → BM); tiada padanan = `bahasa_lalai` (EN). Fungsi tulen supaya boleh diuji.
 */
export function pilihBahasa(simpan: string | null | undefined, pelayar: readonly string[] | undefined): Bahasa {
  const disimpan = appConfig.bahasa.find((b) => b === simpan);
  if (disimpan) return disimpan;
  for (const tag of pelayar ?? []) {
    const awalan = tag.toLowerCase().split('-')[0] ?? '';
    const padan = appConfig.bahasa.find((b) => appConfig.bahasa_pelayar[b]?.includes(awalan));
    if (padan) return padan;
  }
  return appConfig.bahasa_lalai;
}

function bahasaAwal(): Bahasa {
  const nav = globalThis.navigator;
  const pelayar = nav?.languages?.length ? nav.languages : nav?.language ? [nav.language] : [];
  return pilihBahasa(globalThis.localStorage?.getItem(appConfig.kunci_storan.bahasa), pelayar);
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
