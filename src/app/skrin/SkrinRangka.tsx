import { useI18n, type KunciTeks } from '../../i18n';
import type { NamaLaluan } from '../laluan';
import { Pautan } from '../navigasi';
import gaya from './Skrin.module.css';

/** Rangka skrin P0b: tajuk + ringkasan dari i18n. Setiap skrin diganti oleh fasa PELAN masing-masing. */
export function SkrinRangka({ nama, laluan }: { nama: Exclude<NamaLaluan, 'laman'>; laluan: string }) {
  const { t } = useI18n();
  return (
    <>
      <h1 className={gaya.tajuk}>{t(`${nama}.tajuk` as KunciTeks)}</h1>
      <p className={gaya.ringkasan}>{t(`${nama}.ringkasan` as KunciTeks, { laluan })}</p>
      {nama === 'tidak_jumpa' ? null : <p className={gaya.nota}>{t('app.belum_siap')}</p>}
      <Pautan className={gaya.pautan} href="/">
        {t('app.kembali')}
      </Pautan>
    </>
  );
}
