import { terjemah, type KunciTeks } from '../i18n';
import type { Bendera, Kelas, Kit, Murid, Pilihan, Ulasan } from '../kelas/skema';
import { bahasaKelas, bendera, semakDraf, semakSalinan, semakTeks, type KonteksSemak, type SebabDraf } from '../pengesah';
import { gantiNama, namaPaparan, pasangDariKit } from '../templat/pasang';
import { purataPeratus } from '../templat/pilihan';
import { ulasanConfig } from './config';
import type { JawapanPeranti } from './skema';

export interface InputUlasan {
  kelas: Kelas;
  kit: Kit;
  murid: Murid;
  /** Nama murid lain dalam kelas (untuk semakan "nama murid lain"). */
  namaLain: string[];
  /** Pilihan dikira aplikasi (`kiraPilihan`); sentiasa yang disimpan (D34). */
  pilihan: Pilihan;
  /** Jawapan Nano yang sudah dihurai; tiada = mod templat. */
  jawapan?: JawapanPeranti | null;
  /** Nano dicuba tetapi gagal (ralat, tamat masa, jawapan bukan skema). */
  perantiGagal?: boolean;
  masa_ms: number;
  /** Putaran variasi frasa bila guru menjana semula satu murid. */
  putaran?: number;
  /** J5d: frasa pembuka EN murid sebelum ini dalam tertib nama (`frasaPembuka`). */
  pembukaSebelum?: string[];
  id?: string;
}

const sebabTeks = (s: SebabDraf[], b: 'ms' | 'en') => s.map((x) => terjemah(b, `pengesah.sebab.${x}` as KunciTeks)).join(', ');

/**
 * Bina satu ulasan (PRD §4.5): BM sentiasa dari frasa kit (`nano_tulis_ms` false, D34), EN = draf Nano jika lulus pengesah, jika tidak
 * frasa EN kit. Sumber `ON_DEVICE` hanya bila draf Nano dipakai. Setiap keputusan pengesah menjadi bendera dengan sebab BM dan EN.
 */
export function binaUlasan(i: InputUlasan): Ulasan {
  const { kelas, kit, murid, pilihan } = i;
  const benih = `${murid.id}|${i.putaran ?? 0}`;
  const o = { nama: murid.nama, panjang: kelas.panjang, benih };
  const k: KonteksSemak = { kelas, kit, murid, namaLain: i.namaLain, purata: purataPeratus(murid, kelas.komponen) ?? 0, pembukaSebelum: i.pembukaSebelum };
  const flag: Bendera[] = [];
  let en = pasangDariKit(kit, pilihan, 'en', o);
  let sumber: Ulasan['sumber'] = 'TEMPLAT';
  if (i.jawapan) {
    const salin = semakSalinan(i.jawapan.salinan, pilihan, kit.band);
    flag.push(...salin.bendera);
    const tolak = [...salin.tolak, ...semakDraf(i.jawapan.draf_en, pilihan.band, k)];
    if (tolak.length === 0) {
      en = gantiNama(i.jawapan.draf_en.trim(), namaPaparan(murid.nama, kit.gaya.nama), ulasanConfig.pemegang_nama_draf);
      sumber = 'ON_DEVICE';
    } else {
      flag.push(bendera('draf_ditolak', 'amaran', (b) => ({ sebab: sebabTeks(tolak, b) })));
    }
  } else if (i.perantiGagal) flag.push(bendera('peranti_gagal', 'amaran'));
  const teks = { ms: pasangDariKit(kit, pilihan, 'ms', o), en };
  for (const b of bahasaKelas(kelas.bahasa)) flag.push(...semakTeks(teks[b], b, k));
  return {
    id: i.id ?? globalThis.crypto.randomUUID(),
    kelasId: kelas.id,
    muridId: murid.id,
    kitId: kit.id,
    sumber,
    pilihan,
    teks,
    bendera: flag,
    disunting: false,
    masa_ms: i.masa_ms,
  };
}

/** Guru menyunting teks: pengesah dijalankan semula atas teks baharu (larangan, nama lain, panjang); bendera Nano lama dibuang. */
export function suntingUlasan(u: Ulasan, teks: Ulasan['teks'], konteks: Omit<KonteksSemak, 'purata'>): Ulasan {
  const k: KonteksSemak = { ...konteks, purata: purataPeratus(konteks.murid as Murid, konteks.kelas.komponen) ?? 0 };
  const bendera = bahasaKelas(konteks.kelas.bahasa).flatMap((b) => semakTeks(teks[b], b, k));
  return { ...u, teks, bendera, disunting: true };
}
