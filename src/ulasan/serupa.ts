import type { Kelas, Murid, Ulasan } from '../kelas/skema';
import { bahasaKelas } from '../pengesah';
import { teksAkhir } from './akhir';
import { ulasanConfig, type UlasanConfig } from './config';

/**
 * D141 (teacher feedback 30 Nov: "three comments were almost the same; parents could notice"). A NOTICE for the teacher, not a check:
 * nothing is stored, and no draft is kept or replaced because of it.
 *
 * Measure (one class language at a time): each text is lower-cased and cut into words (letters and digits only); the words of the
 * pupil's own name become one placeholder, so two comments that differ only in the name count as the same. Similarity of two
 * comments = Jaccard similarity of their sets of word n-grams (`serupa.ngram` words in a row): |A ∩ B| / |A ∪ B|, from 0 to 1.
 * A pair at or above `serupa.ambang` is reported on both rows (each row names its most similar other pupil). Texts with fewer than
 * `serupa.min_perkataan` words are not compared.
 */
export interface EntriSerupa {
  muridId: string;
  nama: string;
  teks: string;
}

export interface Serupa {
  muridId: string;
  skor: number;
}

const PEMEGANG = '\u0000';

/** Words of a text, the pupil's own name words (two letters or more) folded into one placeholder. */
export function kataTeks(teks: string, nama: string): string[] {
  const kata = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const namaSet = new Set(kata(nama).filter((k) => k.length >= 2));
  const hasil: string[] = [];
  for (const k of kata(teks)) {
    const w = namaSet.has(k) ? PEMEGANG : k;
    if (w === PEMEGANG && hasil.at(-1) === PEMEGANG) continue;
    hasil.push(w);
  }
  return hasil;
}

function ngram(kata: string[], n: number): Set<string> {
  if (kata.length < n) return new Set(kata.length ? [kata.join(' ')] : []);
  const s = new Set<string>();
  for (let i = 0; i + n <= kata.length; i++) s.add(kata.slice(i, i + n).join(' '));
  return s;
}

/** Jaccard similarity of two sets (0 when both are empty). */
export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let sama = 0;
  for (const x of a) if (b.has(x)) sama++;
  return sama / (a.size + b.size - sama);
}

/** Pupils whose text is at least `ambang` similar to another pupil's text, with that pupil (the most similar one) and the score. */
export function kiraSerupa(entri: EntriSerupa[], cfg: UlasanConfig['serupa'] = ulasanConfig.serupa): Map<string, Serupa> {
  const sedia = entri
    .map((e) => ({ id: e.muridId, kata: kataTeks(e.teks, e.nama) }))
    .filter((e) => e.kata.length >= cfg.min_perkataan)
    .map((e) => ({ id: e.id, set: ngram(e.kata, cfg.ngram) }));
  const hasil = new Map<string, Serupa>();
  const catat = (id: string, lain: string, skor: number) => {
    const ada = hasil.get(id);
    if (!ada || skor > ada.skor) hasil.set(id, { muridId: lain, skor });
  };
  for (let i = 0; i < sedia.length; i++)
    for (let j = i + 1; j < sedia.length; j++) {
      const skor = jaccard(sedia[i]!.set, sedia[j]!.set);
      if (skor < cfg.ambang) continue;
      catat(sedia[i]!.id, sedia[j]!.id, skor);
      catat(sedia[j]!.id, sedia[i]!.id, skor);
    }
  return hasil;
}

export type SerupaBahasa = Serupa & { bahasa: 'ms' | 'en' };

/**
 * The notice for a class: per pupil, each class language where the comment is too similar to another pupil's. Text compared = the
 * stored comment + the teacher's own sentence (it is part of the final comment and lets the teacher vary it); the class closing line is
 * left out because it repeats by design. Only comments of the current kit (`ikutMurid`) take part.
 */
export function serupaKelas(kelas: Pick<Kelas, 'bahasa' | 'penutup'>, murid: Murid[], ikutMurid: Map<string, Ulasan>): Map<string, SerupaBahasa[]> {
  const hasil = new Map<string, SerupaBahasa[]>();
  for (const b of bahasaKelas(kelas.bahasa)) {
    const entri = murid.flatMap((m) => {
      const u = ikutMurid.get(m.id);
      return u ? [{ muridId: m.id, nama: m.nama, teks: teksAkhir(kelas, m, u, b, { penutup: false }) }] : [];
    });
    for (const [id, s] of kiraSerupa(entri)) hasil.set(id, [...(hasil.get(id) ?? []), { ...s, bahasa: b }]);
  }
  return hasil;
}
