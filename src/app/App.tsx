import { useEffect, useRef } from 'react';
import { appConfig } from '../config';
import { useI18n, type KunciTeks } from '../i18n';
import { binaLaluan } from './laluan';
import { Pautan, useLaluan } from './navigasi';
import { useTema } from './tema';
import { Laman } from './skrin/Laman';
import { SkrinRangka } from './skrin/SkrinRangka';
import gaya from './App.module.css';

export function App() {
  const { t, bahasa, tukarBahasa } = useI18n();
  const [tema, tukarTema] = useTema();
  const padanan = useLaluan();
  const utama = useRef<HTMLElement>(null);
  const laluanAwal = useRef(padanan.laluan);

  // Selepas navigasi dalaman, bawa fokus ke kandungan supaya pembaca skrin mendengar skrin baharu.
  useEffect(() => {
    if (padanan.laluan === laluanAwal.current) return;
    laluanAwal.current = padanan.laluan;
    utama.current?.focus();
    window.scrollTo(0, 0);
  }, [padanan.laluan]);

  return (
    <>
      <a className={gaya.langkau} href="#kandungan">
        {t('app.langkau')}
      </a>
      <header className={gaya.kepala}>
        <div className={gaya.kepalaDalam}>
          <Pautan className={gaya.jenama} href="/">
            {t('app.nama')}
          </Pautan>
          <div className={gaya.pilihan}>
            <fieldset className={gaya.kumpulan}>
              <legend>{t('app.bahasa')}</legend>
              {appConfig.bahasa.map((b) => (
                <button
                  key={b}
                  type="button"
                  className={gaya.togol}
                  aria-pressed={bahasa === b}
                  lang={b}
                  onClick={() => tukarBahasa(b)}
                >
                  {t(`app.bahasa.${b}` as KunciTeks)}
                </button>
              ))}
            </fieldset>
            <fieldset className={gaya.kumpulan}>
              <legend>{t('app.tema')}</legend>
              {appConfig.tema.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={gaya.togol}
                  aria-pressed={tema === m}
                  onClick={() => tukarTema(m)}
                >
                  {t(`app.tema.${m}` as KunciTeks)}
                </button>
              ))}
            </fieldset>
          </div>
        </div>
      </header>
      <main id="kandungan" ref={utama} tabIndex={-1} className={gaya.utama}>
        {padanan.nama === 'laman' ? <Laman /> : <SkrinRangka nama={padanan.nama} laluan={padanan.laluan} />}
      </main>
      <footer className={gaya.kaki}>
        <nav aria-label={t('app.navigasi')} className={gaya.pilihan}>
          <Pautan href={binaLaluan('keluar')}>{t('nav.keluar')}</Pautan>
          <Pautan href={binaLaluan('had')}>{t('nav.had')}</Pautan>
        </nav>
      </footer>
    </>
  );
}
