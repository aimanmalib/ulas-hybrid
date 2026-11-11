import { useState } from 'react';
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

/** Satu baris boleh sunting. Draf tempatan; disimpan ke IndexedDB bila medan hilang fokus dan nilainya sah. */
export function BarisMurid({ no, murid, komponen, isu }: { no: number; murid: Murid; komponen: Komponen[]; isu: Isu[] }) {
  const { t } = useI18n();
  const [draf, setDraf] = useState<Draf>(() => dariMurid(murid));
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

  return (
    <tr className={isu.some((i) => i.jenis === 'ralat') || ralatTempatan.length ? gaya.barisRalat : undefined}>
      <td className={gaya.no}>{no}</td>
      <td>
        <input
          className={gaya.medanNama}
          value={draf.nama}
          maxLength={kelasConfig.nama_maks_aksara}
          aria-label={label(t('murid.lajur.nama'))}
          onChange={(e) => setDraf({ ...draf, nama: e.target.value })}
          onBlur={simpan}
        />
      </td>
      {komponen.map((k) => (
        <td key={k.kod}>
          <input
            className={gaya.medanNombor}
            inputMode="decimal"
            value={draf.markah[k.kod] ?? ''}
            aria-label={label(k.nama)}
            aria-invalid={markahTidakSah.includes(k) || undefined}
            onChange={(e) => setDraf({ ...draf, markah: { ...draf.markah, [k.kod]: e.target.value } })}
            onBlur={simpan}
          />
        </td>
      ))}
      <td>
        <input
          className={gaya.medanKehadiran}
          value={draf.kehadiran}
          placeholder={t('murid.kehadiran_contoh')}
          aria-label={label(t('murid.lajur.kehadiran'))}
          aria-invalid={kehadiran === 'tidak_sah' || undefined}
          onChange={(e) => setDraf({ ...draf, kehadiran: e.target.value })}
          onBlur={simpan}
        />
      </td>
      <td>
        <input
          className={gaya.medanNota}
          value={draf.nota}
          maxLength={kelasConfig.nota_maks_aksara}
          aria-label={label(t('murid.lajur.nota'))}
          onChange={(e) => setDraf({ ...draf, nota: e.target.value })}
          onBlur={simpan}
        />
      </td>
      <td className={gaya.semakan}>
        {isu.length === 0 && ralatTempatan.length === 0 ? (
          <span className={gaya.ok}>{t('murid.sedia')}</span>
        ) : (
          <ul>
            {ralatTempatan.map((m) => (
              <li key={m} className={gaya.ralat}>
                {m}
              </li>
            ))}
            {isu.map((i) => (
              <li key={i.kod + ('komponen' in i ? i.komponen : '')} className={i.jenis === 'ralat' ? gaya.ralat : gaya.amaran}>
                {teksIsu(t, i)}
              </li>
            ))}
          </ul>
        )}
      </td>
      <td>
        <button type="button" className={gaya.butangTeks} aria-label={t('murid.buang_label', { no })} onClick={() => void buangMurid(murid.id)}>
          {t('murid.buang')}
        </button>
      </td>
    </tr>
  );
}
