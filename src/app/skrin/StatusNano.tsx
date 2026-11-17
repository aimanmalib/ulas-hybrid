import { useI18n, type KunciTeks } from '../../i18n';
import { useStatusModel, type StatusModel } from '../../model/status';
import { ulasanConfig } from '../../ulasan/config';
import { perantiBoleh } from '../../ulasan/SkrinUlasan';
import { binaLaluan } from '../laluan';
import { Pautan } from '../navigasi';
import gaya from './Laman.module.css';

export type KeadaanNano = 'menyemak' | 'available' | 'downloadable' | 'downloading' | 'tiada';

/** Status laman utama (J8): Nano boleh dipakai aplikasi ini atau tidak. "Ada di Chrome tetapi Firebase belum dipasang" = tiada. */
export function keadaanNano(m: StatusModel): KeadaanNano {
  if (m.status === 'menyemak') return 'menyemak';
  if (!perantiBoleh(m)) return 'tiada';
  return m.status === 'unavailable' ? 'tiada' : m.status;
}

/** Lencana status model langsung (PRD §4.7, J8): ready / needs download / not in this browser, dengan jalan ke larian rakaman. */
export function StatusNano({ rakaman, sibuk, onRakaman }: { rakaman: boolean; sibuk: boolean; onRakaman: () => void }) {
  const { t } = useI18n();
  const model = useStatusModel();
  const k = keadaanNano(model);
  const p = model.status === 'downloading' && model.pecahan !== null ? Math.round(model.pecahan * 100) : 0;
  return (
    <section className={gaya.status} data-keadaan={k} aria-labelledby="status-nano">
      <p className={gaya.statusBaris}>
        <span className={gaya.titik} aria-hidden="true" />
        <span id="status-nano" className={gaya.statusLabel}>
          {t('laman.status.label')}
        </span>
        <strong role="status" className={gaya.statusNilai}>
          {t(`laman.status.${k}` as KunciTeks, { n: ulasanConfig.anggaran_minit_muat_turun, p })}
        </strong>
      </p>
      {k === 'tiada' ? (
        <p className={gaya.statusNota}>
          {t('laman.status.templat')}{' '}
          {rakaman ? (
            <button type="button" className={gaya.butangPautan} disabled={sibuk} onClick={onRakaman}>
              {t('laman.status.rakaman')}
            </button>
          ) : null}
        </p>
      ) : null}
      <Pautan className={gaya.pautanKecil} href={binaLaluan('had')}>
        {t('laman.status.kenapa')}
      </Pautan>
    </section>
  );
}
