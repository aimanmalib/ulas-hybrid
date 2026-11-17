// IndexedDB palsu untuk Dexie dalam jsdom (P2a).
import 'fake-indexeddb/auto';

// J4: bahasa UI ikut `navigator.languages`. Ujian sedia ada menegaskan teks BM, jadi pelayar ujian lalai = guru Malaysia
// (`ms-MY`); ujian bahasa (tests/i18n-bahasa.test.tsx) menukar nilai ini sendiri melalui `tetapkanBahasaPelayar`.
let bahasaPelayar: readonly string[] = ['ms-MY', 'ms'];
Object.defineProperty(globalThis.navigator, 'languages', { configurable: true, get: () => bahasaPelayar });
Object.defineProperty(globalThis.navigator, 'language', { configurable: true, get: () => bahasaPelayar[0] ?? '' });
export function tetapkanBahasaPelayar(senarai: readonly string[]): void {
  bahasaPelayar = senarai;
}

// P5h: skrin selain Laman dimuat malas (React.lazy, chunk berasingan). Import pertama modul skrin dalam jsdom (transform Vite) boleh
// melebihi had lalai 1 s `findBy*`/`waitFor` bila hos sarat (diukur > 5 s pada purata beban 21, 17 Nov); had ini hanya
// masa tunggu, bukan syarat ujian (testTimeout 20 s dalam vitest.config.ts).
import { configure } from '@testing-library/react';
configure({ asyncUtilTimeout: 15_000 });
