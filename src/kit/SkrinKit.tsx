import { useEffect, useState } from 'react';
import { useI18n, type KunciTeks } from '../i18n';
import { binaLaluan } from '../app/laluan';
import { Pautan } from '../app/navigasi';
import { KelasTiada, LangkahKelas } from '../kelas/LangkahKelas';
import { useKueri } from '../kelas/guna';
import { db } from '../kelas/db';
import type { Kelas, Kit } from '../kelas/skema';
import { kunciJenis, kunciMedan } from '../keluar/teks';
import { labelSumberKit, tarikhRakaman } from '../rakaman/label';
import { PanelRakaman } from '../rakaman/PanelRakaman';
import { BankFrasa } from './BankFrasa';
import { aiConfig } from './config';
import { batalKit, mulaTulisKit, useKerjaKit, type KeadaanKerja } from './kerja';
import gayaKelas from '../kelas/Kelas.module.css';
import gaya from './Kit.module.css';

/** Skrin Kit (PRD §4.1 skrin 4): lencana sumber, masa, band, bank frasa boleh sunting, larangan, butang ke ulasan. */
export function SkrinKit({ id }: { id: string }) {
  const { t } = useI18n();
  const muatan = useKueri(async () => {
    const kelas = await db.kelas.get(id);
    const kit = kelas?.kitId ? await db.kit.get(kelas.kitId) : undefined;
    const bilangan = await db.murid.where('kelasId').equals(id).count();
    return { kelas, kit, bilangan };
  }, [id]);
  const kerja = useKerjaKit(id);
  if (muatan.status === 'memuat') return <p className={gayaKelas.lembut}>{t('kelas.memuat')}</p>;
  const { kelas, kit, bilangan } = muatan.nilai;
  if (!kelas) return <KelasTiada />;
  const menulis = kerja.status === 'menulis';
  // Hasil kerja untuk kit yang sudah diganti (cth larian rakaman J3 selepas awan gagal) = basi: mesejnya tidak dipapar lagi.
  const basi = kerja.status === 'selesai' && kerja.hasil.status === 'siap' && kerja.hasil.kit.id !== kit?.id;
  return (
    <>
      <LangkahKelas id={id} semasa="kit" />
      <h1 className={gayaKelas.tajuk}>{t('kit.tajuk')}</h1>
      <p className={gayaKelas.lembut}>{t('kit.ringkasan')}</p>
      <StatusKerja kerja={basi ? { status: 'rehat' } : kerja} id={id} />
      {/* J31: semasa menunggu (awan sibuk atau sandaran peranti) larian rakaman kekal ditawarkan; memilihnya menghentikan penulisan. */}
      <PanelRakaman
        kelasId={id}
        kit={menulis ? undefined : kit}
        tawar={menulis || !kit || kit.sumber !== 'IN_CLOUD'}
        tempat="kit"
        menunggu={menulis}
        cubaGagal={kerja.status === 'selesai' && kerja.hasil.status !== 'siap' && kerja.hasil.status !== 'dibatal'}
      />
      {kit ? (
        <KepalaKit kit={kit} kelas={kelas} bilangan={bilangan} menulis={menulis} tempoh={kerja.status === 'selesai' && kerja.hasil.status === 'siap' ? kerja.hasil.tempoh_ms : null} />
      ) : (
        <div className={gaya.kosong}>
          <p>{t('kit.kosong')}</p>
          <button type="button" className={gayaKelas.butang} disabled={menulis} onClick={() => void mulaTulisKit(id)}>
            {t('kit.tulis')}
          </button>
        </div>
      )}
      {kit ? <BankFrasa key={kit.id} kit={kit} kelas={kelas} /> : null}
    </>
  );
}

function StatusKerja({ kerja, id }: { kerja: KeadaanKerja; id: string }) {
  const { t } = useI18n();
  const h = kerja.status === 'selesai' ? kerja.hasil : null;
  let mesej: string | null = null;
  let jenis: 'info' | 'amaran' | 'ralat' = 'info';
  const httpSibuk = kerja.status === 'menulis' && !kerja.peranti ? kerja.kemajuan?.http_lalu : undefined;
  // Kod yang ada teks sendiri (`kit.sibuk.<kod>`) dipakai; kod lain dalam config = teks umum dengan kodnya.
  const kunciSibuk = `kit.sibuk.${httpSibuk}` as KunciTeks;
  if (httpSibuk !== undefined && aiConfig.http_sibuk.includes(httpSibuk))
    [mesej, jenis] = [t(kunciSibuk) !== kunciSibuk ? t(kunciSibuk) : t('kit.sibuk', { http: httpSibuk }), 'amaran'];
  else if (kerja.status === 'menulis') mesej = t(kerja.peranti ? 'kit.peranti.menulis' : 'kit.menulis');
  else if (h?.status === 'siap' && h.sandaran)
    [mesej, jenis] = [
      h.sandaran.siap === h.sandaran.jumlah ? t('kit.sandaran.penuh') : t('kit.sandaran.separa', { n: h.sandaran.siap, m: h.sandaran.jumlah }),
      'amaran',
    ];
  else if (h?.status === 'siap' && h.sebab) [mesej, jenis] = [t(`kit.sebab.${h.sebab}` as KunciTeks, { s: aiConfig.sandaran_peranti.had_masa_s }), 'amaran'];
  else if (h?.status === 'had_kadar') [mesej, jenis] = [t('kit.had_kadar', { n: h.baki_s }), 'amaran'];
  else if (h && h.status !== 'siap' && h.status !== 'dibatal') [mesej, jenis] = [t(`kit.gagal.${h.status}` as KunciTeks, h.status === 'disekat' ? { n: h.padanan.length } : undefined), 'ralat'];
  return (
    <div role="status" className={gaya.status} data-jenis={mesej ? jenis : undefined}>
      {mesej ? <p>{mesej}</p> : null}
      {kerja.status === 'menulis' ? <KemajuanKerja kerja={kerja} /> : null}
      {kerja.status === 'menulis' && kerja.peranti ? (
        <button type="button" className={gayaKelas.butangKedua} onClick={() => batalKit(id)}>
          {t('kit.peranti.batal')}
        </button>
      ) : null}
      {h?.status === 'disekat' ? (
        <ul>
          {h.padanan.map((m, i) => (
            <li key={i}>{t('keluar.padanan', { jenis: t(kunciJenis(m)), nilai: m.nilai, medan: t(kunciMedan(m.medan)) })}</li>
          ))}
        </ul>
      ) : null}
      {h && h.status !== 'siap' && h.status !== 'had_kadar' && h.status !== 'dibatal' ? (
        <Pautan className={gayaKelas.butangKedua} href={binaLaluan('konteks', { id })}>
          {t('kit.betulkan_konteks')}
        </Pautan>
      ) : null}
    </div>
  );
}

/**
 * Kiraan saat + "cubaan n daripada m" + model yang dicuba (J2): guru nampak awan sedang mencuba semula, bukan tergantung. Sandaran peranti
 * (J7): band semasa, "n daripada m" dan saat terhadap had config.
 */
function KemajuanKerja({ kerja }: { kerja: Extract<KeadaanKerja, { status: 'menulis' }> }) {
  const { t } = useI18n();
  const [sekarang, setSekarang] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setSekarang(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const saat = (dari: number) => Math.max(0, Math.floor((sekarang - dari) / 1000));
  const s = saat(kerja.mula);
  const k = kerja.kemajuan;
  const d = kerja.peranti;
  let teks = k ? t('kit.cubaan', { n: k.cubaan, m: k.jumlah, model: k.model, s }) : t('kit.tempoh', { s });
  if (d) teks = t('kit.peranti.kemajuan', { band: d.band, n: d.peringkat, m: d.jumlah, s: Math.min(saat(kerja.mula_peranti ?? kerja.mula), d.had_s), had: d.had_s });
  return (
    <p className={gaya.kemajuan} data-ujian="kemajuan-kit">
      {teks}
    </p>
  );
}

function KepalaKit({ kit, kelas, bilangan, menulis, tempoh }: { kit: Kit; kelas: Kelas; bilangan: number; menulis: boolean; tempoh: number | null }) {
  const { t, bahasa } = useI18n();
  // Kit rakaman: `dicipta` = saat main semula, bukan saat awan menulisnya (D71). Papar tarikh rakaman, tanpa tempoh main semula.
  const masa = kit.rakaman
    ? tarikhRakaman(kit.rakaman.tarikh, bahasa)
    : new Intl.DateTimeFormat(bahasa === 'ms' ? 'ms-MY' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(kit.dicipta);
  return (
    <section className={gaya.kepala} aria-label={t('kit.butiran')}>
      <dl className={gaya.butiran}>
        <div>
          <dt>{t('kit.sumber')}</dt>
          <dd>
            <span className={gaya.lencana} data-sumber={kit.sumber} data-rakaman={kit.rakaman ? '' : undefined}>
              {labelSumberKit(kit, t, bahasa)}
            </span>
          </dd>
        </div>
        <div>
          <dt>{t('kit.model')}</dt>
          <dd>
            <code>{kit.model}</code>
            {/* D137: where the cloud model name came from (Firebase Remote Config at "Write kit", or the built-in config). */}
            {kit.modelDari && kit.sumber === 'IN_CLOUD' && !kit.rakaman ? (
              <small className={gaya.modelDari} data-model-dari={kit.modelDari}>
                {t(`kit.model_dari.${kit.modelDari}`)}
              </small>
            ) : null}
          </dd>
        </div>
        <div>
          <dt>{t('kit.dicipta')}</dt>
          <dd>
            {masa}
            {tempoh && !kit.rakaman ? ` · ${t('kit.tempoh', { s: (tempoh / 1000).toFixed(1) })}` : ''}
          </dd>
        </div>
      </dl>
      {kit.diganti ? (
        <p className={gayaKelas.lembut} data-kit-diganti={kit.diganti}>
          {t('kit.diganti', { n: kit.diganti })}
        </p>
      ) : null}
      {kit.langkahTerbina?.length ? (
        <p className={gayaKelas.lembut} data-kit-langkah-terbina={kit.langkahTerbina.join(' ')}>
          {t('kit.langkah_terbina', { band: kit.langkahTerbina.join(', ') })}
        </p>
      ) : null}
      <div className={gayaKelas.barisButang}>
        <Pautan className={gayaKelas.butang} href={binaLaluan('ulasan', { id: kelas.id })}>
          {t('kit.jana_ulasan', { n: bilangan })}
        </Pautan>
        <button type="button" className={gayaKelas.butangKedua} disabled={menulis} onClick={() => void mulaTulisKit(kelas.id, true)}>
          {t('kit.tulis_semula')}
        </button>
      </div>
    </section>
  );
}
