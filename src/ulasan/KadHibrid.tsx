/**
 * J48 (D116): "Where this class was written": the hybrid split of one class in one card, on the Comments and Export screens. For each
 * step it shows the Firebase AI Logic mode Ulas asks for, where the step actually ran (the SDK's `inferenceSource` stored on the kit and
 * on each comment, not the requested mode) and what came out. The organiser asked entrants to make the on-device/cloud handoff easy to
 * see (update of 27 Nov 2026); before this card the split was spread over the kit screen and thirty row badges.
 * Counts come from the stored kit and comments only (`ringkasHibrid`, tested); no request is made.
 */
import { binaLaluan } from '../app/laluan';
import { Pautan } from '../app/navigasi';
import { useI18n, type KunciTeks } from '../i18n';
import type { Kit, Murid, Ulasan } from '../kelas/skema';
import { tarikhRakaman } from '../rakaman/label';
import gaya from './KadHibrid.module.css';

export type Tempat = 'awan' | 'peranti' | 'templat';

export interface RingkasanHibrid {
  kit: { tempat: Tempat; sumber: Kit['sumber']; model: string; rakaman?: string };
  nota: { ada: number; dibaca: number };
  ulasan: { jumlah: number; peranti: number; templat: number; rakaman?: string; model?: string };
}

const tempatKit = (s: Kit['sumber']): Tempat => (s === 'IN_CLOUD' ? 'awan' : s === 'ON_DEVICE' ? 'peranti' : 'templat');

/** Counts for the card from the kit, the class list and the comments of THIS kit (older kits' comments are ignored). */
export function ringkasHibrid(kit: Kit, murid: Murid[], ulasan: Ulasan[]): RingkasanHibrid {
  const semasa = ulasan.filter((u) => u.kitId === kit.id);
  const adaNota = new Set(murid.filter((m) => m.nota.trim() !== '').map((m) => m.id));
  const dibaca = semasa.filter((u) => adaNota.has(u.muridId) && (u.pilihan.pemerhatian?.length ?? 0) > 0).length;
  const peranti = semasa.filter((u) => u.sumber === 'ON_DEVICE').length;
  const rakaman = semasa.find((u) => u.rakaman)?.rakaman;
  return {
    kit: { tempat: tempatKit(kit.sumber), sumber: kit.sumber, model: kit.model, ...(kit.rakaman ? { rakaman: kit.rakaman.tarikh } : {}) },
    nota: { ada: adaNota.size, dibaca },
    ulasan: {
      jumlah: semasa.length,
      peranti,
      templat: semasa.length - peranti,
      ...(rakaman ? { rakaman: rakaman.tarikh, model: rakaman.model } : {}),
    },
  };
}

function Langkah(p: { nama: string; mod: string; tempat: Tempat; label: string; hasil: string; ujian: string }) {
  const { t } = useI18n();
  return (
    <li className={gaya.langkah} data-hibrid={p.ujian} data-tempat={p.tempat}>
      <span className={gaya.nama}>{p.nama}</span>
      <code className={gaya.mod}>{p.mod}</code>
      <span className={gaya.tempat} data-tempat={p.tempat}>
        <span className={gaya.tempatNama}>{t(`hibrid.tempat.${p.tempat}` as KunciTeks)}</span>
        {p.label ? <span className={gaya.tempatLabel}>{p.label}</span> : null}
      </span>
      <span className={gaya.hasil}>{p.hasil}</span>
    </li>
  );
}

export function KadHibrid({ r }: { r: RingkasanHibrid }) {
  const { t, bahasa } = useI18n();
  const { kit, nota, ulasan } = r;
  const tarikh = (x: string) => tarikhRakaman(x, bahasa);
  const hasilKit = kit.rakaman
    ? t('hibrid.kit.rakaman', { tarikh: tarikh(kit.rakaman) })
    : t(`hibrid.kit.${kit.sumber}` as KunciTeks);
  const labelKit = kit.tempat === 'awan' ? kit.model : kit.tempat === 'peranti' ? t('hibrid.model_peranti') : '';
  const notaDibaca = nota.dibaca > 0 || (ulasan.peranti > 0 && nota.ada > 0);
  const hasilNota =
    nota.ada === 0 ? t('hibrid.nota.tiada') : notaDibaca ? t('hibrid.nota.dibaca', { n: nota.dibaca, m: nota.ada }) : t('hibrid.nota.tiada_model');
  const tempatUlasan: Tempat = ulasan.peranti > 0 ? 'peranti' : 'templat';
  const hasilUlasan =
    ulasan.jumlah === 0
      ? t('hibrid.ulasan.belum')
      : ulasan.peranti > 0
        ? t('hibrid.ulasan.peranti', { n: ulasan.peranti, m: ulasan.templat })
        : t('hibrid.ulasan.templat', { n: ulasan.templat });
  const labelPeranti = (tempat: Tempat) =>
    tempat === 'peranti' ? (ulasan.rakaman ? t('hibrid.model_rakaman', { model: ulasan.model ?? '', tarikh: tarikh(ulasan.rakaman) }) : t('hibrid.model_peranti')) : '';
  return (
    <section className={gaya.kad} aria-labelledby="tajuk-hibrid" data-hibrid-kad>
      <div className={gaya.kepala}>
        <h2 id="tajuk-hibrid" className={gaya.tajuk}>
          {t('hibrid.tajuk')}
        </h2>
        <p className={gaya.ringkasan}>{t('hibrid.ringkasan')}</p>
      </div>
      <ol className={gaya.senarai}>
        <Langkah ujian="kit" nama={t('hibrid.langkah.kit')} mod={t('hibrid.mod.kit')} tempat={kit.tempat} label={labelKit} hasil={hasilKit} />
        <Langkah
          ujian="nota"
          nama={t('hibrid.langkah.nota')}
          mod={t('hibrid.mod.peranti')}
          tempat={notaDibaca ? 'peranti' : 'templat'}
          label={labelPeranti(notaDibaca ? 'peranti' : 'templat')}
          hasil={hasilNota}
        />
        <Langkah
          ujian="ulasan"
          nama={t('hibrid.langkah.ulasan')}
          mod={t('hibrid.mod.peranti')}
          tempat={tempatUlasan}
          label={labelPeranti(tempatUlasan)}
          hasil={hasilUlasan}
        />
      </ol>
      <p className={gaya.privasi}>
        {t('hibrid.privasi')}{' '}
        <Pautan href={binaLaluan('keluar')}>{t('hibrid.pautan_keluar')}</Pautan>
      </p>
    </section>
  );
}
