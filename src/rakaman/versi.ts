import type { Kelas, Kit } from '../kelas/skema';
import { templatPromptKit } from '../kit/prompt';
import { promptSistem } from '../ulasan/prompt';

/** FNV-1a 32 bit, heks: cap jari pendek yang stabil, bukan keselamatan. */
export function cincang(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Versi prompt kit (templat `src/prompt/kit.md`) dan prompt sistem Nano untuk kelas + kit ini. Perakam (J3h) menulisnya; main semula membandingkannya. */
export function versiPrompt(kelas: Pick<Kelas, 'subjek' | 'tahap' | 'topik' | 'panjang' | 'komponen'>, kit: Pick<Kit, 'band' | 'larangan'>): { kit: string; ulasan: string } {
  return { kit: cincang(templatPromptKit), ulasan: cincang(promptSistem(kelas, kit)) };
}
