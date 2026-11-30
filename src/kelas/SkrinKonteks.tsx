import { useId, useState, type FormEvent } from 'react';
import { appConfig, kelasConfig } from '../config';
import { useI18n, type KunciTeks } from '../i18n';
import { binaLaluan } from '../app/laluan';
import { Pautan, pergi } from '../app/navigasi';
import { mulaTulisKit } from '../kit/kerja';
import { PanelKeluar } from '../keluar/PanelKeluar';
import { penutupConfig } from '../ulasan/akhir';
import { KelasTiada, LangkahKelas } from './LangkahKelas';
import { useKelas } from './guna';
import { kodKomponen } from './importJadual';
import { kemaskiniKelas } from './repo';
import type { Kelas, Komponen, Murid } from './skema';
import gaya from './Kelas.module.css';

type Borang = Pick<Kelas, 'subjek' | 'tahap' | 'penggal' | 'topik' | 'nada' | 'bahasa' | 'panjang' | 'komponen' | 'penutup'>;
const PANJANG = Object.keys(appConfig.panjang_ulasan) as Kelas['panjang'][];

function Pilihan<T extends string>(p: { nama: string; tajuk: string; nilai: T; pilihan: readonly T[]; label: (v: T) => string; ubah: (v: T) => void }) {
  return (
    <fieldset className={gaya.kumpulanPilihan}>
      <legend className={gaya.label}>{p.tajuk}</legend>
      {p.pilihan.map((v) => (
        <label key={v} className={gaya.pilihan}>
          <input type="radio" name={p.nama} value={v} checked={p.nilai === v} onChange={() => p.ubah(v)} />
          {p.label(v)}
        </label>
      ))}
    </fieldset>
  );
}

function Senarai({ id, label, nilai, cadangan, ubah, maks }: { id: string; label: string; nilai: string; cadangan: string[]; ubah: (v: string) => void; maks?: number }) {
  return (
    <div className={gaya.medan}>
      <label htmlFor={id} className={gaya.label}>
        {label}
      </label>
      <input id={id} list={`${id}-senarai`} value={nilai} maxLength={maks} onChange={(e) => ubah(e.target.value)} />
      <datalist id={`${id}-senarai`}>
        {cadangan.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
    </div>
  );
}

export function SkrinKonteks({ id }: { id: string }) {
  const { t } = useI18n();
  const muatan = useKelas(id);
  if (muatan.status === 'memuat') return <p className={gaya.lembut}>{t('kelas.memuat')}</p>;
  const kelas = muatan.nilai.kelas;
  if (!kelas) return <KelasTiada />;
  return <BorangKonteks key={kelas.id} kelas={kelas} murid={muatan.nilai.murid} />;
}

function BorangKonteks({ kelas, murid }: { kelas: Kelas; murid: Murid[] }) {
  const { t } = useI18n();
  const uid = useId();
  const id = kelas.id;
  const [borang, setBorang] = useState<Borang>(() => {
    const { subjek, tahap, penggal, topik, nada, bahasa, panjang, komponen } = kelas;
    return { subjek, tahap, penggal, topik, nada, bahasa, panjang, komponen, penutup: kelas.penutup ?? penutupConfig.lalai };
  });
  const [disimpan, setDisimpan] = useState(false);

  const ubah = (u: Partial<Borang>) => {
    setBorang({ ...borang, ...u });
    setDisimpan(false);
  };
  const ubahKomponen = (i: number, u: Partial<Komponen>) =>
    ubah({ komponen: borang.komponen.map((k, j) => (j === i ? { ...k, ...u } : k)) });
  const komponenSah = borang.komponen.every((k) => k.nama.trim() && Number.isFinite(k.min) && Number.isFinite(k.maks) && k.min < k.maks);

  async function simpanBorang() {
    await kemaskiniKelas(id, { ...borang, topik: borang.topik.trim(), komponen: borang.komponen.map((k) => ({ ...k, nama: k.nama.trim() })) });
  }

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (!komponenSah) return;
    await simpanBorang();
    setDisimpan(true);
  }

  /** "Tulis kit" (PRD §4.1 skrin 3): simpan konteks, mula kit (melalui gerbang keluar), terus ke skrin Kit untuk melihat kemajuan. */
  async function tulisKit() {
    if (!komponenSah) return;
    await simpanBorang();
    void mulaTulisKit(id, true);
    pergi(binaLaluan('kit', { id }));
  }

  const julatLalai = kelasConfig.julat_markah[kelasConfig.julat_markah.length - 1]!;

  return (
    <>
      <LangkahKelas id={id} semasa="konteks" />
      <h1 className={gaya.tajuk}>{t('konteks.tajuk')}</h1>
      <p className={gaya.lembut}>{t('konteks.ringkasan')}</p>
      <form className={gaya.borang} onSubmit={(e) => void simpan(e)}>
        <div className={gaya.grid}>
          <Senarai id={`${uid}-subjek`} label={t('konteks.subjek')} nilai={borang.subjek} cadangan={kelasConfig.subjek} ubah={(subjek) => ubah({ subjek })} />
          <Senarai id={`${uid}-tahap`} label={t('konteks.tahap')} nilai={borang.tahap} cadangan={kelasConfig.tahap} ubah={(tahap) => ubah({ tahap })} />
          <Senarai id={`${uid}-penggal`} label={t('konteks.penggal')} nilai={borang.penggal} cadangan={kelasConfig.penggal} ubah={(penggal) => ubah({ penggal })} />
        </div>
        <div className={gaya.medan}>
          <label htmlFor={`${uid}-topik`} className={gaya.label}>
            {t('konteks.topik')}
          </label>
          <input id={`${uid}-topik`} value={borang.topik} maxLength={kelasConfig.topik_maks_aksara} aria-describedby={`${uid}-topik-nota`} onChange={(e) => ubah({ topik: e.target.value })} />
          <p id={`${uid}-topik-nota`} className={gaya.nota}>
            {t('konteks.topik_nota')}
          </p>
        </div>
        <Pilihan nama="nada" tajuk={t('konteks.nada')} nilai={borang.nada} pilihan={kelasConfig.nada} label={(v) => t(`konteks.nada.${v}` as KunciTeks)} ubah={(nada) => ubah({ nada })} />
        <Pilihan nama="bahasa" tajuk={t('konteks.bahasa')} nilai={borang.bahasa} pilihan={kelasConfig.bahasa_ulasan} label={(v) => t(`konteks.bahasa.${v}` as KunciTeks)} ubah={(bahasa) => ubah({ bahasa })} />
        <Pilihan
          nama="panjang"
          tajuk={t('konteks.panjang')}
          nilai={borang.panjang}
          pilihan={PANJANG}
          label={(v) => t(`konteks.panjang.${v}` as KunciTeks, { min: appConfig.panjang_ulasan[v].min_perkataan, maks: appConfig.panjang_ulasan[v].maks_perkataan })}
          ubah={(panjang) => ubah({ panjang })}
        />
        {/* D141: optional closing line, added on this device after the validator; never part of the cloud request. */}
        <Pilihan
          nama="penutup"
          tajuk={t('konteks.penutup')}
          nilai={borang.penutup ?? penutupConfig.lalai}
          pilihan={penutupConfig.pilihan}
          label={(v) => t(`konteks.penutup.${v}` as KunciTeks)}
          ubah={(penutup) => ubah({ penutup })}
        />
        <p className={gaya.nota}>{t('konteks.penutup_nota')}</p>
        <fieldset className={gaya.kumpulanPilihan}>
          <legend className={gaya.label}>{t('konteks.komponen')}</legend>
          {borang.komponen.length === 0 ? <p className={gaya.nota}>{t('konteks.komponen_kosong')}</p> : null}
          {borang.komponen.map((k, i) => (
            <div key={k.kod} className={gaya.barisKomponen}>
              <input aria-label={t('konteks.komponen_nama', { no: i + 1 })} value={k.nama} onChange={(e) => ubahKomponen(i, { nama: e.target.value })} />
              <input aria-label={t('konteks.komponen_min', { no: i + 1 })} className={gaya.medanNombor} type="number" value={k.min} onChange={(e) => ubahKomponen(i, { min: e.target.valueAsNumber })} />
              <input aria-label={t('konteks.komponen_maks', { no: i + 1 })} className={gaya.medanNombor} type="number" value={k.maks} onChange={(e) => ubahKomponen(i, { maks: e.target.valueAsNumber })} />
              <button type="button" className={gaya.butangTeks} onClick={() => ubah({ komponen: borang.komponen.filter((_, j) => j !== i) })}>
                {t('konteks.komponen_buang')}
              </button>
            </div>
          ))}
          <button
            type="button"
            className={gaya.butangKedua}
            onClick={() => {
              const nama = t('konteks.komponen_baharu', { no: borang.komponen.length + 1 });
              ubah({ komponen: [...borang.komponen, { kod: kodKomponen(nama, borang.komponen.map((x) => x.kod), borang.komponen.length), nama, min: julatLalai.min, maks: julatLalai.maks }] });
            }}
          >
            {t('konteks.komponen_tambah')}
          </button>
          {!komponenSah ? <p className={gaya.ralat}>{t('konteks.komponen_tidak_sah')}</p> : null}
        </fieldset>
        <PanelKeluar konteks={borang} murid={murid} />
        <div className={gaya.barisButang}>
          <button type="button" className={gaya.butang} disabled={!komponenSah} onClick={() => void tulisKit()}>
            {t('konteks.tulis_kit')}
          </button>
          <button type="submit" className={gaya.butangKedua} disabled={!komponenSah}>
            {t('konteks.simpan')}
          </button>
          <span role="status" className={gaya.ok}>
            {disimpan ? t('konteks.disimpan') : ''}
          </span>
          <Pautan className={gaya.butangKedua} href={binaLaluan('murid', { id })}>
            {t('konteks.kembali_murid')}
          </Pautan>
        </div>
      </form>
    </>
  );
}
