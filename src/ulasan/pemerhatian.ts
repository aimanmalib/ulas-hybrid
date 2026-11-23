import { pemerhatianConfig, type PemerhatianConfig } from './configPemerhatian';
import { binaPenulisPeranti, type PenulisPeranti } from './peranti';

export { pemerhatianConfig, SkemaPemerhatianConfig, type PemerhatianConfig } from './configPemerhatian';

/**
 * J11 (D64): nota guru → kod pemerhatian. Gemini Nano (`ONLY_ON_DEVICE`) membaca nota SATU murid dan memilih ≤ `maks` kod dari senarai
 * tetap `config/pemerhatian.json` (enum `responseConstraint`). Nota tidak pernah ke awan; awan hanya menulis ayat umum setiap kod dalam kit
 * (tiada data murid). Kod yang dipilih memasang ayat kit itu ke ulasan BM dan EN.
 */
export const kodPemerhatian = (cfg: PemerhatianConfig = pemerhatianConfig): string[] => cfg.kod.map((k) => k.kod);

/** `responseConstraint`: tatasusunan kod enum, 0 hingga `maks` (tiada padanan = kosong). */
export function skemaPemerhatian(cfg: PemerhatianConfig = pemerhatianConfig): Record<string, unknown> {
  return {
    type: 'object',
    properties: { pemerhatian: { type: 'array', items: { type: 'string', enum: kodPemerhatian(cfg) }, minItems: 0, maxItems: cfg.maks } },
    required: ['pemerhatian'],
    additionalProperties: false,
  };
}

/** Arahan sistem: senarai kod + huraian EN dari config; nota boleh dalam BM. Tiada nama, markah atau data lain murid. */
export function promptSistemPemerhatian(cfg: PemerhatianConfig = pemerhatianConfig): string {
  return [
    'You read one short note a school teacher in Malaysia wrote about a pupil. The note may be in Malay or English.',
    'Choose the observation codes that the note clearly states. Codes:',
    ...cfg.kod.map((k) => `- ${k.kod}: the pupil ${k.huraian_en}`),
    `Choose at most ${cfg.maks} codes. Choose only what the note says; never guess.`,
    'If the note only talks about marks, handwriting, hobbies or anything not in the list, reply with an empty list.',
    'Reply with JSON only: {"pemerhatian": [codes]}.',
  ].join('\n');
}

export const promptNota = (nota: string): string => `Teacher note: ${nota.trim()}`;

/** Hurai jawapan Nano: kod di luar senarai atau bentuk salah = null; pendua dibuang; dipotong pada `maks`. */
export function huraiPemerhatian(teks: string, cfg: PemerhatianConfig = pemerhatianConfig): string[] | null {
  let o: unknown;
  try {
    o = JSON.parse(teks.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
  } catch {
    return null;
  }
  const p = (o as { pemerhatian?: unknown } | null)?.pemerhatian;
  const sah = new Set(kodPemerhatian(cfg));
  if (!Array.isArray(p) || !p.every((x) => typeof x === 'string' && sah.has(x))) return null;
  return [...new Set(p as string[])].slice(0, cfg.maks);
}

/** J19: lower-case word tokens (hyphenated words and apostrophes kept: "tergesa-gesa", "doesn't"). */
const token = (s: string): string[] => s.toLocaleLowerCase().replace(/\u2019/g, "'").match(/[\p{L}\p{N}'-]+/gu) ?? [];

/** J19: true when the note contains `frasa` at least once with no negation word in the `jarak_nafi` words before it. */
function adaTanpaNafi(nota: string[], frasa: string, cfg: PemerhatianConfig): boolean {
  const f = token(frasa);
  const nafi = new Set(cfg.kata_nafi);
  for (let i = 0; f.length > 0 && i + f.length <= nota.length; i++) {
    if (!f.every((w, j) => nota[i + j] === w)) continue;
    if (!nota.slice(Math.max(0, i - cfg.jarak_nafi), i).some((w) => nafi.has(w))) return true;
  }
  return false;
}

/**
 * J19: the model's reading of a note is used only when the note itself supports it. A code is accepted when the note contains one of its
 * evidence phrases (`bukti_en` or `bukti_ms`) that is not negated, and none of its `penafian` phrases un-negated. A code with no evidence
 * list is never accepted. Accuracy may fall; a sentence the note does not support must not reach the comment.
 */
export function tapisBukti(nota: string, kod: string[], cfg: PemerhatianConfig = pemerhatianConfig): { diterima: string[]; ditolak: string[] } {
  const t = token(nota);
  const diterima: string[] = [];
  const ditolak: string[] = [];
  for (const k of kod) {
    const c = cfg.kod.find((x) => x.kod === k);
    const bukti = c ? [...c.bukti_en, ...c.bukti_ms] : [];
    const sah = bukti.some((b) => adaTanpaNafi(t, b, cfg)) && !(c?.penafian ?? []).some((p) => adaTanpaNafi(t, p, cfg));
    (sah ? diterima : ditolak).push(k);
  }
  return { diterima, ditolak };
}

export interface Pengelas {
  sediakan: PenulisPeranti['sediakan'];
  /** Nota kosong = [] tanpa memanggil model. Ralat/bentuk salah dilempar (pemanggil: tiada pemerhatian + bendera). */
  kelas(nota: string): Promise<string[]>;
}

/** Pengelas di peranti melalui pengawal J6 yang sama (`binaPenulisPeranti`: tiada `LanguageModel` = null, bukan awan). */
export async function binaPengelas(cfg: PemerhatianConfig = pemerhatianConfig): Promise<Pengelas | null> {
  const penulis = await binaPenulisPeranti(promptSistemPemerhatian(cfg), skemaPemerhatian(cfg));
  if (!penulis) return null;
  return {
    sediakan: penulis.sediakan,
    kelas: async (nota) => {
      if (!nota.trim()) return [];
      const kod = huraiPemerhatian(await penulis.tulis(promptNota(nota)), cfg);
      if (!kod) throw new Error('pemerhatian_bukan_skema');
      return kod;
    },
  };
}

/** Gerbang J11: tepat = set ramalan sama dengan set label. `tiadaPalsu` = tiada kod yang bukan dalam label (ayat salah tidak dipasang). */
export function ketepatan(hasil: { label: string[]; ramalan: string[] | null }[]): { n: number; tepat: number; tiada_palsu: number; pecahan: number } {
  const sama = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  const tepat = hasil.filter((h) => h.ramalan !== null && sama(h.ramalan, h.label)).length;
  const tiada_palsu = hasil.filter((h) => h.ramalan !== null && h.ramalan.every((x) => h.label.includes(x))).length;
  return { n: hasil.length, tepat, tiada_palsu, pecahan: hasil.length ? tepat / hasil.length : 0 };
}
