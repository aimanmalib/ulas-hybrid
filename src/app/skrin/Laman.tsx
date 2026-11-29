import { useEffect, useState } from 'react';
import { kelasConfig, lamanConfig } from '../../config';
import { useI18n, type KunciTeks } from '../../i18n';
import { binaLaluan } from '../laluan';
import { Pautan, pergi } from '../navigasi';
import { RajahData } from './RajahData';
import { StatusNano } from './StatusNano';
import gaya from './Laman.module.css';

// P5h: Dexie dan kelas contoh penuh dimuat bila guru menekan butang (chunk berasingan); laman membaca ringkasan ringan sahaja.
const repo = () => import('../../kelas/repo');

const PRIVASI = ['laman.privasi.1', 'laman.privasi.2', 'laman.privasi.3'] as const;
const LANGKAH = [1, 2, 3] as const;
const SOAL = [1, 2, 3, 4] as const;

/** Bilangan murid kelas contoh (dari fail) dan sama ada larian rakaman wujud untuknya. */
function useInfoContoh(nama: string) {
  const [info, setInfo] = useState<{ nama: string; bilangan: number; rakaman: boolean } | null>(null);
  useEffect(() => {
    let hidup = true;
    void import('../../kelas/infoContoh')
      .then((m) => m.infoContoh(nama))
      .then((i) => ({ nama, bilangan: i.bilangan, rakaman: i.rakaman }))
      .then((i) => hidup && setInfo(i))
      .catch((e: unknown) => console.error(e));
    return () => {
      hidup = false;
    };
  }, [nama]);
  return info?.nama === nama ? info : null;
}

/**
 * J24: tangkapan produk SEBENAR (scripts/aset-laman.py), satu fail setiap bahasa dan tema. Kedua-dua <img> wujud; CSS
 * memapar yang sepadan dengan tema (data-tema atau prefers-color-scheme), dan pelayar tidak memuat <img> lazy yang tersembunyi.
 */
function Tangkapan({ nama, alt }: { nama: string; alt: string }) {
  const { bahasa } = useI18n();
  const { potong, media_telefon } = lamanConfig.aset;
  const tinggi = (s?: { h: number | { en: number; ms: number } }) => (typeof s?.h === 'object' ? s.h[bahasa] : s?.h);
  const saiz = potong[nama];
  // R65 (J65): tangkapan telefon sendiri (ulasan pada saiz terbaca), bukan skrin desktop yang dikecilkan ke satu pertiga.
  const telefon = potong[`${nama}-telefon`];
  const atribut = { width: saiz?.w, height: tinggi(saiz), loading: 'lazy', decoding: 'async' } as const;
  return (
    <>
      {(['terang', 'gelap'] as const).map((tema) => {
        const imej = (
          <img
            key={tema}
            className={tema === 'terang' ? gaya.imejTerang : gaya.imejGelap}
            src={`/laman/${nama}-${bahasa}-${tema}.webp`}
            alt={alt}
            {...atribut}
          />
        );
        return telefon ? (
          <picture key={tema} className={gaya.gambar}>
            <source
              media={media_telefon}
              srcSet={`/laman/${nama}-telefon-${bahasa}-${tema}.webp`}
              width={telefon.w}
              height={tinggi(telefon)}
            />
            {imej}
          </picture>
        ) : (
          imej
        );
      })}
    </>
  );
}

/** Laman utama (PRD §4.1 skrin 1, J8, J24): janji, status Nano langsung, CTA kelas contoh, produk berbingkai, cara kerja, angka, rajah data, jawapan ringkas. */
export function Laman() {
  const { t, bahasa } = useI18n();
  const [sibuk, setSibuk] = useState(false);
  const [ralat, setRalat] = useState(false);
  const namaContoh = kelasConfig.contoh_ikut_bahasa[bahasa];
  const info = useInfoContoh(namaContoh);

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
    <div className={gaya.laman} data-lebar="jadual">
      <div className={gaya.wira}>
        <div className={gaya.wiraTeks}>
          <h1 className={gaya.janji}>{t('laman.tajuk')}</h1>
          <p className={gaya.lede}>{t('laman.lede')}</p>
          <div className={gaya.tindakan}>
            <button type="button" className={gaya.cta} disabled={sibuk} onClick={() => void buka(async () => (await repo()).muatContoh(namaContoh))}>
              {t('laman.contoh')}
              {info ? <span className={gaya.ctaBilangan}> {t('laman.contoh_bilangan', { n: info.bilangan })}</span> : null}
            </button>
            {/* R58 (juri J58): the recorded run is one click from the first screen in every Gemini Nano state; /judge plays it. */}
            {info?.rakaman ? (
              <Pautan className={gaya.ctaKedua} href={binaLaluan('juri')}>
                {t('laman.rakaman')}
              </Pautan>
            ) : null}
            <button type="button" className={gaya.butangPautan} disabled={sibuk} onClick={() => void buka(async () => (await repo()).ciptaKelas())}>
              {t('laman.mula')}
            </button>
          </div>
          {ralat ? (
            <p role="alert" className={gaya.ralat}>
              {t('laman.ralat_muat')}
            </p>
          ) : null}
          <StatusNano />
          {lamanConfig.video_youtube ? (
            <a className={gaya.pautanKecil} href={lamanConfig.video_youtube} rel="noopener">
              {t('laman.video')}
            </a>
          ) : null}
        </div>
        <figure className={gaya.produk} aria-labelledby="wira-kapsyen">
          <div className={gaya.bingkai}>
            <div className={gaya.bingkaiBar} aria-hidden="true">
              <span className={gaya.titikBar} />
              <span className={gaya.titikBar} />
              <span className={gaya.titikBar} />
              <span className={gaya.alamat}>{new URL(lamanConfig.url_laman).host}</span>
            </div>
            <Tangkapan nama="wira" alt={t('laman.tangkap.alt')} />
          </div>
          <figcaption id="wira-kapsyen" className={gaya.kapsyen}>{t('laman.tangkap.kapsyen')}</figcaption>
        </figure>
      </div>

      <section className={gaya.cara} aria-labelledby="cara-tajuk">
        <h2 id="cara-tajuk" className={gaya.tajukBahagian}>
          {t('laman.cara.tajuk')}
        </h2>
        <ol className={gaya.langkah}>
          {LANGKAH.map((n) => (
            <li key={n} className={gaya.satuLangkah}>
              <div className={gaya.imejLangkah}>
                <Tangkapan nama={`langkah-${n}`} alt={t(`laman.cara.${n}.alt` as KunciTeks)} />
              </div>
              <p className={gaya.teksLangkah}>
                <strong>{t(`laman.cara.${n}.tajuk` as KunciTeks)}</strong> {t(`laman.cara.${n}.teks` as KunciTeks)}
              </p>
            </li>
          ))}
        </ol>
        <p className={gaya.ukur}>
          <span className={gaya.ukurBaris}>{t('laman.ukur.baris')}</span>
          {lamanConfig.pautan_ukuran ? (
            <a className={gaya.ukurPautan} href={lamanConfig.pautan_ukuran} rel="noopener">
              {t('laman.ukur.pautan')}
            </a>
          ) : (
            <span className={gaya.ukurPautan}>{t('laman.ukur.fail')}</span>
          )}
        </p>
      </section>

      <RajahData />

      <section className={gaya.soal}>
        {SOAL.map((n) => (
          <div key={n} className={gaya.satuSoal}>
            <h2>{t(`laman.soal.${n}.tajuk` as KunciTeks)}</h2>
            <p>{t(`laman.soal.${n}.teks` as KunciTeks)}</p>
          </div>
        ))}
      </section>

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
