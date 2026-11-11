import { useI18n, type KunciTeks } from '../i18n';
import { binaLaluan } from '../app/laluan';
import { Pautan } from '../app/navigasi';
import gaya from './Kelas.module.css';

const LANGKAH = ['murid', 'konteks', 'kit', 'ulasan', 'eksport'] as const;

/** Langkah aliran satu kelas (PRD §4.1 skrin 2 hingga 6). */
export function LangkahKelas({ id, semasa }: { id: string; semasa: (typeof LANGKAH)[number] }) {
  const { t } = useI18n();
  return (
    <nav aria-label={t('kelas.langkah')} className={gaya.langkah}>
      <ol>
        {LANGKAH.map((l, i) => (
          <li key={l}>
            <Pautan href={binaLaluan(l, { id })} aria-current={l === semasa ? 'step' : undefined}>
              <span className={gaya.langkahNo} aria-hidden="true">
                {i + 1}
              </span>
              {t(`${l}.tajuk` as KunciTeks)}
            </Pautan>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function KelasTiada() {
  const { t } = useI18n();
  return (
    <>
      <h1 className={gaya.tajuk}>{t('kelas.tiada.tajuk')}</h1>
      <p className={gaya.lembut}>{t('kelas.tiada.ringkasan')}</p>
      <Pautan className={gaya.butangKedua} href="/">
        {t('app.kembali')}
      </Pautan>
    </>
  );
}
