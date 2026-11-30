import { useRef, useState } from 'react';
import { binaLaluan } from '../app/laluan';
import { Pautan } from '../app/navigasi';
import { useI18n, type KunciTeks } from '../i18n';
import { db } from '../kelas/db';
import { useKueri } from '../kelas/guna';
import { KelasTiada, LangkahKelas } from '../kelas/LangkahKelas';
import type { Murid, Ulasan } from '../kelas/skema';
import { firebaseAsas } from '../kit/config';
import { perantiBoleh, useStatusModel, type StatusModel } from '../model/status';
import { PanelRakaman } from '../rakaman/PanelRakaman';
import { kiraPilihan } from '../templat/pilihan';
import { anggaranBaki, jedaJana, mulaJana, useBaris, type KeadaanBaris, type Mod } from './baris';
import { ulasanConfig } from './config';
import { KadHibrid, ringkasHibrid } from './KadHibrid';
import { PaparanMurid } from './PaparanMurid';
import { serupaKelas, type SerupaBahasa } from './serupa';
import gayaKelas from '../kelas/Kelas.module.css';
import gaya from './Ulasan.module.css';

const ikutNama = (a: Murid, b: Murid) => a.nama.localeCompare(b.nama, 'ms');

/** Skrin Ulasan (PRD §4.1 skrin 5): status model, jana berturutan boleh jeda, senarai murid, pandangan satu murid. */
export function SkrinUlasan({ id }: { id: string }) {
  const { t } = useI18n();
  const muatan = useKueri(async () => {
    const kelas = await db.kelas.get(id);
    const kit = kelas?.kitId ? await db.kit.get(kelas.kitId) : undefined;
    const murid = (await db.murid.where('kelasId').equals(id).toArray()).sort(ikutNama);
    const ulasan = await db.ulasan.where('kelasId').equals(id).toArray();
    return { kelas, kit, murid, ulasan };
  }, [id]);
  const baris = useBaris(id);
  const model = useStatusModel();
  const [pilih, setPilih] = useState<string | null>(null);
  const senarai = useRef<HTMLOListElement>(null);
  const butiran = useRef<HTMLElement>(null);
  if (muatan.status === 'memuat') return <p className={gayaKelas.lembut}>{t('kelas.memuat')}</p>;
  const { kelas, kit, murid, ulasan } = muatan.nilai;
  if (!kelas) return <KelasTiada />;
  if (!kit)
    return (
      <>
        <LangkahKelas id={id} semasa="ulasan" />
        <h1 className={gayaKelas.tajuk}>{t('ulasan.tajuk')}</h1>
        <p className={gayaKelas.lembut}>{t('ulasan.tiada_kit')}</p>
        <PanelRakaman kelasId={id} tawar={tawarRakaman(model)} nanoMuat={nanoMuat(model)} tempat="ulasan" />
        <Pautan className={gayaKelas.butang} href={binaLaluan('kit', { id })}>
          {t('ulasan.ke_kit')}
        </Pautan>
      </>
    );
  const ikutMurid = new Map(ulasan.filter((u) => u.kitId === kit.id).map((u) => [u.muridId, u]));
  // J45: in a recorded run the first pupil shown is the first whose comment is the kept Gemini Nano draft (the run's own words), not
  // whoever sorts first; the teacher's own choice always wins.
  const pertamaRakaman = kit.rakaman ? murid.find((m) => ikutMurid.get(m.id)?.rakaman) : undefined;
  const dipilih = murid.find((m) => m.id === pilih) ?? pertamaRakaman ?? murid[0];
  const sibuk = baris.status === 'berjalan' || baris.status === 'menyediakan';
  // D141: notice only (teacher feedback "three comments were almost the same"); it never changes which drafts are kept.
  const serupa = serupaKelas(kelas, murid, ikutMurid);
  const namaMurid = new Map(murid.map((m) => [m.id, m.nama.trim() || t('ulasan.tanpa_nama')]));
  // R63 (juri J63): in a recorded run the recorded panel is one line with the full explanation (and this intro) in a <details>, and the
  // generate panel sits under the list, so the first pupil row and its comment are above the fold at 1440x900.
  const padat = !!kit.rakaman && !sibuk;
  const panelJana = (
    <PanelJana
      id={id}
      model={model}
      baris={baris}
      bilangan={murid.length}
      siap={ikutMurid.size}
      disunting={[...ikutMurid.values()].filter((u) => u.disunting).length}
      rakaman={!!kit.rakaman}
    />
  );
  const pilihMurid = (mid: string) => {
    setPilih(mid);
    // Susun atur bertindan (telefon): bawa pandangan murid ke skrin selepas memilih.
    requestAnimationFrame(() => {
      const a = senarai.current?.getBoundingClientRect();
      const b = butiran.current?.getBoundingClientRect();
      if (a && b && b.top >= a.bottom) butiran.current?.scrollIntoView({ block: 'start' });
    });
  };
  return (
    <div data-lebar="jadual">
      <LangkahKelas id={id} semasa="ulasan" />
      <h1 className={gayaKelas.tajuk}>{t('ulasan.tajuk')}</h1>
      {padat ? null : <p className={gayaKelas.lembut}>{t('ulasan.ringkasan')}</p>}
      {sibuk ? null : (
        <PanelRakaman
          kelasId={id}
          kit={kit}
          tawar={tawarRakaman(model)}
          nanoMuat={nanoMuat(model)}
          tempat="ulasan"
          pengantar={t('ulasan.ringkasan')}
        />
      )}
      {kit.rakaman ? null : panelJana}
      {ikutMurid.size > 0 ? <KadHibrid r={ringkasHibrid(kit, murid, ulasan)} /> : null}
      <div className={gaya.susun}>
        <section aria-labelledby="tajuk-senarai-ulasan" className={gaya.lajurSenarai}>
          <h2 id="tajuk-senarai-ulasan" className={gaya.subtajuk}>
            {t('ulasan.senarai', { n: murid.length })}
          </h2>
          <ol ref={senarai} className={gaya.senarai}>
            {murid.map((m) => (
              <li key={m.id}>
                <button type="button" className={gaya.barisMurid} aria-pressed={m.id === dipilih?.id} onClick={() => pilihMurid(m.id)}>
                  <span className={gaya.namaMurid}>{m.nama.trim() || t('ulasan.tanpa_nama')}</span>
                  <StatusMurid status={statusMurid(m, ikutMurid.get(m.id), baris, kelas, kit.band)} />
                  <NotisSerupa senarai={serupa.get(m.id)} nama={namaMurid} />
                </button>
              </li>
            ))}
          </ol>
        </section>
        {dipilih ? (
          <PaparanMurid
            key={dipilih.id}
            ref={butiran}
            kelas={kelas}
            kit={kit}
            murid={dipilih}
            ulasan={ikutMurid.get(dipilih.id)}
            namaLain={murid.filter((m) => m.id !== dipilih.id).map((m) => m.nama)}
            mod={perantiBoleh(model) ? 'peranti' : 'templat'}
            sibuk={sibuk}
          />
        ) : null}
      </div>
      {kit.rakaman ? panelJana : null}
      <div className={gayaKelas.barisButang}>
        <Pautan className={gayaKelas.butangKedua} href={binaLaluan('eksport', { id })}>
          {t('ulasan.ke_eksport')}
        </Pautan>
      </div>
    </div>
  );
}

/** R58 (juri J58): Gemini Nano is in this browser but not downloaded yet. */
const nanoMuat = (m: StatusModel) => m.status === 'downloadable' && perantiBoleh(m);
/** J3 + R58: larian rakaman ditawarkan bila Nano tiada di pelayar ini atau belum dimuat turun (bukan semasa status masih disemak). */
const tawarRakaman = (m: StatusModel) => m.status !== 'menyemak' && (!perantiBoleh(m) || nanoMuat(m));

type Status = 'menjana' | 'menunggu' | 'perlu_dibetulkan' | 'bendera' | 'rakaman' | 'ON_DEVICE' | 'TEMPLAT';

function statusMurid(m: Murid, u: Ulasan | undefined, b: KeadaanBaris, kelas: Parameters<typeof kiraPilihan>[1], band: Parameters<typeof kiraPilihan>[2]): Status {
  if (b.status === 'berjalan' && b.semasa === m.id) return 'menjana';
  if (!u) return kiraPilihan(m, kelas, band) ? 'menunggu' : 'perlu_dibetulkan';
  if (u.bendera.some((x) => x.tahap === 'ralat')) return 'bendera';
  return u.rakaman ? 'rakaman' : u.sumber;
}

/** D141: "Similar to Aina's comment (BM, EN)" under the name; one phrase per other pupil, languages joined. */
function NotisSerupa({ senarai, nama }: { senarai: SerupaBahasa[] | undefined; nama: Map<string, string> }) {
  const { t } = useI18n();
  if (!senarai?.length) return null;
  const ikutLain = new Map<string, string[]>();
  for (const s of senarai) ikutLain.set(s.muridId, [...(ikutLain.get(s.muridId) ?? []), t(`ulasan.bahasa_pendek.${s.bahasa}` as KunciTeks)]);
  const ayat = [...ikutLain].map(([id, bahasa]) => t('ulasan.serupa', { nama: nama.get(id) ?? '', bahasa: bahasa.join(', ') }));
  return (
    <span className={gaya.serupa} data-serupa={senarai.map((s) => s.bahasa).join(' ')}>
      {ayat.join(' · ')}
    </span>
  );
}

function StatusMurid({ status }: { status: Status }) {
  const { t } = useI18n();
  return (
    <span className={gaya.status} data-status={status}>
      {t(`ulasan.status.${status}` as KunciTeks)}
    </span>
  );
}

/** J8: arahan bendera Gemma 4 di panel sediakan model, kecuali di telefon (tiada Chrome desktop) dan semasa status disemak. */
const tunjukBendera = (m: StatusModel) => m.status !== 'menyemak' && !(m.status === 'unavailable' && m.sebab === 'telefon');
export const teksBendera = () => ({ url: ulasanConfig.bendera_chrome.url, bendera: ulasanConfig.bendera_chrome.nama });

export function teksModel(m: StatusModel): KunciTeks {
  if (m.status === 'unavailable') return `ulasan.model.${m.sebab}` as KunciTeks;
  if (m.status !== 'menyemak' && !firebaseAsas()) return 'ulasan.model.belum_dipasang';
  return `ulasan.model.${m.status}` as KunciTeks;
}

function masaBaki(s: number, t: ReturnType<typeof useI18n>['t']): string {
  return s < 60 ? t('ulasan.baki_saat', { n: s }) : t('ulasan.baki_minit', { n: Math.ceil(s / 60) });
}

function PanelJana(p: { id: string; model: StatusModel; baris: KeadaanBaris; bilangan: number; siap: number; disunting: number; rakaman: boolean }) {
  const { id, model, baris, bilangan, siap, disunting, rakaman } = p;
  const { t } = useI18n();
  const peranti = perantiBoleh(model);
  const jalan = baris.status === 'berjalan' || baris.status === 'menyediakan';
  const baki = bilangan - siap;
  const mula = (mod: Mod) => void mulaJana(id, mod, { semua: baki === 0 });
  const kunciMula = (mod: Mod): KunciTeks => (baki === 0 ? `ulasan.semula.${mod}` : siap > 0 ? `ulasan.sambung.${mod}` : `ulasan.jana.${mod}`) as KunciTeks;
  const pecahan = model.status === 'downloading' && model.pecahan !== null ? Math.round(model.pecahan * 100) : null;
  return (
    <section className={gaya.panel} aria-labelledby="tajuk-panel-jana">
      <h2 id="tajuk-panel-jana" className={gayaKelas.tersorok}>
        {t('ulasan.panel')}
      </h2>
      <div className={gaya.model}>
        <span className={gaya.lencanaModel} data-status={peranti ? 'peranti' : model.status === 'menyemak' ? 'menyemak' : 'templat'}>
          {t(peranti ? 'ulasan.lencana.peranti' : model.status === 'menyemak' ? 'ulasan.lencana.menyemak' : 'ulasan.lencana.templat')}
        </span>
        <p>{t(teksModel(model), { n: ulasanConfig.anggaran_minit_muat_turun, p: pecahan ?? 0 })}</p>
      </div>
      {tunjukBendera(model) ? <p className={gaya.nota}>{t('ulasan.bendera_chrome', teksBendera())}</p> : null}
      {jalan ? (
        <div className={gayaKelas.barisButang}>
          <button type="button" className={gayaKelas.butangKedua} onClick={() => jedaJana(id)}>
            {t('ulasan.jeda')}
          </button>
        </div>
      ) : (
        <div className={gayaKelas.barisButang}>
          {peranti ? (
            <button type="button" className={gayaKelas.butang} onClick={() => mula('peranti')} disabled={bilangan === 0}>
              {t(model.status === 'available' ? kunciMula('peranti') : 'ulasan.sediakan', { n: baki || bilangan - disunting, m: ulasanConfig.anggaran_minit_muat_turun })}
            </button>
          ) : null}
          {/* J45: over a recorded run the template button is secondary (one click would replace the recorded drafts). */}
          <button type="button" className={peranti || rakaman ? gayaKelas.butangKedua : gayaKelas.butang} onClick={() => mula('templat')} disabled={bilangan === 0}>
            {t(kunciMula('templat'), { n: baki || bilangan - disunting })}
          </button>
        </div>
      )}
      {baki === 0 && disunting > 0 && !jalan ? <p className={gaya.nota}>{t('ulasan.semula.kekal', { n: disunting })}</p> : null}
      <Kemajuan baris={baris} />
    </section>
  );
}

function Kemajuan({ baris }: { baris: KeadaanBaris }) {
  const { t } = useI18n();
  if (baris.status === 'rehat') return null;
  if (baris.status === 'gagal')
    return (
      <p role="status" className={gaya.mesej} data-jenis="amaran">
        {t(`ulasan.gagal.${baris.sebab}` as KunciTeks)}
      </p>
    );
  const baki = anggaranBaki(baris);
  const ayat =
    baris.status === 'menyediakan'
      ? t('ulasan.menyediakan')
      : t(`ulasan.kemajuan.${baris.status}` as KunciTeks, { selesai: baris.selesai, jumlah: baris.jumlah }) +
        (baris.status === 'berjalan' && baki ? ` · ${masaBaki(baki, t)}` : '') +
        (baris.dilangkau > 0 ? ` · ${t('ulasan.dilangkau', { n: baris.dilangkau })}` : '');
  return (
    <div className={gaya.kemajuan}>
      <progress max={baris.jumlah || 1} value={baris.status === 'menyediakan' ? undefined : baris.selesai} aria-label={t('ulasan.kemajuan')} />
      <p role="status">{ayat}</p>
    </div>
  );
}
