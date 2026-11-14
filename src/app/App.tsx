import { useEffect, useRef } from 'react';
import { appConfig } from '../config';
import { useI18n, type KunciTeks } from '../i18n';
import { binaLaluan, type Padanan } from './laluan';
import { Pautan, useLaluan } from './navigasi';
import { useDalamTalian } from './talian';
import { useTema } from './tema';
import { Laman } from './skrin/Laman';
import { SkrinRangka } from './skrin/SkrinRangka';
import { SkrinMurid } from '../kelas/SkrinMurid';
import { SkrinKonteks } from '../kelas/SkrinKonteks';
import { SkrinKeluar } from '../keluar/SkrinKeluar';
import { SkrinKit } from '../kit/SkrinKit';
import { SkrinUlasan } from '../ulasan/SkrinUlasan';
import { SkrinEksport } from '../eksport/SkrinEksport';
import { SkrinHad } from './skrin/SkrinHad';
import gaya from './App.module.css';

export function App() {
  const { t, bahasa, tukarBahasa } = useI18n();
  const [tema, tukarTema] = useTema();
  const padanan = useLaluan();
  const dalamTalian = useDalamTalian();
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
      <div role="status" className={gaya.talian}>
        {dalamTalian ? null : <p className={gaya.luarTalian}>{t('app.luar_talian')}</p>}
      </div>
      <main id="kandungan" ref={utama} tabIndex={-1} className={gaya.utama}>
        <Skrin nama={padanan.nama} param={padanan.param} laluan={padanan.laluan} />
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

function Skrin({ nama, param, laluan }: Padanan) {
  if (nama === 'laman') return <Laman />;
  if (nama === 'murid') return <SkrinMurid id={param.id!} />;
  if (nama === 'konteks') return <SkrinKonteks id={param.id!} />;
  if (nama === 'kit') return <SkrinKit id={param.id!} />;
  if (nama === 'ulasan') return <SkrinUlasan id={param.id!} />;
  if (nama === 'eksport') return <SkrinEksport id={param.id!} />;
  if (nama === 'keluar') return <SkrinKeluar />;
  if (nama === 'had') return <SkrinHad />;
  return <SkrinRangka nama={nama} laluan={laluan} />;
}
