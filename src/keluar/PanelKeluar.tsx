import { useId, useState } from 'react';
import { keluarConfig } from '../config';
import { useI18n, type KunciTeks } from '../i18n';
import { pratonton } from './hantarAwan';
import { binaKitRequest } from './permintaan';
import { kunciJenis, kunciMedan } from './teks';
import type { Murid } from '../kelas/skema';
import gayaKelas from '../kelas/Kelas.module.css';
import gaya from './Keluar.module.css';

type Konteks = Parameters<typeof binaKitRequest>[0];

/** Butang "Semak apa yang keluar" (PRD §4.1 skrin 3): payload tepat, bait, medan murid 0, dan apa yang akan disekat. */
export function PanelKeluar({ konteks, murid }: { konteks: Konteks; murid: Pick<Murid, 'nama' | 'markah'>[] }) {
  const { t } = useI18n();
  const id = useId();
  const [buka, setBuka] = useState(false);
  return (
    <div>
      <button type="button" className={gayaKelas.butangKedua} aria-expanded={buka} aria-controls={id} onClick={() => setBuka(!buka)}>
        {t(buka ? 'keluar.panel_tutup' : 'keluar.panel_buka')}
      </button>
      {buka ? <Isi id={id} konteks={konteks} murid={murid} /> : null}
    </div>
  );
}

function Isi({ id, konteks, murid }: { id: string; konteks: Konteks; murid: Pick<Murid, 'nama' | 'markah'>[] }) {
  const { t } = useI18n();
  const p = pratonton(binaKitRequest(konteks, murid), murid.map((m) => m.nama));
  return (
    <section id={id} className={gaya.panel} data-status={p.status} aria-labelledby={`${id}-tajuk`}>
      <h2 id={`${id}-tajuk`}>{t('keluar.panel_tajuk')}</h2>
      <p role="status" className={gaya.status} data-status={p.status}>
        {t(`keluar.status.${p.status}` as KunciTeks, 'padanan' in p ? { n: p.padanan.length, bait: p.bait, had: keluarConfig.had_bait_permintaan } : undefined)}
      </p>
      {p.status === 'tidak_sah' ? (
        <ul className={gaya.padanan}>
          {p.isu.map((i) => (
            <li key={i}>
              <code>{i}</code>
            </li>
          ))}
        </ul>
      ) : (
        <>
          {p.padanan.length > 0 ? (
            <ul className={gaya.padanan}>
              {p.padanan.map((m, i) => (
                <li key={i}>
                  {t('keluar.padanan', { jenis: t(kunciJenis(m)), nilai: m.nilai, medan: t(kunciMedan(m.medan)) })}
                </li>
              ))}
            </ul>
          ) : null}
          <dl className={gaya.angka}>
            <div>
              <dt>{t('keluar.bait')}</dt>
              <dd>{p.bait}</dd>
            </div>
            <div>
              <dt>{t('keluar.medan_murid')}</dt>
              <dd className={p.medanMurid === 0 ? gaya.sifar : undefined}>{p.medanMurid}</dd>
            </div>
            <div>
              <dt>{t('keluar.bilangan_murid')}</dt>
              <dd>{p.payload.bilangan_murid}</dd>
            </div>
          </dl>
          <p className={gayaKelas.nota}>{t('keluar.agregat')}</p>
          <pre className={gaya.payload} tabIndex={0} aria-label={t('keluar.payload')}>
            {JSON.stringify(p.payload, null, 2)}
          </pre>
        </>
      )}
    </section>
  );
}
