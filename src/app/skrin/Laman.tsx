import { useState } from 'react';
import { kelasConfig } from '../../config';
import { useI18n } from '../../i18n';
import { ciptaKelas, muatContoh } from '../../kelas/repo';
import { binaLaluan } from '../laluan';
import { pergi } from '../navigasi';
import gaya from './Skrin.module.css';

const PRIVASI = ['laman.privasi.1', 'laman.privasi.2', 'laman.privasi.3'] as const;

export function Laman() {
  const { t, bahasa } = useI18n();
  const [sibuk, setSibuk] = useState(false);
  const [ralat, setRalat] = useState(false);

  async function buka(cipta: () => Promise<{ id: string }>) {
    setSibuk(true);
    setRalat(false);
    try {
      const kelas = await cipta();
      pergi(binaLaluan('murid', { id: kelas.id }));
    } catch (e) {
      console.error(e);
      setRalat(true);
      setSibuk(false);
    }
  }

  return (
    <>
      <h1 className={gaya.tajuk}>{t('laman.tajuk')}</h1>
      <div className={gaya.tindakan}>
        <button type="button" className={gaya.butang} disabled={sibuk} onClick={() => void buka(ciptaKelas)}>
          {t('laman.mula')}
        </button>
        <button
          type="button"
          className={gaya.butangKedua}
          disabled={sibuk}
          onClick={() => void buka(() => muatContoh(kelasConfig.contoh_ikut_bahasa[bahasa]))}
        >
          {t('laman.contoh')}
        </button>
      </div>
      {ralat ? (
        <p role="alert" className={gaya.nota}>
          {t('laman.ralat_muat')}
        </p>
      ) : null}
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
