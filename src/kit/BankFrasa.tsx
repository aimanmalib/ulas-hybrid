import { useId, useState } from 'react';
import { useI18n, type KunciTeks } from '../i18n';
import { db } from '../kelas/db';
import type { Kelas, Kit } from '../kelas/skema';
import { pemerhatianConfig } from '../ulasan/configPemerhatian';
import { kitLalai } from './config';
import gayaKelas from '../kelas/Kelas.module.css';
import gaya from './Kit.module.css';
import { AlatUbah, gantiBaris, pilihBaris, type KonteksUbah } from './UbahFrasa';

type Bahasa = 'ms' | 'en';
const BAHASA: Bahasa[] = ['ms', 'en'];
const KEHADIRAN = ['baik', 'sederhana', 'rendah'] as const;

/** Suntingan guru disimpan terus ke kit cache (IndexedDB); tiada apa-apa dihantar. */
async function ubahKit(id: string, ubah: (k: Kit) => void): Promise<void> {
  await db.transaction('rw', db.kit, async () => {
    const kit = await db.kit.get(id);
    if (!kit) return;
    ubah(kit);
    await db.kit.put(kit);
  });
}

const baris = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

/** J10: medan frasa (bukan larangan) membawa bahasa + medan aktif bank; alat tulis semula hanya di bawah medan aktif. */
interface UbahMedan {
  bahasa: Bahasa;
  aktif: string | null;
  setAktif: (id: string) => void;
  konteks: () => Promise<KonteksUbah>;
}

type PropMedan = { label: string; awalan?: string; nilai: string[] | string; simpan: (v: string) => Promise<void>; satu?: boolean; ubah?: UbahMedan; fokus?: () => void };

/** `awalan` (kod band) hanya untuk pembaca skrin: label setiap medan unik walaupun setiap band mengulang tajuk yang sama. */
function Medan({ label, awalan, nilai, simpan, satu, ubah, fokus }: PropMedan) {
  const id = useId();
  const asal = Array.isArray(nilai) ? nilai.join('\n') : nilai;
  const [teks, setTeks] = useState(asal);
  const [kursor, setKursor] = useState(0);
  const pilihan = ubah?.aktif === id ? pilihBaris(teks, kursor) : null;
  const kemasKursor = (el: HTMLTextAreaElement) => setKursor(el.value.slice(0, el.selectionStart).split('\n').length - 1);
  return (
    <div className={gaya.sel}>
      <label htmlFor={id} className={gaya.labelSel}>
        {awalan ? <span className={gayaKelas.tersorok}>{`${awalan} · `}</span> : null}
        {label}
      </label>
      <textarea
        id={id}
        className={gaya.teks}
        rows={satu ? 2 : Math.max(2, Array.isArray(nilai) ? nilai.length : 1)}
        value={teks}
        onChange={(e) => setTeks(e.target.value)}
        onFocus={() => (ubah ? ubah.setAktif(id) : fokus?.())}
        onSelect={(e) => kemasKursor(e.currentTarget)}
        onBlur={() => (teks !== asal ? void simpan(teks) : undefined)}
      />
      {ubah && pilihan ? (
        <AlatUbah
          key={`${pilihan.indeks}:${pilihan.frasa}`}
          frasa={pilihan.frasa}
          baris={pilihan.indeks}
          bahasa={ubah.bahasa}
          konteks={ubah.konteks}
          guna={(baru) => {
            const t = satu ? baru : gantiBaris(teks, pilihan.indeks, baru);
            setTeks(t);
            void simpan(t);
          }}
        />
      ) : null}
    </div>
  );
}

type PropDwi = {
  band: string;
  tajuk: string;
  nilai: Record<Bahasa, string[] | string>;
  simpan: (b: Bahasa, v: string) => Promise<void>;
  ubah: Omit<UbahMedan, 'bahasa'>;
};

function Dwi({ band, tajuk, nilai, simpan, ubah }: PropDwi) {
  const { t } = useI18n();
  return (
    <div className={gaya.dwi} role="group" aria-label={`${band} · ${tajuk}`}>
      {BAHASA.map((b) => (
        <Medan key={b} awalan={band} label={`${tajuk} · ${t(`app.bahasa.${b}` as KunciTeks)}`} nilai={nilai[b]} satu={!Array.isArray(nilai[b])} simpan={(v) => simpan(b, v)} ubah={{ ...ubah, bahasa: b }} />
      ))}
    </div>
  );
}

export function BankFrasa({ kit, kelas }: { kit: Kit; kelas: Kelas }) {
  const { t, bahasa } = useI18n();
  const nama = (kod: string) => kelas.komponen.find((k) => k.kod === kod)?.nama ?? kod;
  const [aktif, setAktif] = useState<string | null>(null);
  // Nama murid dibaca ketika guru menekan gaya: gerbang keluar menyekat frasa yang menyebut murid kelas ini (D5).
  const konteks = async (): Promise<KonteksUbah> => ({
    senaraiNama: (await db.murid.where('kelasId').equals(kelas.id).toArray()).map((m) => m.nama),
    larangan: (await db.kit.get(kit.id))?.larangan ?? kit.larangan,
  });
  const ubah = { aktif, setAktif, konteks };
  return (
    <section className={gaya.bank} aria-labelledby="kit-bank">
      <h2 id="kit-bank" className={gaya.subtajuk}>
        {t('kit.bank')}
      </h2>
      <p className={gayaKelas.nota}>{t('kit.bank_nota', { nama: '{nama}' })}</p>
      {kit.band.map((band, i) => {
        const f = kit.frasa[band.kod];
        if (!f) return null;
        return (
          <details key={band.kod} className={gaya.band} open={i === 0}>
            <summary>
              <span className={gaya.kodBand}>{band.kod}</span>
              <span>{bahasa === 'ms' ? band.label_ms : band.label_en}</span>
              <span className={gaya.julat}>{t('kit.band_julat', { min: band.julat[0], maks: band.julat[1] })}</span>
            </summary>
            <Dwi band={band.kod} tajuk={t('kit.pembuka')} nilai={f.pembuka} simpan={(b, v) => ubahKit(kit.id, (k) => void (k.frasa[band.kod]!.pembuka[b] = baris(v)))} ubah={ubah} />
            {(['kekuatan', 'langkah'] as const).map((jenis) =>
              Object.entries(f[jenis]).map(([kod, sel]) => (
                <Dwi
                  band={band.kod}
                  key={`${jenis}-${kod}`}
                  tajuk={t(`kit.${jenis}` as KunciTeks, { komponen: nama(kod) })}
                  nilai={sel}
                  simpan={(b, v) => ubahKit(kit.id, (k) => void (k.frasa[band.kod]![jenis][kod]![b] = baris(v)))}
                  ubah={ubah}
                />
              )),
            )}
            {KEHADIRAN.map((aras) => (
              <Dwi
                band={band.kod}
                key={aras}
                tajuk={t(`kit.kehadiran.${aras}` as KunciTeks)}
                nilai={f.kehadiran[aras]}
                simpan={(b, v) => ubahKit(kit.id, (k) => void (k.frasa[band.kod]!.kehadiran[aras][b] = v.trim()))}
                ubah={ubah}
              />
            ))}
          </details>
        );
      })}
      <details className={gaya.band}>
        <summary>
          <span>{t('kit.pemerhatian')}</span>
        </summary>
        <p className={gayaKelas.nota}>{t('kit.pemerhatian_nota', { n: pemerhatianConfig.maks })}</p>
        {pemerhatianConfig.kod.map(({ kod }) => (
          <Dwi
            band={t('kit.pemerhatian')}
            key={kod}
            tajuk={t(`pemerhatian.kod.${kod}` as KunciTeks)}
            nilai={kit.pemerhatian?.[kod] ?? kitLalai.pemerhatian[kod]!}
            simpan={(b, v) =>
              ubahKit(kit.id, (k) => {
                // J11: kit lama tanpa medan ini disalin dari templat dahulu supaya suntingan satu kod tidak membuang yang lain.
                const p = { ...kitLalai.pemerhatian, ...k.pemerhatian };
                p[kod] = { ...p[kod]!, [b]: v.trim() };
                k.pemerhatian = p;
              })
            }
            ubah={ubah}
          />
        ))}
      </details>
      <h2 className={gaya.subtajuk}>{t('kit.larangan')}</h2>
      <Medan label={t('kit.larangan_nota')} fokus={() => setAktif(null)} nilai={kit.larangan} simpan={(v) => ubahKit(kit.id, (k) => void (k.larangan = baris(v)))} />
    </section>
  );
}
