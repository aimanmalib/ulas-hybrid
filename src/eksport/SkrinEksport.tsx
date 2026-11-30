import { useEffect, useRef, useState } from 'react';
import { binaLaluan } from '../app/laluan';
import { Pautan } from '../app/navigasi';
import { useI18n, type KunciTeks } from '../i18n';
import { db } from '../kelas/db';
import { useKueri } from '../kelas/guna';
import { KelasTiada, LangkahKelas } from '../kelas/LangkahKelas';
import { eksportConfig } from './config';
import { binaJadual, keCsv, keTsv, namaFail, teksSatuMurid, type Teks } from './jadual';
import { muatTurun, salinTeks } from './salin';
import { KadHibrid, ringkasHibrid } from '../ulasan/KadHibrid';
import gayaKelas from '../kelas/Kelas.module.css';
import gaya from './Eksport.module.css';

type Mesej = { jenis: 'ok' | 'ralat'; teks: string } | null;

/** Mesej status ringkas yang hilang sendiri (tempoh dalam config). */
function useMesej(): [Mesej, (m: Mesej) => void] {
  const [mesej, setMesej] = useState<Mesej>(null);
  const pemasa = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(pemasa.current), []);
  return [
    mesej,
    (m) => {
      clearTimeout(pemasa.current);
      setMesej(m);
      if (m) pemasa.current = setTimeout(() => setMesej(null), eksportConfig.status_mesej_ms);
    },
  ];
}

/** Skrin Eksport (PRD §4.1 skrin 6, §3 item 5): pratonton jadual, CSV (BOM UTF-8), salin semua, salin satu murid, cetak. */
export function SkrinEksport({ id }: { id: string }) {
  const { t, bahasa } = useI18n();
  const muatan = useKueri(async () => {
    const kelas = await db.kelas.get(id);
    const kit = kelas?.kitId ? await db.kit.get(kelas.kitId) : undefined;
    const murid = await db.murid.where('kelasId').equals(id).toArray();
    const ulasan = await db.ulasan.where('kelasId').equals(id).toArray();
    return { kelas, kit, murid, ulasan };
  }, [id]);
  const [mesej, setMesej] = useMesej();
  if (muatan.status === 'memuat') return <p className={gayaKelas.lembut}>{t('kelas.memuat')}</p>;
  const { kelas, kit, murid, ulasan } = muatan.nilai;
  if (!kelas) return <KelasTiada />;
  const tt = t as Teks;
  const jadual = binaJadual(kelas, kit, murid, ulasan, tt, bahasa);
  const ikutMurid = new Map(ulasan.filter((u) => kit && u.kitId === kit.id).map((u) => [u.muridId, u]));
  const siap = murid.filter((m) => ikutMurid.has(m.id)).length;
  const ikutId = new Map(murid.map((m) => [m.id, m]));
  const susunan = jadual.muridId.map((mid) => ikutId.get(mid)!);
  const lapor = (ok: boolean, kunciOk: KunciTeks, n?: number) =>
    setMesej(ok ? { jenis: 'ok', teks: t(kunciOk, { n: n ?? 0 }) } : { jenis: 'ralat', teks: t('eksport.salin_gagal') });
  const butiran = [kelas.subjek, kelas.tahap, kelas.penggal].filter((x) => x.trim()).join(' · ');

  return (
    <div data-lebar="jadual" className={gaya.skrin}>
      <LangkahKelas id={id} semasa="eksport" />
      <h1 className={gayaKelas.tajuk}>{t('eksport.tajuk')}</h1>
      <p className={`${gayaKelas.lembut} ${gaya.hanyaSkrin}`}>{t('eksport.ringkasan')}</p>
      <p className={gaya.hanyaCetak}>
        <strong>{kelas.nama.trim() || t('eksport.kelas_tanpa_nama')}</strong>
        {butiran ? ` · ${butiran}` : ''}
      </p>
      {siap === 0 ? (
        <div className={gaya.hanyaSkrin}>
          <p className={gayaKelas.lembut}>{t('eksport.kosong')}</p>
          <Pautan className={gayaKelas.butang} href={binaLaluan('ulasan', { id })}>
            {t('eksport.ke_ulasan')}
          </Pautan>
        </div>
      ) : (
        <>
          {kit ? (
            <div className={gaya.hanyaSkrin}>
              <KadHibrid r={ringkasHibrid(kit, murid, ulasan)} />
            </div>
          ) : null}
          <section className={`${gaya.alat} ${gaya.hanyaSkrin}`} aria-label={t('eksport.alat')}>
            <p className={gaya.kiraan}>
              {t('eksport.kiraan', { siap, jumlah: murid.length })}
              {siap < murid.length ? ` ${t('eksport.kiraan_belum', { n: murid.length - siap })}` : ''}
            </p>
            <div className={gayaKelas.barisButang}>
              <button
                type="button"
                className={gayaKelas.butang}
                onClick={() => {
                  muatTurun(namaFail(kelas.nama, new Date()), keCsv(jadual), 'text/csv;charset=utf-8');
                  setMesej({ jenis: 'ok', teks: t('eksport.csv_siap') });
                }}
              >
                {t('eksport.csv')}
              </button>
              <button type="button" className={gayaKelas.butangKedua} onClick={() => void salinTeks(keTsv(jadual)).then((ok) => lapor(ok, 'eksport.salin_semua_siap', siap))}>
                {t('eksport.salin_semua')}
              </button>
              <button type="button" className={gayaKelas.butangKedua} onClick={() => window.print()}>
                {t('eksport.cetak')}
              </button>
            </div>
            <p role="status" className={gaya.status} data-jenis={mesej?.jenis}>
              {mesej?.teks ?? ''}
            </p>
            <p className={gayaKelas.nota}>{t('eksport.nota_semak')}</p>
          </section>

          <div className={`${gaya.bungkus} ${gaya.hanyaSkrin}`} tabIndex={0} role="region" aria-labelledby="tajuk-pratonton">
            <table className={gaya.pratonton}>
              <caption id="tajuk-pratonton">{t('eksport.pratonton', { n: murid.length })}</caption>
              <thead>
                <tr>
                  {jadual.kepala.map((k, i) => (
                    <th key={i} scope="col" data-lajur={jadual.lajur[i]}>
                      {k}
                    </th>
                  ))}
                  <th scope="col">
                    <span className={gayaKelas.tersorok}>{t('eksport.salin_satu_lajur')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {jadual.baris.map((r, i) => {
                  const m = susunan[i];
                  const u = m ? ikutMurid.get(m.id) : undefined;
                  return (
                    <tr key={m?.id ?? i}>
                      {r.map((s, j) => (
                        <td key={j} data-lajur={jadual.lajur[j]} data-label={jadual.kepala[j]} lang={jadual.lajur[j] === 'ms' || jadual.lajur[j] === 'en' ? jadual.lajur[j] : undefined}>
                          {s}
                        </td>
                      ))}
                      <td data-lajur="salin">
                        {u ? (
                          <button
                            type="button"
                            className={gayaKelas.butangTeks}
                            aria-label={t('eksport.salin_satu_label', { nama: m?.nama.trim() || t('ulasan.tanpa_nama') })}
                            onClick={() => void salinTeks(teksSatuMurid(kelas, u, m)).then((ok) => lapor(ok, 'eksport.salin_satu_siap'))}
                          >
                            {t('eksport.salin_satu')}
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ol className={`${gaya.cetak} ${gaya.hanyaCetak}`}>
            {susunan.map((m) => {
              const u = ikutMurid.get(m.id);
              const b = u ? kit?.band.find((x) => x.kod === u.pilihan.band) : undefined;
              return (
                <li key={m.id}>
                  <h2>
                    {m.nama.trim() || t('ulasan.tanpa_nama')}
                    {b ? <span> · {bahasa === 'ms' ? b.label_ms : b.label_en}</span> : null}
                  </h2>
                  {u ? (
                    teksSatuMurid(kelas, u, m)
                      .split('\n\n')
                      .map((p, i) => <p key={i}>{p}</p>)
                  ) : (
                    <p>{t('eksport.belum')}</p>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}
