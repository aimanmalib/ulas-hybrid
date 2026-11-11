import { useId, useState, type ChangeEvent } from 'react';
import { appConfig } from '../config';
import { useI18n, type KunciTeks } from '../i18n';
import { importJadual, type HasilImport } from './importJadual';
import { masukkanImport } from './repo';
import { teksRalatImport } from './teksIsu';
import gaya from './Kelas.module.css';

/** Tampal TSV dari Excel/Sheets atau muat naik CSV → pratonton pengesanan lajur → ganti atau tambah. */
export function PanelImport({ kelasId, bilSedia, padaSiap }: { kelasId: string; bilSedia: number; padaSiap: () => void }) {
  const { t } = useI18n();
  const idTeks = useId();
  const [teks, setTeks] = useState('');
  const [hasil, setHasil] = useState<HasilImport | null>(null);

  function baca(sumber: string) {
    setHasil(importJadual(sumber, appConfig.had_murid_kelas));
  }

  async function bacaFail(e: ChangeEvent<HTMLInputElement>) {
    const fail = e.target.files?.[0];
    if (!fail) return;
    const isi = await fail.text();
    setTeks(isi);
    baca(isi);
    e.target.value = '';
  }

  async function masukkan(cara: 'ganti' | 'tambah') {
    if (!hasil) return;
    const murid = cara === 'tambah' ? hasil.murid.slice(0, Math.max(0, appConfig.had_murid_kelas - bilSedia)) : hasil.murid;
    await masukkanImport(kelasId, { komponen: hasil.komponen, murid }, cara);
    setHasil(null);
    setTeks('');
    padaSiap();
  }

  function julat(kod: string): string {
    const k = hasil?.komponen.find((x) => x.kod === kod);
    return k ? t('import.julat', { min: k.min, maks: k.maks }) : '';
  }

  const ralat = hasil?.murid.flatMap((b) => b.ralat.map((r) => ({ baris: b.baris, r }))) ?? [];

  return (
    <section className={gaya.panel} aria-labelledby={`${idTeks}-tajuk`}>
      <h2 id={`${idTeks}-tajuk`}>{t('import.tajuk')}</h2>
      <p className={gaya.lembut}>{t('import.ringkasan')}</p>
      <label htmlFor={idTeks} className={gaya.label}>
        {t('import.tampal')}
      </label>
      <textarea
        id={idTeks}
        className={gaya.kawasanTeks}
        rows={5}
        value={teks}
        spellCheck={false}
        onChange={(e) => setTeks(e.target.value)}
        placeholder={t('import.contoh_tampal')}
      />
      <div className={gaya.barisButang}>
        <button type="button" className={gaya.butang} disabled={!teks.trim()} onClick={() => baca(teks)}>
          {t('import.baca')}
        </button>
        <label className={gaya.butangKedua}>
          {t('import.fail')}
          <input type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" className={gaya.tersorok} onChange={bacaFail} />
        </label>
      </div>

      {hasil ? (
        <div className={gaya.pratonton} role="status">
          <p>
            <strong>{t('import.dikesan', { n: hasil.murid.length })}</strong>
          </p>
          <ul className={gaya.senaraiLajur}>
            {hasil.lajur.map((l, i) => (
              <li key={i}>
                <span>{l.tajuk}</span>
                <span aria-hidden="true">→</span>
                <span>{t(`import.peran.${l.peran}` as KunciTeks)}</span>
                {l.kod ? <span className={gaya.lembut}>{julat(l.kod)}</span> : null}
              </li>
            ))}
          </ul>
          {!hasil.lajur.some((l) => l.peran === 'nama') ? <p className={gaya.ralat}>{t('import.tiada_nama')}</p> : null}
          {hasil.dipotong > 0 ? (
            <p className={gaya.amaran}>{t('import.dipotong', { n: hasil.dipotong, had: appConfig.had_murid_kelas })}</p>
          ) : null}
          {ralat.length > 0 ? (
            <ul className={gaya.ralat}>
              {ralat.map(({ baris, r }, i) => (
                <li key={i}>{t('import.ralat_baris', { baris, mesej: teksRalatImport(t, r) })}</li>
              ))}
            </ul>
          ) : null}
          <div className={gaya.barisButang}>
            <button type="button" className={gaya.butang} disabled={hasil.murid.length === 0} onClick={() => void masukkan('ganti')}>
              {bilSedia > 0 ? t('import.ganti', { n: bilSedia }) : t('import.masukkan')}
            </button>
            {bilSedia > 0 ? (
              <button type="button" className={gaya.butangKedua} disabled={bilSedia >= appConfig.had_murid_kelas} onClick={() => void masukkan('tambah')}>
                {t('import.tambah')}
              </button>
            ) : null}
            <button type="button" className={gaya.butangTeks} onClick={() => setHasil(null)}>
              {t('import.batal')}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
