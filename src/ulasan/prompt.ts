import { appConfig } from '../config';
import type { Kelas, Kit, Murid, Pilihan } from '../kelas/skema';
import { kitConfig, padanDilarang } from '../kit/config';
import { cariPerkataan, komponenTerbaikBawah } from '../pengesah';
import { pengesahConfig } from '../pengesah/config';
import { purataPeratus } from '../templat/pilihan';
import { ulasanConfig, type UlasanConfig } from './config';

/**
 * Arahan sistem Nano (PRD §4.5 `initialPrompts`; D34 varian B): aplikasi memilih, Nano menyalin pilihan dan menulis `draf_en` sahaja.
 * Tiada nama murid. Komponen diberi sebagai kod + contoh frasa EN dari kit (D40), dengan larangan menulis kod.
 * J26: one line limits the draft to the level each score shows (no behaviour, events, roles, classmates, absolute words, progress,
 * or a word-for-word copy of the note); the validator (`config/pengesah.json`) is unchanged.
 */
export function promptSistem(kelas: Pick<Kelas, 'subjek' | 'tahap' | 'topik' | 'panjang' | 'komponen'>, kit: Pick<Kit, 'band' | 'larangan'>, cfg: UlasanConfig = ulasanConfig): string {
  const band = kit.band.map((b) => `${b.kod} = average ${b.julat[0]} to ${b.julat[1]} percent`).join('; ');
  const p = appConfig.panjang_ulasan[kelas.panjang];
  const k = cfg.kehadiran_peratus_min;
  return [
    `You help a school teacher in Malaysia write report card comments for ${kelas.subjek}, ${kelas.tahap}. Topic: ${kelas.topik}.`,
    `Bands: ${band}. Component codes: ${kelas.komponen.map((c) => c.kod).join(', ')}.`,
    `Attendance: baik = at least ${k.baik} percent, sederhana = at least ${k.sederhana} percent, rendah = below that, tiada = not recorded.`,
    'Reply with JSON only. Copy band, kekuatan, langkah and kehadiran exactly as given in the record. The comment must name the',
    'kekuatan components as the stronger areas and give a concrete next step for the langkah component. Never write the component codes;',
    'describe the skill in plain English words, using the example phrases in the record. The record has no earlier results: never claim',
    'progress or improvement over time unless the teacher note says so.',
    "Describe only the level each score shows. Do not describe behaviour, habits, events, classroom roles or classmates. Do not use absolute words. Do not claim progress. Do not copy the teacher's note word for word.",
    `draf_en: an encouraging comment written in English only (never Malay or Indonesian), third person, ${p.min_perkataan} to ${p.maks_perkataan} words.`,
    // D141 (teacher feedback 30 Nov): wording in config, not here; an empty value leaves the line out (the pre-D141 prompt exactly).
    cfg.arahan_ibu_bapa.peranti_bahasa_mudah,
    `Refer to the pupil only as ${cfg.pemegang_nama_draf}, never he or she. Do not invent names or numbers, do not compare with other pupils.`,
    `Never use these words: ${kit.larangan.join(', ')}. The teacher note may be in Malay; use it as context only and never copy its Malay words.`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Rekod satu murid untuk Nano: TIADA nama (pemasang menyuntik nama di peranti). Contoh frasa EN dari kit untuk komponen terpilih. */
export function promptMurid(murid: Murid, kelas: Pick<Kelas, 'komponen'>, kit: Pick<Kit, 'frasa' | 'band'>, pilihan: Pilihan, cfg: UlasanConfig = ulasanConfig): string {
  const markah = kelas.komponen.map((c) => `${c.kod} ${murid.markah[c.kod]}/${c.maks}`).join(', ');
  const h = murid.kehadiran;
  const hadir = !h ? 'not recorded' : 'peratus' in h ? `${h.peratus} percent` : `${h.hadir} of ${h.jumlah} days (${Math.round((100 * h.hadir) / h.jumlah)} percent)`;
  const f = kit.frasa[pilihan.band];
  const purata = purataPeratus(murid, kelas.komponen);
  const pc = pengesahConfig;
  const tanpaPujian = purata !== null && purata < pc.pujian_purata_maks;
  // J26: strong praise is refused by the validator in the lowest bands and when no component reaches the upper half of the bands.
  const iBand = kit.band.findIndex((b) => b.kod === pilihan.band);
  const tanpaPujianKuat = (iBand >= 0 && iBand < pc.band_rendah_bilangan) || komponenTerbaikBawah({ kelas, kit, murid });
  const larangPujian = tanpaPujian ? [...pc.pujian_kuat, ...pc.pujian_umum] : tanpaPujianKuat ? pc.pujian_kuat : [];
  // J26: only example phrases the validator would accept reach the model: no kit pattern (J25 `frasa_dilarang`), no absolute claim,
  // no praise these marks cannot carry. No phrase left = no example line.
  const contoh = (jenis: 'kekuatan' | 'langkah', kod: string) =>
    f?.[jenis][kod]?.en
      .find((x) => !padanDilarang(x) && !cariPerkataan(x, pc.dakwaan_mutlak) && !cariPerkataan(x, larangPujian))
      ?.split(kitConfig.pemegang_nama).join(cfg.pemegang_nama_draf) ?? '';
  const baris = (label: string, teks: string) => (teks ? [`${label}: ${teks}`] : []);
  return [
    `Scores: ${markah}. Average: ${purata} percent. Attendance: ${hadir}.`,
    `Teacher note: ${murid.nota.trim() || 'none'}`,
    `band: ${pilihan.band}. kekuatan: ${pilihan.kekuatan.join(', ')}. langkah: ${pilihan.langkah}. kehadiran: ${pilihan.kehadiran ?? 'tiada'}.`,
    ...pilihan.kekuatan.flatMap((k) => baris(`Example phrase for ${k}`, contoh('kekuatan', k))),
    ...baris(`Example next step for ${pilihan.langkah}`, contoh('langkah', pilihan.langkah)),
    ...(tanpaPujian ? [`The average is below ${pc.pujian_purata_maks} percent: do not praise; state the stronger area plainly.`] : []),
    // D141: lowest bands (`band_rendah_bilangan`) must hear clearly and kindly that the pupil has to work harder on the weakest component.
    ...(iBand >= 0 && iBand < pc.band_rendah_bilangan ? [cfg.arahan_ibu_bapa.peranti_band_rendah.split('{NAMA}').join(cfg.pemegang_nama_draf)] : []),
    ...(larangPujian.length ? [`These marks do not support praise words. Never use: ${larangPujian.join(', ')}.`] : []),
  ].join('\n');
}
