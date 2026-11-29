import { useState } from 'react';
import { binaLaluan } from '../app/laluan';
import { pergi } from '../app/navigasi';
import { useI18n } from '../i18n';
import { useKueri } from '../kelas/guna';
import type { Kit } from '../kelas/skema';
import { batalKit, mulaTulisKit } from '../kit/kerja';
import { SEBAB_RAKAMAN } from '../kit/tulisKit';
import { jedaJana } from '../ulasan/baris';
import { chromeUtama, tarikhRakaman } from './label';
import { cariRakaman, mainRakaman } from './main';
import type { Rakaman } from './skema';
import gayaKelas from '../kelas/Kelas.module.css';
import gaya from './Rakaman.module.css';

/**
 * Panel larian rakaman (J3). Kelas ada rakaman + `tawar` (Nano tiada di pelayar ini, atau awan tidak menulis kit) = butang "Play the recorded
 * run". Kit semasa ialah rakaman = nota jujur (tarikh, Chrome, pengesah semasa) + butang "Run live instead" (tulis kit awan sekarang).
 */
export function PanelRakaman(p: {
  kelasId: string;
  kit?: Kit;
  tawar: boolean;
  tempat: 'kit' | 'ulasan';
  /** J31: kit sedang ditulis; teks tawaran menyebut bahawa memainkan rakaman menghentikan cubaan semasa. */
  menunggu?: boolean;
  /** R58 (juri J58): satu percubaan awan untuk kit ini sudah gagal; tanpanya dan tanpa kit, teks tawaran skrin kit adalah neutral. */
  cubaGagal?: boolean;
  /** R58: Gemini Nano ada dalam pelayar ini tetapi belum dimuat turun (teks tawaran skrin ulasan menyebutnya, bukan "tiada"). */
  nanoMuat?: boolean;
  /** R63: teks pengantar skrin, dipindah ke dalam <details> bila kit semasa ialah rakaman. */
  pengantar?: string;
  /** Sumber rakaman (lalai fail `data/rakaman/`); diganti dalam ujian. */
  cari?: (kelasId: string) => Promise<Rakaman | null>;
}) {
  const { kelasId, kit, tawar, tempat, pengantar, menunggu = false, cubaGagal = false, nanoMuat = false, cari = cariRakaman } = p;
  const { t, bahasa } = useI18n();
  const muatan = useKueri(() => cari(kelasId), [kelasId, cari]);
  const [sibuk, setSibuk] = useState(false);
  const [gagal, setGagal] = useState(false);
  const r = muatan.status === 'sedia' ? muatan.nilai : null;
  if (kit?.rakaman) {
    const langsung = () => {
      void mulaTulisKit(kelasId, true);
      pergi(binaLaluan('kit', { id: kelasId }));
    };
    const tarikh_kit = tarikhRakaman(kit.rakaman.tarikh, bahasa);
    // R63 (juri J63): one line (what is on screen and when it was recorded) and the button; the full explanation is in the <details>.
    return (
      <section className={gaya.panel} data-keadaan="aktif" aria-labelledby={`tajuk-rakaman-${tempat}`}>
        <div className={gaya.baris}>
          <details className={gaya.butiran} data-rakaman-butiran>
            <summary>
              <h2 id={`tajuk-rakaman-${tempat}`} className={gaya.tajukBaris}>
                {t('rakaman.tajuk')}
              </h2>
              <span className={gaya.ringkas}>
                {r
                  ? t('rakaman.baris', { tarikh_kit, tarikh: tarikhRakaman(r.nano.tarikh, bahasa), model: r.nano.model })
                  : t('rakaman.baris_kit', { tarikh: tarikh_kit })}
              </span>
              <span className={gaya.buka}>{t('rakaman.butiran')}</span>
            </summary>
            {pengantar ? <p>{pengantar}</p> : null}
            <p>
              {r
                ? t('rakaman.aktif', { tarikh_kit, tarikh: tarikhRakaman(r.nano.tarikh, bahasa), chrome: chromeUtama(r.nano.versi_chrome), model: r.nano.model })
                : t('rakaman.aktif_kit', { tarikh: tarikh_kit })}
            </p>
            {kit.rakaman.prompt_sama ? null : <p>{t('rakaman.prompt_lama')}</p>}
            {kit.rakaman.pemerhatian_templat ? <p>{t('rakaman.pemerhatian_templat')}</p> : null}
            {kit.rakaman.templat_band?.length ? (
              <p data-rakaman-templat-band={kit.rakaman.templat_band.join(' ')}>
                {t('rakaman.templat_band', { band: kit.rakaman.templat_band.join(', ') })}
              </p>
            ) : null}
          </details>
          <button type="button" className={gayaKelas.butangKedua} onClick={langsung}>
            {t('rakaman.langsung')}
          </button>
        </div>
      </section>
    );
  }
  if (!r || !tawar) return null;
  // R58: "The cloud did not write this kit" only when a kit from elsewhere is on screen or a cloud attempt failed; before any attempt
  // the offer is neutral. On the Comments screen a model that is not downloaded yet is not called "not available".
  const kunci = menunggu
    ? 'rakaman.tawar.menunggu'
    : tempat === 'kit'
      ? kit || cubaGagal
        ? 'rakaman.tawar.kit'
        : 'rakaman.tawar.kit_baru'
      : nanoMuat
        ? 'rakaman.tawar.ulasan_muat'
        : 'rakaman.tawar.ulasan';
  const main = async () => {
    // J31: kit yang sedang ditulis (awan sibuk) dihentikan dahulu supaya ia tidak menindih kit rakaman bila awan menjawab kemudian.
    batalKit(kelasId, SEBAB_RAKAMAN);
    // R66 (D132): a comment run (or its model download) stops too, so the drafts it finishes later are not written over the recording.
    jedaJana(kelasId);
    setSibuk(true);
    setGagal(false);
    try {
      const h = await mainRakaman(kelasId, r);
      setGagal(h.status !== 'siap');
      if (h.status === 'siap' && tempat === 'kit') pergi(binaLaluan('ulasan', { id: kelasId }));
    } catch (e) {
      console.error(e);
      setGagal(true);
    } finally {
      setSibuk(false);
    }
  };
  return (
    <section className={gaya.panel} data-keadaan="tawar" aria-labelledby={`tajuk-rakaman-${tempat}`}>
      <h2 id={`tajuk-rakaman-${tempat}`} className={gaya.tajuk}>
        {t('rakaman.tajuk')}
      </h2>
      <p>
        {t(kunci, {
          tarikh_kit: tarikhRakaman(r.kit.tarikh, bahasa),
          tarikh: tarikhRakaman(r.nano.tarikh, bahasa),
          chrome: chromeUtama(r.nano.versi_chrome),
          model: r.nano.model,
          n: r.nano.draf.length,
        })}
      </p>
      <div className={gayaKelas.barisButang}>
        <button type="button" className={gayaKelas.butang} disabled={sibuk} onClick={() => void main()}>
          {t('rakaman.main')}
        </button>
      </div>
      {gagal ? (
        <p role="status" className={gaya.lembut}>
          {t('rakaman.gagal')}
        </p>
      ) : null}
    </section>
  );
}
