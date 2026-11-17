import { z } from 'zod';
import mentah from '../../../config/had.json';
import { kamus, useI18n, type KunciTeks } from '../../i18n';
import { useStatusModel } from '../../model/status';
import { ulasanConfig } from '../../ulasan/config';
import { teksBendera, teksModel } from '../../ulasan/SkrinUlasan';
import { binaLaluan } from '../laluan';
import { Pautan } from '../navigasi';
import gaya from './Skrin.module.css';

/** Susunan bahagian dari config; teks setiap bahagian = `had.<id>.tajuk` + `had.<id>.1`, `.2`, ... dalam fail bahasa. */
const hadConfig = z.object({ bahagian: z.array(z.string().regex(/^[a-z_]+$/)).min(1) }).strict().parse(mentah);

/** Perenggan sesuatu bahagian: kunci bernombor berturutan yang wujud dalam fail bahasa (tambah teks tanpa sentuh kod). */
export function perenggan(id: string): KunciTeks[] {
  const kunci: KunciTeks[] = [];
  for (let i = 1; `had.${id}.${i}` in kamus.ms; i++) kunci.push(`had.${id}.${i}` as KunciTeks);
  return kunci;
}

/** Skrin Had dan privasi (PRD §4.1 skrin 8): had laluan peranti, BM dan kit, semakan guru, tiada markah dijana, apa disimpan di mana. */
export function SkrinHad() {
  const { t } = useI18n();
  const model = useStatusModel();
  const pecahan = model.status === 'downloading' ? model.pecahan : null;
  return (
    <div className={gaya.had}>
      <h1 className={gaya.tajuk}>{t('had.tajuk')}</h1>
      <p className={gaya.ringkasan}>{t('had.ringkasan')}</p>
      <section className={gaya.kotak} aria-labelledby="had-pelayar">
        <h2 id="had-pelayar">{t('had.pelayar_ini')}</h2>
        <p role="status">{t(teksModel(model), { n: ulasanConfig.anggaran_minit_muat_turun, p: Math.round((pecahan ?? 0) * 100) })}</p>
      </section>
      {hadConfig.bahagian.map((id) => (
        <section key={id} className={gaya.bahagianHad} aria-labelledby={`had-${id}`}>
          <h2 id={`had-${id}`}>{t(`had.${id}.tajuk` as KunciTeks)}</h2>
          {perenggan(id).map((k) => (
            <p key={k}>{t(k, teksBendera())}</p>
          ))}
        </section>
      ))}
      <p>
        <Pautan className={gaya.pautan} href={binaLaluan('keluar')}>
          {t('had.ke_keluar')}
        </Pautan>
      </p>
      <Pautan className={gaya.pautan} href="/">
        {t('app.kembali')}
      </Pautan>
    </div>
  );
}
