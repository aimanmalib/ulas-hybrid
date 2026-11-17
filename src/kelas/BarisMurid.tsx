import { useLayoutEffect, useRef, useState } from 'react';
import { kelasConfig } from '../config';
import { useI18n } from '../i18n';
import { bacaKehadiran, tulisKehadiran } from './kehadiran';
import { buangMurid, simpanMurid } from './repo';
import type { Isu } from './sahkan';
import type { Komponen, Murid } from './skema';
import { teksIsu } from './teksIsu';
import gaya from './Kelas.module.css';

interface Draf {
  nama: string;
  markah: Record<string, string>;
  kehadiran: string;
  nota: string;
}

const dariMurid = (m: Murid): Draf => ({
  nama: m.nama,
  markah: Object.fromEntries(Object.entries(m.markah).map(([k, v]) => [k, v === null ? '' : String(v)])),
  kehadiran: tulisKehadiran(m.kehadiran),
  nota: m.nota,
});

/** Satu murid boleh sunting. Draf tempatan; disimpan ke IndexedDB bila medan hilang fokus dan nilainya sah. */
export function BarisMurid({ no, murid, komponen, isu }: { no: number; murid: Murid; komponen: Komponen[]; isu: Isu[] }) {
  const { t } = useI18n();
  const [draf, setDraf] = useState<Draf>(() => dariMurid(murid));
  // J8: kad telefon dilipat (nama + ringkasan) supaya 30 murid tidak setinggi 12,000 px; desktop sentiasa penuh (CSS).
  const [buka, setBuka] = useState(false);
  const nota = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => besarIkutKandungan(nota.current), [draf.nota]);
  // Data tersimpan berubah (import, muat semula) = draf ikut; kueri langsung yang memulangkan nilai sama tidak menyentuh draf.
  const tandaSimpan = JSON.stringify(murid);
  const [tandaAsal, setTandaAsal] = useState(tandaSimpan);
  if (tandaAsal !== tandaSimpan) {
    setTandaAsal(tandaSimpan);
    setDraf(dariMurid(murid));
  }

  const markahTidakSah = komponen.filter((k) => {
    const v = (draf.markah[k.kod] ?? '').trim();
    return v !== '' && !/^-?\d+(?:[.,]\d+)?$/.test(v);
  });
  const kehadiran = bacaKehadiran(draf.kehadiran);
  const sah = markahTidakSah.length === 0 && kehadiran !== 'tidak_sah';

  function simpan() {
    if (!sah) return;
    const markah = { ...murid.markah };
    for (const k of komponen) {
      const v = (draf.markah[k.kod] ?? '').trim();
      markah[k.kod] = v === '' ? null : Number(v.replace(',', '.'));
    }
    const baru: Murid = { ...murid, nama: draf.nama.trim(), markah, kehadiran: kehadiran as Murid['kehadiran'], nota: draf.nota.trim() };
    if (JSON.stringify(baru) !== JSON.stringify(murid)) void simpanMurid(baru);
  }

  const label = (medan: string) => t('murid.label_medan', { medan, no });
  const ralatTempatan = [
    ...markahTidakSah.map((k) => t('isu.markah_bukan_nombor', { lajur: k.nama })),
    ...(kehadiran === 'tidak_sah' ? [t('isu.kehadiran_tidak_sah', { lajur: t('murid.lajur.kehadiran') })] : []),
  ];
  const tahap = ralatTempatan.length || isu.some((i) => i.jenis === 'ralat') ? 'ralat' : isu.length ? 'amaran' : 'ok';
  /** Tahap isu satu medan: ralat (aria-invalid + merah) mengatasi amaran (ambar sahaja; data tidak salah, cuma perlu dilihat). */
  const tahapMedan = (ralatTempatan: boolean, padan: (i: Isu) => boolean) => {
    const kena = isu.filter(padan);
    const t2 = ralatTempatan || kena.some((i) => i.jenis === 'ralat') ? 'ralat' : kena.length ? 'amaran' : undefined;
    return { 'data-isu': t2, 'aria-invalid': t2 === 'ralat' || undefined };
  };
  const idSemakan = `semakan-${murid.id}`;
  const terang = tahap === 'ok' ? undefined : idSemakan;

  // Satu tbody setiap murid: baris medan + baris semakan selebar jadual (sentiasa kelihatan tanpa tatal; kad di telefon).
  return (
    <tbody id={idBaris(murid.id)} className={gaya.murid} data-isu={tahap} data-buka={buka || undefined}>
      <tr>
        <td className={gaya.no} data-label={t('murid.lajur.no')}>
          {no}
        </td>
        <td className={gaya.selNama} data-label={t('murid.lajur.nama')}>
          <input
            className={gaya.medanNama}
            value={draf.nama}
            maxLength={kelasConfig.nama_maks_aksara}
            aria-label={label(t('murid.lajur.nama'))}
            {...tahapMedan(false, (i) => i.kod === 'nama_kosong' || i.kod === 'nama_berganda')}
            aria-describedby={terang}
            onChange={(e) => setDraf({ ...draf, nama: e.target.value })}
            onBlur={simpan}
          />
        </td>
        <td className={gaya.selButiran}>
          <span className={gaya.ringkas}>{ringkasMurid(t, komponen, draf)}</span>
          <button
            type="button"
            className={gaya.butangTeks}
            aria-expanded={buka}
            aria-label={t('murid.butiran_label', { no })}
            data-butiran
            onClick={() => setBuka(!buka)}
          >
            {t('murid.butiran')}
          </button>
        </td>
        {komponen.map((k) => (
          <td key={k.kod} className={gaya.lipat} data-label={k.nama} data-julat={julat(k)}>
            <input
              className={gaya.medanNombor}
              inputMode="decimal"
              value={draf.markah[k.kod] ?? ''}
              aria-label={label(k.nama)}
              {...tahapMedan(markahTidakSah.includes(k), (i) => 'komponen' in i && i.komponen === k.nama)}
              aria-describedby={terang}
              onChange={(e) => setDraf({ ...draf, markah: { ...draf.markah, [k.kod]: e.target.value } })}
              onBlur={simpan}
            />
          </td>
        ))}
        <td className={gaya.lipat} data-label={t('murid.lajur.kehadiran')}>
          <input
            className={gaya.medanKehadiran}
            value={draf.kehadiran}
            placeholder={t('murid.kehadiran_contoh')}
            aria-label={label(t('murid.lajur.kehadiran'))}
            {...tahapMedan(kehadiran === 'tidak_sah', () => false)}
            onChange={(e) => setDraf({ ...draf, kehadiran: e.target.value })}
            onBlur={simpan}
          />
        </td>
        <td className={`${gaya.selNota} ${gaya.lipat}`} data-label={t('murid.lajur.nota')}>
          <textarea
            ref={nota}
            className={gaya.medanNota}
            rows={1}
            value={draf.nota}
            maxLength={kelasConfig.nota_maks_aksara}
            aria-label={label(t('murid.lajur.nota'))}
            {...tahapMedan(false, (i) => i.kod.startsWith('nota_'))}
            aria-describedby={terang}
            onChange={(e) => setDraf({ ...draf, nota: e.target.value })}
            onBlur={simpan}
          />
        </td>
        <td className={`${gaya.selBuang} ${gaya.lipat}`}>
          <button type="button" className={gaya.butangTeks} aria-label={t('murid.buang_label', { no })} onClick={() => void buangMurid(murid.id)}>
            {t('murid.buang')}
          </button>
        </td>
      </tr>
      {tahap === 'ok' ? null : (
        <tr className={gaya.barisSemakan}>
          <td colSpan={komponen.length + 5}>
            <ul id={idSemakan} aria-label={t('murid.semakan_label', { no })}>
              {ralatTempatan.map((m) => (
                <li key={m} className={gaya.ralat} data-jenis="ralat">
                  {m}
                </li>
              ))}
              {isu.map((i) => (
                <li key={i.kod + ('komponen' in i ? i.komponen : '')} className={i.jenis === 'ralat' ? gaya.ralat : gaya.amaran} data-jenis={i.jenis}>
                  {teksIsu(t, i)}
                </li>
              ))}
            </ul>
          </td>
        </tr>
      )}
    </tbody>
  );
}

/** Ringkasan satu baris kad telefon yang dilipat: markah, kehadiran, ada nota. */
function ringkasMurid(t: ReturnType<typeof useI18n>['t'], komponen: Komponen[], d: Draf): string {
  const bahagian = komponen.filter((k) => (d.markah[k.kod] ?? '').trim() !== '').map((k) => `${k.nama} ${d.markah[k.kod]!.trim()}`);
  if (d.kehadiran.trim()) bahagian.push(t('murid.ringkas_kehadiran', { nilai: d.kehadiran.trim() }));
  if (d.nota.trim()) bahagian.push(t('murid.ringkas_nota'));
  return bahagian.length ? bahagian.join(', ') : t('murid.ringkas_kosong');
}

export const idBaris = (id: string) => `murid-${id}`;

/** Julat markah sebagai satu unit tidak terbalut (penyambung perkataan U+2060 di sekeliling sengkang). */
export const julat = (k: Pick<Komponen, 'min' | 'maks'>) => `${k.min}\u2060–\u2060${k.maks}`;

const sokongSaizKandungan = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('field-sizing', 'content');

/** Sandaran field-sizing: content (WebKit): tinggi textarea = tinggi kandungannya. */
function besarIkutKandungan(el: HTMLTextAreaElement | null) {
  if (!el || sokongSaizKandungan) return;
  el.style.height = 'auto';
  if (el.scrollHeight > 0) el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
}
