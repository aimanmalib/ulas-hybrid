import { useState } from 'react';
import { useI18n, type KunciTeks } from '../i18n';
import { useKueri } from '../kelas/guna';
import gayaKelas from '../kelas/Kelas.module.css';
import { keluarConfig } from '../config';
import { ujiPengawal, type HasilUjianPengawal } from './hantarAwan';
import { kosongkanLog, senaraiLog } from './log';
import { MEDAN_DIBENARKAN, MEDAN_DIBENARKAN_UBAH_FRASA } from './permintaan';
import gaya from './Keluar.module.css';

/** Skrin `/keluar` (PRD §4.1 skrin 7): log setiap permintaan awan (kekal merentas muat semula, J4) dan medan yang dibenarkan keluar. */
export function SkrinKeluar() {
  const { t, bahasa } = useI18n();
  const muatan = useKueri(() => senaraiLog(), []);
  const [soalKosong, setSoalKosong] = useState(false);
  const [ujian, setUjian] = useState<HasilUjianPengawal | 'menguji' | null>(null);
  const log = muatan.status === 'sedia' ? muatan.nilai : [];
  const medanMurid = log.reduce((j, r) => j + r.medan_murid, 0);
  const masa = new Intl.DateTimeFormat(bahasa === 'ms' ? 'ms-MY' : 'en-GB', { dateStyle: 'medium', timeStyle: 'medium' });
  return (
    <>
      <h1 className={gayaKelas.tajuk}>{t('keluar.tajuk')}</h1>
      <p className={gayaKelas.lembut}>{t('keluar.ringkasan')}</p>
      <dl className={gaya.angka}>
        <div>
          <dt>{t('keluar.kiraan_permintaan')}</dt>
          <dd>{log.length}</dd>
        </div>
        <div>
          <dt>{t('keluar.medan_murid_dihantar')}</dt>
          <dd className={medanMurid === 0 ? gaya.sifar : undefined}>{medanMurid}</dd>
        </div>
      </dl>
      <section className={gaya.seksyen} aria-labelledby="keluar-pengawal">
        <h2 id="keluar-pengawal">{t('keluar.pengawal_tajuk')}</h2>
        <p className={gayaKelas.lembut}>{t('keluar.pengawal_ringkasan')}</p>
        <pre className={gaya.payload} tabIndex={0} aria-label={t('keluar.pengawal_rekod')}>
          {JSON.stringify(JSON.parse(keluarConfig.pengawal.ujian_rekod), null, 2)}
        </pre>
        <div className={gayaKelas.barisButang}>
          <button
            type="button"
            className={gayaKelas.butangKedua}
            disabled={ujian === 'menguji'}
            onClick={() => {
              setUjian('menguji');
              void ujiPengawal().then(setUjian);
            }}
          >
            {t('keluar.pengawal_uji')}
          </button>
        </div>
        <p className={gaya.status} role="status" data-status={ujian === null || ujian === 'menguji' ? undefined : `pengawal_${ujian.status}`}>
          {ujian === null || ujian === 'menguji' ? null : t(`keluar.pengawal_hasil.${ujian.status}`)}
        </p>
      </section>
      <section className={gaya.seksyen} aria-labelledby="keluar-log">
        <h2 id="keluar-log">{t('keluar.log_tajuk')}</h2>
        {log.length === 0 ? null : soalKosong ? (
          <div className={gayaKelas.barisButang} role="group" aria-label={t('keluar.kosongkan')}>
            <p className={gayaKelas.nota}>{t('keluar.kosongkan_soal', { n: log.length })}</p>
            <button type="button" className={gayaKelas.butangKedua} onClick={() => void kosongkanLog().then(() => setSoalKosong(false))}>
              {t('keluar.kosongkan_ya')}
            </button>
            <button type="button" className={gayaKelas.butangTeks} onClick={() => setSoalKosong(false)}>
              {t('keluar.kosongkan_batal')}
            </button>
          </div>
        ) : (
          <div className={gayaKelas.barisButang}>
            <button type="button" className={gayaKelas.butangKedua} onClick={() => setSoalKosong(true)}>
              {t('keluar.kosongkan')}
            </button>
          </div>
        )}
        {muatan.status === 'memuat' ? null : log.length === 0 ? (
          <p className={gayaKelas.nota}>{t('keluar.log_kosong')}</p>
        ) : (
          <ol className={gaya.log}>
            {log.map((r) => (
              <li key={r.id}>
                <details className={gaya.rekod} data-status={r.status}>
                  <summary>
                    <time dateTime={new Date(r.masa).toISOString()}>{masa.format(r.masa)}</time>
                    <span className={gaya.lencana}>{t(`keluar.log_status.${r.status}` as KunciTeks)}</span>
                    <span>{t('keluar.log_saiz', { n: r.saiz })}</span>
                    <span>{r.model}</span>
                    <span>{t('keluar.log_medan_murid', { n: r.medan_murid })}</span>
                  </summary>
                  <p className={gayaKelas.nota}>{r.url}</p>
                  {r.status === 'config' ? <p className={gayaKelas.nota}>{t('keluar.log_config')}</p> : null}
                  {r.payload ? (
                    <pre className={gaya.payload} tabIndex={0} aria-label={t('keluar.payload')}>
                      {JSON.stringify(JSON.parse(r.payload), null, 2)}
                    </pre>
                  ) : r.status === 'config' ? null : (
                    <p className={gayaKelas.nota}>{t('keluar.log_tiada_payload')}</p>
                  )}
                </details>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section className={gaya.seksyen} aria-labelledby="keluar-benar">
        <h2 id="keluar-benar">{t('keluar.benar_tajuk')}</h2>
        <p className={gayaKelas.lembut}>{t('keluar.benar_ringkasan')}</p>
        <ul className={gaya.benar}>
          {MEDAN_DIBENARKAN.map((m) => (
            <li key={m}>
              <code>{m}</code> {t(`keluar.medan.${m}` as KunciTeks)}
            </li>
          ))}
        </ul>
        <p className={gayaKelas.lembut}>{t('keluar.benar_ubah')}</p>
        <ul className={gaya.benar}>
          {MEDAN_DIBENARKAN_UBAH_FRASA.map((m) => (
            <li key={m}>
              <code>{m}</code> {t(`keluar.medan.${m}` as KunciTeks)}
            </li>
          ))}
        </ul>
        <p className={gayaKelas.lembut}>{t('keluar.benar_sekat')}</p>
      </section>
    </>
  );
}
