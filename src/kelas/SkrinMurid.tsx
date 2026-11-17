import { useMemo, useState } from 'react';
import { appConfig, kelasConfig } from '../config';
import { useI18n } from '../i18n';
import { binaLaluan } from '../app/laluan';
import { Pautan } from '../app/navigasi';
import { BarisMurid, idBaris, julat } from './BarisMurid';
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

  const adaRalat = (i: number) => isu[i]!.some((x) => x.jenis === 'ralat');
  const adaAmaran = (i: number) => isu[i]!.some((x) => x.jenis === 'amaran');
  const bilRalat = isu.filter((_, i) => adaRalat(i)).length;
  const bilAmaran = isu.filter((_, i) => adaAmaran(i)).length;
  const penuh = murid.length >= appConfig.had_murid_kelas;
  const importTerbuka = bukaImport ?? murid.length === 0;

  return (
    <div data-lebar="jadual">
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
        {bilRalat > 0 ? (
          <button type="button" className={`${gaya.lompat} ${gaya.ralat}`} aria-describedby="lompat-nota" onClick={() => lompat(murid[isu.findIndex((_, i) => adaRalat(i))]!.id)}>
            {t('murid.kiraan_ralat', { n: bilRalat })}
          </button>
        ) : null}
        {bilAmaran > 0 ? (
          <button type="button" className={`${gaya.lompat} ${gaya.amaran}`} aria-describedby="lompat-nota" onClick={() => lompat(murid[isu.findIndex((_, i) => adaAmaran(i))]!.id)}>
            {t('murid.kiraan_amaran', { n: bilAmaran })}
          </button>
        ) : null}
        <span id="lompat-nota" className={gaya.tersorok}>
          {t('murid.lompat')}
        </span>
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
                      {julat(k)}
                    </span>
                  </th>
                ))}
                <th scope="col">{t('murid.lajur.kehadiran')}</th>
                <th scope="col">{t('murid.lajur.nota')}</th>
                <th scope="col">
                  <span className={gaya.tersorok}>{t('murid.lajur.tindakan')}</span>
                </th>
              </tr>
            </thead>
            {murid.map((m, i) => (
              <BarisMurid key={m.id} no={i + 1} murid={m} komponen={kelas.komponen} isu={isu[i] ?? []} />
            ))}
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
    </div>
  );
}

/** Tatal ke murid dan fokus medan bermasalah pertama (WebKit mengabaikan scroll-margin, jadi tatal dahulu, fokus tanpa tatal). */
function lompat(id: string) {
  const baris = document.getElementById(idBaris(id));
  if (!baris) return;
  // Kad telefon yang dilipat dibuka dahulu (J8): medan berisu mesti kelihatan sebelum menerima fokus.
  const butiran = baris.querySelector<HTMLButtonElement>('[data-butiran]');
  const lipat = !baris.hasAttribute('data-buka') && butiran !== null && butiran.getClientRects().length > 0;
  if (lipat) butiran.click();
  const fokus = () => {
    const medan = baris.querySelector<HTMLElement>('[data-isu="ralat"]') ??
      baris.querySelector<HTMLElement>('[data-isu="amaran"]') ??
      baris.querySelector<HTMLElement>('input');
    baris.scrollIntoView({ block: 'center' });
    medan?.focus({ preventScroll: true });
  };
  if (lipat) requestAnimationFrame(fokus);
  else fokus();
}
