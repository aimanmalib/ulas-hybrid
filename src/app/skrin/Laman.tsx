import { useI18n } from '../../i18n';
import { binaLaluan } from '../laluan';
import { Pautan } from '../navigasi';
import gaya from './Skrin.module.css';

const PRIVASI = ['laman.privasi.1', 'laman.privasi.2', 'laman.privasi.3'] as const;

export function Laman() {
  const { t } = useI18n();
  return (
    <>
      <h1 className={gaya.tajuk}>{t('laman.tajuk')}</h1>
      <div className={gaya.tindakan}>
        <Pautan className={gaya.butang} href={binaLaluan('murid', { id: 'baharu' })}>
          {t('laman.mula')}
        </Pautan>
        <Pautan className={gaya.butangKedua} href={binaLaluan('murid', { id: 'contoh' })}>
          {t('laman.contoh')}
        </Pautan>
      </div>
      <section className={gaya.kotak} aria-labelledby="privasi-tajuk">
        <h2 id="privasi-tajuk">{t('laman.privasi.tajuk')}</h2>
        <ul>
          {PRIVASI.map((k) => (
            <li key={k}>{t(k)}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
