import { lazy, Suspense, useEffect, useRef } from 'react';
import { appConfig } from '../config';
import { useI18n, type KunciTeks } from '../i18n';
import { binaLaluan, type Padanan } from './laluan';
import { Pautan, useLaluan } from './navigasi';
import { useDalamTalian } from './talian';
import { useTema } from './tema';
import { Laman } from './skrin/Laman';
import { SkrinRangka } from './skrin/SkrinRangka';
import gaya from './App.module.css';

// P5h (PRD §2.2 Lighthouse): hanya Laman dalam bundle awal; skrin lain dimuat bila dibuka (Dexie, kit, pengesah, eksport).
const SkrinMurid = lazy(() => import('../kelas/SkrinMurid').then((m) => ({ default: m.SkrinMurid })));
const SkrinKonteks = lazy(() => import('../kelas/SkrinKonteks').then((m) => ({ default: m.SkrinKonteks })));
const SkrinKeluar = lazy(() => import('../keluar/SkrinKeluar').then((m) => ({ default: m.SkrinKeluar })));
const SkrinKit = lazy(() => import('../kit/SkrinKit').then((m) => ({ default: m.SkrinKit })));
const SkrinUlasan = lazy(() => import('../ulasan/SkrinUlasan').then((m) => ({ default: m.SkrinUlasan })));
const SkrinEksport = lazy(() => import('../eksport/SkrinEksport').then((m) => ({ default: m.SkrinEksport })));
const SkrinHad = lazy(() => import('./skrin/SkrinHad').then((m) => ({ default: m.SkrinHad })));
const SkrinJuri = lazy(() => import('./skrin/SkrinJuri').then((m) => ({ default: m.SkrinJuri })));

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
          <div className={gaya.jenamaBaris}>
            <Pautan className={gaya.jenama} href="/">
              <img className={gaya.tanda} src="/favicon.svg" alt="" width={28} height={28} />
              {t('app.nama')}
            </Pautan>
            <span className={gaya.slogan}>{t('app.slogan')}</span>
          </div>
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
        <Suspense fallback={<p className={gaya.memuat}>{t('app.memuat')}</p>}>
          <Skrin nama={padanan.nama} param={padanan.param} laluan={padanan.laluan} />
        </Suspense>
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
  if (nama === 'juri') return <SkrinJuri />;
  return <SkrinRangka nama={nama} laluan={laluan} />;
}
