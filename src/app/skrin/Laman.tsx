import { useEffect, useState } from 'react';
import { kelasConfig } from '../../config';
import { useI18n } from '../../i18n';
import { binaLaluan } from '../laluan';
import { Pautan, pergi } from '../navigasi';
import { RajahData } from './RajahData';
import { StatusNano } from './StatusNano';
import gaya from './Laman.module.css';

// P5h: Dexie, kelas contoh dan rakaman dimuat selepas lukisan pertama (chunk berasingan), bukan dalam bundle awal.
const repo = () => import('../../kelas/repo');
const rakaman = () => import('../../rakaman/main');

const PRIVASI = ['laman.privasi.1', 'laman.privasi.2', 'laman.privasi.3'] as const;

/** Bilangan murid kelas contoh (dari fail) dan sama ada larian rakaman wujud untuknya. */
function useInfoContoh(nama: string) {
  const [info, setInfo] = useState<{ nama: string; bilangan: number; rakaman: boolean } | null>(null);
  useEffect(() => {
    let hidup = true;
    void repo()
      .then((r) => r.infoContoh(nama))
      .then(async (i) => ({ nama, bilangan: i.bilangan, rakaman: (await (await rakaman()).cariRakaman(i.kelasId)) !== null }))
      .then((i) => hidup && setInfo(i))
      .catch((e: unknown) => console.error(e));
    return () => {
      hidup = false;
    };
  }, [nama]);
  return info?.nama === nama ? info : null;
}

/** Laman utama (PRD §4.1 skrin 1, J8): satu ayat, status Nano langsung, CTA kelas contoh, rajah aliran data, privasi ringkas. */
export function Laman() {
  const { t, bahasa } = useI18n();
  const [sibuk, setSibuk] = useState(false);
  const [ralat, setRalat] = useState(false);
  const namaContoh = kelasConfig.contoh_ikut_bahasa[bahasa];
  const info = useInfoContoh(namaContoh);

  async function buka(cipta: () => Promise<{ id: string }>, skrin: 'murid' | 'ulasan' = 'murid') {
    setSibuk(true);
    setRalat(false);
    try {
      const kelas = await cipta();
      pergi(binaLaluan(skrin, { id: kelas.id }));
    } catch (e) {
      console.error(e);
      setRalat(true);
      setSibuk(false);
    }
  }

  return (
    <div className={gaya.laman}>
      <div className={gaya.wira}>
        <h1 className={gaya.janji}>{t('laman.tajuk')}</h1>
        <div className={gaya.tindakan}>
          <button type="button" className={gaya.cta} disabled={sibuk} onClick={() => void buka(async () => (await repo()).muatContoh(namaContoh))}>
            {t('laman.contoh')}
            {info ? <span className={gaya.ctaBilangan}> {t('laman.contoh_bilangan', { n: info.bilangan })}</span> : null}
          </button>
          <button type="button" className={gaya.ctaKedua} disabled={sibuk} onClick={() => void buka(async () => (await repo()).ciptaKelas())}>
            {t('laman.mula')}
          </button>
        </div>
        {ralat ? (
          <p role="alert" className={gaya.ralat}>
            {t('laman.ralat_muat')}
          </p>
        ) : null}
        <StatusNano rakaman={info?.rakaman ?? false} sibuk={sibuk} onRakaman={() => void buka(async () => (await repo()).muatContoh(namaContoh), 'ulasan')} />
      </div>
      <RajahData />
      <section className={gaya.privasi} aria-labelledby="privasi-tajuk">
        <h2 id="privasi-tajuk">{t('laman.privasi.tajuk')}</h2>
        <ul>
          {PRIVASI.map((k) => (
            <li key={k}>{t(k)}</li>
          ))}
        </ul>
        <p className={gaya.pautanPrivasi}>
          <Pautan href={binaLaluan('keluar')}>{t('laman.pautan.keluar')}</Pautan>
          <Pautan href={binaLaluan('had')}>{t('laman.pautan.had')}</Pautan>
        </p>
      </section>
    </div>
  );
}
