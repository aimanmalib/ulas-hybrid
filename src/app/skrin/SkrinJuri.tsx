/**
 * J57 (D120): one link for judges. `/judge` loads the sample class in the interface language, plays its recorded run (real Firebase AI
 * Logic output from a dated run, checked again with today's rules) and replaces itself with the Comments screen, where the hybrid card
 * and the row badges say where each step ran. The home screen's "Watch a recorded run" button opens it (R58), in every Gemini Nano
 * state. No model is called and no request leaves the browser (e2e/juri.spec.ts).
 */
import { useEffect, useState } from 'react';
import { kelasConfig } from '../../config';
import { useI18n } from '../../i18n';
import gayaKelas from '../../kelas/Kelas.module.css';
import { binaLaluan } from '../laluan';
import { Pautan, pergi } from '../navigasi';

export function SkrinJuri() {
  const { t, bahasa } = useI18n();
  const [ralat, setRalat] = useState(false);
  useEffect(() => {
    let hidup = true;
    void (async () => {
      try {
        const [{ muatContoh }, { cariRakaman, mainRakaman }, { batalKit }, { SEBAB_RAKAMAN }, { jedaJana }] = await Promise.all([
          import('../../kelas/repo'),
          import('../../rakaman/main'),
          import('../../kit/kerja'),
          import('../../kit/tulisKit'),
          import('../../ulasan/baris'),
        ]);
        const kelas = await muatContoh(kelasConfig.contoh_ikut_bahasa[bahasa]);
        // R66 (D132): the home button opens /judge inside the app, so a kit write or a comment run for the same sample class can still
        // be going. Both stop first, as in PanelRakaman (J31), so a late cloud or model answer cannot replace the recorded run.
        batalKit(kelas.id, SEBAB_RAKAMAN);
        jedaJana(kelas.id);
        const rakaman = await cariRakaman(kelas.id);
        if (!rakaman) throw new Error(`tiada rakaman untuk ${kelas.id}`);
        const hasil = await mainRakaman(kelas.id, rakaman);
        if (hasil.status !== 'siap') throw new Error(hasil.status);
        if (hidup) pergi(binaLaluan('ulasan', { id: kelas.id }), true);
      } catch (e) {
        console.error(e);
        if (hidup) setRalat(true);
      }
    })();
    return () => {
      hidup = false;
    };
  }, [bahasa]);
  return (
    <>
      <h1 className={gayaKelas.tajuk}>{t('juri.tajuk')}</h1>
      <p className={gayaKelas.lembut} role="status">
        {t(ralat ? 'juri.ralat' : 'juri.ringkasan')}
      </p>
      {ralat ? (
        <Pautan className={gayaKelas.butang} href={binaLaluan('laman')}>
          {t('juri.ke_laman')}
        </Pautan>
      ) : null}
    </>
  );
}
