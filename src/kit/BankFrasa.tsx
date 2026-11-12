import { useId, useState } from 'react';
import { useI18n, type KunciTeks } from '../i18n';
import { db } from '../kelas/db';
import type { Kelas, Kit } from '../kelas/skema';
import gayaKelas from '../kelas/Kelas.module.css';
import gaya from './Kit.module.css';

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

type PropMedan = { label: string; awalan?: string; nilai: string[] | string; simpan: (v: string) => Promise<void>; satu?: boolean };

/** `awalan` (kod band) hanya untuk pembaca skrin: label setiap medan unik walaupun setiap band mengulang tajuk yang sama. */
function Medan({ label, awalan, nilai, simpan, satu }: PropMedan) {
  const id = useId();
  const asal = Array.isArray(nilai) ? nilai.join('\n') : nilai;
  const [teks, setTeks] = useState(asal);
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
        onBlur={() => (teks !== asal ? void simpan(teks) : undefined)}
      />
    </div>
  );
}

type PropDwi = { band: string; tajuk: string; nilai: Record<Bahasa, string[] | string>; simpan: (b: Bahasa, v: string) => Promise<void> };

function Dwi({ band, tajuk, nilai, simpan }: PropDwi) {
  const { t } = useI18n();
  return (
    <div className={gaya.dwi} role="group" aria-label={`${band} · ${tajuk}`}>
      {BAHASA.map((b) => (
        <Medan key={b} awalan={band} label={`${tajuk} · ${t(`app.bahasa.${b}` as KunciTeks)}`} nilai={nilai[b]} satu={!Array.isArray(nilai[b])} simpan={(v) => simpan(b, v)} />
      ))}
    </div>
  );
}

export function BankFrasa({ kit, kelas }: { kit: Kit; kelas: Kelas }) {
  const { t, bahasa } = useI18n();
  const nama = (kod: string) => kelas.komponen.find((k) => k.kod === kod)?.nama ?? kod;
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
            <Dwi band={band.kod} tajuk={t('kit.pembuka')} nilai={f.pembuka} simpan={(b, v) => ubahKit(kit.id, (k) => void (k.frasa[band.kod]!.pembuka[b] = baris(v)))} />
            {(['kekuatan', 'langkah'] as const).map((jenis) =>
              Object.entries(f[jenis]).map(([kod, sel]) => (
                <Dwi
                  band={band.kod}
                  key={`${jenis}-${kod}`}
                  tajuk={t(`kit.${jenis}` as KunciTeks, { komponen: nama(kod) })}
                  nilai={sel}
                  simpan={(b, v) => ubahKit(kit.id, (k) => void (k.frasa[band.kod]![jenis][kod]![b] = baris(v)))}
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
              />
            ))}
          </details>
        );
      })}
      <h2 className={gaya.subtajuk}>{t('kit.larangan')}</h2>
      <Medan label={t('kit.larangan_nota')} nilai={kit.larangan} simpan={(v) => ubahKit(kit.id, (k) => void (k.larangan = baris(v)))} />
    </section>
  );
}
