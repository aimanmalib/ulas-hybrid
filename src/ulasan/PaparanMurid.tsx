import { forwardRef, Fragment, useState } from 'react';
import { teksSatuMurid } from '../eksport/jadual';
import { salinTeks } from '../eksport/salin';
import { binaLaluan } from '../app/laluan';
import { Pautan } from '../app/navigasi';
import { useI18n, type KunciTeks } from '../i18n';
import { db } from '../kelas/db';
import { tulisKehadiran } from '../kelas/kehadiran';
import { simpanAyatGuru } from '../kelas/repo';
import type { Kelas, Kit, Murid, Ulasan } from '../kelas/skema';
import { bahasaKelas } from '../pengesah';
import { labelSumberUlasan } from '../rakaman/label';
import { kiraPilihan, purataPeratus } from '../templat/pilihan';
import { ayatGuru, ayatPenutup } from './akhir';
import { mulaJana, type Mod } from './baris';
import { ulasanConfig } from './config';
import { suntingUlasan } from './jana';
import gayaKelas from '../kelas/Kelas.module.css';
import gaya from './Ulasan.module.css';

/** Tinggi awal medan ikut panjang teks (WebKit tiada `field-sizing`); medan masih boleh diregang. */
const barisTeks = (s: string) => Math.max(4, Math.ceil(s.length / 32) + 1);

interface Prop {
  kelas: Kelas;
  kit: Kit;
  murid: Murid;
  ulasan: Ulasan | undefined;
  namaLain: string[];
  mod: Mod;
  sibuk: boolean;
}

/** Pandangan satu murid (PRD §4.1 skrin 5): rekod di kiri, ulasan BM dan EN di kanan, bendera dengan sebab, jana semula, sunting terus. */
export const PaparanMurid = forwardRef<HTMLElement, Prop>(function PaparanMurid({ kelas, kit, murid, ulasan, namaLain, mod, sibuk }, ref) {
  const { t, bahasa } = useI18n();
  const [salin, setSalin] = useState<'ok' | 'ralat' | null>(null);
  const purata = purataPeratus(murid, kelas.komponen);
  const pilihan = kiraPilihan(murid, kelas, kit.band);
  const band = kit.band.find((b) => b.kod === pilihan?.band);
  const simpanTeks = async (b: 'ms' | 'en', nilai: string) => {
    if (!ulasan || nilai === ulasan.teks[b]) return;
    await db.ulasan.put(suntingUlasan(ulasan, { ...ulasan.teks, [b]: nilai }, { kelas, kit, murid, namaLain }));
  };
  const nama = murid.nama.trim() || t('ulasan.tanpa_nama');
  return (
    <section ref={ref} className={gaya.butiran} aria-labelledby="tajuk-murid-ulasan" tabIndex={-1}>
      <header className={gaya.kepalaMurid}>
        <h2 id="tajuk-murid-ulasan" className={gaya.subtajuk}>
          {nama}
        </h2>
        {ulasan ? (
          <span className={gaya.lencanaSumber} data-sumber={ulasan.sumber} data-rakaman={ulasan.rakaman ? '' : undefined}>
            {labelSumberUlasan(ulasan, t, bahasa)}
            {ulasan.disunting ? ` · ${t('ulasan.disunting')}` : ''}
          </span>
        ) : null}
      </header>
      <div className={gaya.duaLajur}>
        <dl className={gaya.rekod} aria-label={t('ulasan.rekod')}>
          {kelas.komponen.map((k) => (
            <div key={k.kod}>
              <dt>{k.nama}</dt>
              <dd>
                {murid.markah[k.kod] ?? t('ulasan.kosong')} / {k.maks}
              </dd>
            </div>
          ))}
          <div>
            <dt>{t('ulasan.purata')}</dt>
            <dd>{purata === null ? t('ulasan.kosong') : `${purata}%`}</dd>
          </div>
          <div>
            <dt>{t('ulasan.band')}</dt>
            <dd>{band ? (bahasa === 'ms' ? band.label_ms : band.label_en) : t('ulasan.kosong')}</dd>
          </div>
          <div>
            <dt>{t('ulasan.kehadiran')}</dt>
            <dd>{tulisKehadiran(murid.kehadiran) || t('ulasan.kosong')}</dd>
          </div>
          {murid.nota.trim() ? (
            <div className={gaya.penuh}>
              <dt>{t('ulasan.nota')}</dt>
              <dd>{murid.nota}</dd>
            </div>
          ) : null}
          {ulasan?.pilihan.pemerhatian?.length ? (
            <div className={gaya.penuh}>
              <dt>{t('ulasan.pemerhatian')}</dt>
              <dd data-ujian="pemerhatian">{ulasan.pilihan.pemerhatian.map((k) => t(`pemerhatian.kod.${k}` as KunciTeks)).join(' · ')}</dd>
            </div>
          ) : null}
        </dl>
        <div className={gaya.teks}>
          {!pilihan ? (
            <p className={gaya.mesej} data-jenis="ralat">
              {t('ulasan.perlu_dibetulkan')}{' '}
              <Pautan href={binaLaluan('murid', { id: kelas.id })}>{t('ulasan.ke_murid')}</Pautan>
            </p>
          ) : !ulasan ? (
            <p className={gayaKelas.lembut}>{t('ulasan.belum')}</p>
          ) : (
            <>
              {bahasaKelas(kelas.bahasa).map((b) => (
                <label key={`${ulasan.id}-${b}-${ulasan.teks[b]}`} className={gaya.medanTeks}>
                  <span>{t(`ulasan.teks.${b}` as KunciTeks)}</span>
                  <textarea lang={b} defaultValue={ulasan.teks[b]} rows={barisTeks(ulasan.teks[b])} onBlur={(e) => void simpanTeks(b, e.currentTarget.value)} />
                </label>
              ))}
              {/* D141: under the comments (they keep their place): the teacher's own sentence per language (this browser only;
                  regenerate never touches it), then the class closing line. */}
              {bahasaKelas(kelas.bahasa).map((b) => (
                <Fragment key={b}>
                  <label className={gaya.medanTeks}>
                    <span>{t(`ulasan.ayat_guru.${b}` as KunciTeks)}</span>
                    <textarea
                      lang={b}
                      rows={2}
                      maxLength={ulasanConfig.ayat_guru_maks_aksara}
                      defaultValue={ayatGuru(murid, b)}
                      data-ayat-guru={b}
                      onBlur={(e) => void simpanAyatGuru(murid.id, b, e.currentTarget.value)}
                    />
                  </label>
                  {ayatPenutup(kelas, murid.id, b) ? (
                    <p className={gaya.penutup} lang={b} data-penutup={b}>
                      {t('ulasan.penutup', { ayat: ayatPenutup(kelas, murid.id, b) })}
                    </p>
                  ) : null}
                </Fragment>
              ))}
              <p className={gaya.nota}>{t('ulasan.ayat_guru_nota', { n: ulasanConfig.ayat_guru_maks_aksara })}</p>
            </>
          )}
          {ulasan && ulasan.bendera.length > 0 ? (
            <ul className={gaya.bendera} aria-label={t('ulasan.bendera')}>
              {ulasan.bendera.map((f, i) => (
                <li key={i} data-tahap={f.tahap}>
                  {bahasa === 'ms' ? f.mesej_ms : f.mesej_en}
                </li>
              ))}
            </ul>
          ) : null}
          {pilihan ? (
            <div className={gayaKelas.barisButang}>
              {ulasan ? (
                <button type="button" className={gayaKelas.butangKedua} onClick={() => void salinTeks(teksSatuMurid(kelas, ulasan, murid)).then((ok) => setSalin(ok ? 'ok' : 'ralat'))}>
                  {t('ulasan.salin')}
                </button>
              ) : null}
              <button type="button" className={gayaKelas.butangKedua} disabled={sibuk} onClick={() => {
                  if (!ulasan?.disunting || window.confirm(t('ulasan.jana_semula.sahkan'))) void mulaJana(kelas.id, mod, { hanya: murid.id });
                }}>
                {t((ulasan ? `ulasan.jana_semula.${mod}` : `ulasan.jana_satu.${mod}`) as KunciTeks)}
              </button>
            </div>
          ) : null}
          <p role="status" className={gayaKelas.nota}>
            {salin === 'ok' ? t('eksport.salin_satu_siap') : salin === 'ralat' ? t('eksport.salin_gagal') : ''}
          </p>
        </div>
      </div>
    </section>
  );
});
