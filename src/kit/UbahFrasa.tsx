import { useState } from 'react';
import { useI18n, type KunciTeks } from '../i18n';
import gayaKelas from '../kelas/Kelas.module.css';
import { aiConfig, kitConfig } from './config';
import { ubahFrasa, type Bahasa, type HasilUbah } from './ubahFrasa';
import gayaKit from './Kit.module.css';
import gaya from './UbahFrasa.module.css';

export interface KonteksUbah {
  senaraiNama: string[];
  larangan: string[];
}

/** Baris yang ditulis semula: baris di kursor, atau baris pertama yang berisi bila kursor pada baris kosong. */
export function pilihBaris(teks: string, kursor: number): { indeks: number; frasa: string } | null {
  const baris = teks.split('\n');
  const di = Math.min(Math.max(0, kursor), baris.length - 1);
  const indeks = baris[di]?.trim() ? di : baris.findIndex((b) => b.trim());
  return indeks < 0 ? null : { indeks, frasa: baris[indeks]!.trim() };
}

export function gantiBaris(teks: string, indeks: number, baru: string): string {
  const baris = teks.split('\n');
  baris[indeks] = baru;
  return baris.join('\n');
}

type Keadaan = { status: 'rehat' } | { status: 'menulis' } | { status: 'hasil'; hasil: HasilUbah };

/**
 * J10 (D63): alat "Tulis semula frasa" di bawah medan bank yang aktif. Tiga gaya dari config; hasil dipapar dengan lencana
 * `inferenceSource` (di peranti / awan + model) dan TIDAK menggantikan frasa sehingga guru menekan "Guna ini".
 */
export function AlatUbah({ frasa, bahasa, baris, konteks, guna }: { frasa: string; bahasa: Bahasa; baris: number; konteks: () => Promise<KonteksUbah>; guna: (teks: string) => void }) {
  const { t } = useI18n();
  const [k, setK] = useState<Keadaan>({ status: 'rehat' });
  const mula = async (g: string) => {
    setK({ status: 'menulis' });
    const hasil = await konteks()
      .then((c) => ubahFrasa(frasa, g, bahasa, c))
      .catch((): HasilUbah => ({ status: 'gagal' }));
    setK({ status: 'hasil', hasil });
  };
  const h = k.status === 'hasil' ? k.hasil : null;
  return (
    <div className={gaya.alat} role="group" aria-label={t('kit.ubah_frasa.tajuk')} data-ujian="ubah-frasa">
      <div className={gaya.kepala}>
        <span className={gaya.tajuk}>{t('kit.ubah_frasa.baris', { n: baris + 1 })}</span>
        <div className={gaya.gaya}>
          {Object.keys(aiConfig.ubah_frasa.gaya).map((g) => (
            <button key={g} type="button" className={gaya.pil} disabled={k.status === 'menulis'} onClick={() => void mula(g)}>
              {t(`kit.ubah_frasa.gaya.${g}` as KunciTeks)}
            </button>
          ))}
        </div>
      </div>
      <p className={gaya.nota}>{t('kit.ubah_frasa.nota')}</p>
      <div role="status" className={gaya.hasil} data-jenis={h ? (h.status === 'siap' ? 'siap' : 'isu') : undefined}>
        {k.status === 'menulis' ? <p className={gaya.menulis}>{t('kit.ubah_frasa.menulis')}</p> : null}
        {h && (h.status === 'siap' || h.status === 'ditolak') ? (
          <span className={`${gayaKit.lencana} ${gaya.lencana}`} data-sumber={h.sumber}>
            {t(`kit.ubah_frasa.sumber.${h.sumber}` as KunciTeks, { model: h.model })}
          </span>
        ) : null}
        {h?.status === 'siap' ? (
          <>
            <p className={gaya.cadangan} lang={bahasa}>
              {h.teks}
            </p>
            <div className={gaya.tindakan}>
              <button type="button" className={gayaKelas.butang} onClick={() => guna(h.teks)}>
                {t('kit.ubah_frasa.guna')}
              </button>
              <button type="button" className={gayaKelas.butangKedua} onClick={() => setK({ status: 'rehat' })}>
                {t('kit.ubah_frasa.buang')}
              </button>
            </div>
          </>
        ) : null}
        {h && h.status !== 'siap' ? <p>{mesej(h, t)}</p> : null}
      </div>
    </div>
  );
}

function mesej(h: Exclude<HasilUbah, { status: 'siap' }>, t: ReturnType<typeof useI18n>['t']): string {
  if (h.status === 'ditolak') return t(`kit.ubah_frasa.sebab.${h.sebab}` as KunciTeks, { maks: aiConfig.teks_maks_aksara, nama: kitConfig.pemegang_nama });
  if (h.status === 'disekat') return t('kit.ubah_frasa.disekat', { n: h.padanan.length });
  return t(`kit.ubah_frasa.${h.status}` as KunciTeks);
}
