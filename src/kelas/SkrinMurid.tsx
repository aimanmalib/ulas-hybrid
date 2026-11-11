import { useMemo, useState } from 'react';
import { appConfig, kelasConfig } from '../config';
import { useI18n } from '../i18n';
import { binaLaluan } from '../app/laluan';
import { Pautan } from '../app/navigasi';
import { BarisMurid } from './BarisMurid';
import { KelasTiada, LangkahKelas } from './LangkahKelas';
import { PanelImport } from './PanelImport';
import { useKelas } from './guna';
import { kemaskiniKelas, muridBaharu, simpanMurid } from './repo';
import { sahkanMurid } from './sahkan';
import gaya from './Kelas.module.css';

export function SkrinMurid({ id }: { id: string }) {
  const { t } = useI18n();
  const muatan = useKelas(id);
  const [bukaImport, setBukaImport] = useState<boolean | null>(null);
  const data = muatan.status === 'sedia' ? muatan.nilai : null;
  const isu = useMemo(
    () => (data?.kelas ? data.murid.map((m) => sahkanMurid(m, data.kelas!, data.murid)) : []),
    [data],
  );

  if (!data) return <p className={gaya.lembut}>{t('kelas.memuat')}</p>;
  const { kelas, murid } = data;
  if (!kelas) return <KelasTiada />;

  const bilRalat = isu.filter((i) => i.some((x) => x.jenis === 'ralat')).length;
  const bilAmaran = isu.filter((i) => i.some((x) => x.jenis === 'amaran')).length;
  const penuh = murid.length >= appConfig.had_murid_kelas;
  const importTerbuka = bukaImport ?? murid.length === 0;

  return (
    <>
      <LangkahKelas id={id} semasa="murid" />
      <h1 className={gaya.tajuk}>{t('murid.tajuk')}</h1>
      <p className={gaya.lembut}>{t('murid.ringkasan')}</p>

      <div className={gaya.medanKelas}>
        <label htmlFor="nama-kelas" className={gaya.label}>
          {t('kelas.nama')}
        </label>
        <input
          id="nama-kelas"
          defaultValue={kelas.nama}
          key={kelas.id}
          maxLength={kelasConfig.nama_maks_aksara}
          placeholder={t('kelas.nama_contoh')}
          onBlur={(e) => e.target.value.trim() !== kelas.nama && void kemaskiniKelas(id, { nama: e.target.value.trim() })}
        />
      </div>

      <p className={gaya.kiraan} role="status">
        <span>{t('murid.kiraan', { n: murid.length, had: appConfig.had_murid_kelas })}</span>
        {bilRalat > 0 ? <span className={gaya.ralat}>{t('murid.kiraan_ralat', { n: bilRalat })}</span> : null}
        {bilAmaran > 0 ? <span className={gaya.amaran}>{t('murid.kiraan_amaran', { n: bilAmaran })}</span> : null}
      </p>
      {bilAmaran > 0 ? <p className={gaya.nota}>{t('murid.amaran_nota')}</p> : null}

      {importTerbuka ? (
        <PanelImport kelasId={id} bilSedia={murid.length} padaSiap={() => setBukaImport(false)} />
      ) : (
        <button type="button" className={gaya.butangKedua} onClick={() => setBukaImport(true)}>
          {t('import.buka')}
        </button>
      )}

      {kelas.komponen.length === 0 && murid.length === 0 ? null : (
        <div className={gaya.bungkusJadual} tabIndex={0} role="region" aria-labelledby="jadual-murid-kapsyen">
          <table className={gaya.jadual}>
            <caption id="jadual-murid-kapsyen">{t('murid.jadual', { kelas: kelas.nama || t('kelas.tanpa_nama') })}</caption>
            <thead>
              <tr>
                <th scope="col">{t('murid.lajur.no')}</th>
                <th scope="col">{t('murid.lajur.nama')}</th>
                {kelas.komponen.map((k) => (
                  <th scope="col" key={k.kod}>
                    {k.nama}
                    <span className={gaya.julat}>
                      {k.min}–{k.maks}
                    </span>
                  </th>
                ))}
                <th scope="col">{t('murid.lajur.kehadiran')}</th>
                <th scope="col">{t('murid.lajur.nota')}</th>
                <th scope="col">{t('murid.lajur.semakan')}</th>
                <th scope="col">
                  <span className={gaya.tersorok}>{t('murid.lajur.tindakan')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {murid.map((m, i) => (
                <BarisMurid key={m.id} no={i + 1} murid={m} komponen={kelas.komponen} isu={isu[i] ?? []} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className={gaya.barisButang}>
        <button
          type="button"
          className={gaya.butangKedua}
          disabled={penuh}
          onClick={() => void simpanMurid(muridBaharu(id, kelas.komponen))}
        >
          {t('murid.tambah')}
        </button>
        {penuh ? <span className={gaya.nota}>{t('murid.penuh', { had: appConfig.had_murid_kelas })}</span> : null}
        <Pautan className={gaya.butang} href={binaLaluan('konteks', { id })}>
          {t('murid.seterusnya')}
        </Pautan>
      </div>
    </>
  );
}
