import { useI18n, type KunciTeks } from '../../i18n';
import gaya from './Laman.module.css';

const KOMPUTER = ['laman.rajah.komputer.1', 'laman.rajah.komputer.2', 'laman.rajah.komputer.3'] as const satisfies KunciTeks[];
const AWAN = ['laman.rajah.awan.1', 'laman.rajah.awan.2', 'laman.rajah.awan.3'] as const satisfies KunciTeks[];

/** Panah SVG (bukan CSS perspective: WebKit Playwright tidak melukisnya). Mendatar di desktop, menegak di telefon. */
function Panah({ arah }: { arah: 'mendatar' | 'menegak' }) {
  const mendatar = arah === 'mendatar';
  return (
    <svg
      className={mendatar ? gaya.panahMendatar : gaya.panahMenegak}
      viewBox={mendatar ? '0 0 160 24' : '0 0 24 72'}
      aria-hidden="true"
      focusable="false"
    >
      {mendatar ? (
        <>
          <line className={gaya.garisPanah} x1="2" y1="12" x2="146" y2="12" />
          <path d="M144 4 L158 12 L144 20 Z" fill="currentColor" />
        </>
      ) : (
        <>
          <line className={gaya.garisPanah} x1="12" y1="2" x2="12" y2="58" />
          <path d="M4 56 L12 70 L20 56 Z" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

/** Rajah dua lajur (J8): apa kekal di komputer ini, apa yang awan terima. Satu anak panah sahaja: jumlah kelas, 0 medan murid. */
export function RajahData() {
  const { t } = useI18n();
  return (
    <figure className={gaya.rajah} aria-labelledby="rajah-tajuk">
      <figcaption>
        <h2 id="rajah-tajuk" className={gaya.rajahTajuk}>
          {t('laman.rajah.tajuk')}
        </h2>
      </figcaption>
      <div className={gaya.rajahGrid}>
        <section className={gaya.lajurKomputer} aria-labelledby="rajah-komputer">
          <h3 id="rajah-komputer">{t('laman.rajah.komputer')}</h3>
          <p className={gaya.alat}>{t('laman.rajah.komputer_alat')}</p>
          <ul>
            {KOMPUTER.map((k) => (
              <li key={k}>{t(k)}</li>
            ))}
          </ul>
        </section>
        <div className={gaya.panah}>
          <p className={gaya.labelPanah}>{t('laman.rajah.panah')}</p>
          <Panah arah="mendatar" />
          <Panah arah="menegak" />
        </div>
        <section className={gaya.lajurAwan} aria-labelledby="rajah-awan">
          <h3 id="rajah-awan">{t('laman.rajah.awan')}</h3>
          <p className={gaya.alat}>{t('laman.rajah.awan_alat')}</p>
          <ul>
            {AWAN.map((k) => (
              <li key={k}>{t(k)}</li>
            ))}
          </ul>
        </section>
      </div>
    </figure>
  );
}
