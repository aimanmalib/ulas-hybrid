import { terjemah, type KunciTeks } from '../i18n';
import type { Bendera, Kelas, Kit, Murid, Pilihan, Ulasan } from '../kelas/skema';
import { bahasaKelas, bendera, sebutKehadiran, semakDraf, semakSalinan, semakTeks, type KonteksSemak, type SebabDraf } from '../pengesah';
import { appConfig } from '../config';
import { ayatPemerhatian, gantiNama, namaPaparan, pasangDariKit } from '../templat/pasang';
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
  /** J11: Nano dicuba untuk membaca nota guru tetapi gagal (ulasan tanpa ayat pemerhatian, bendera amaran). */
  pemerhatianGagal?: boolean;
  /** J19: Nano memilih kod yang perkataan nota tidak sokong; kod itu dibuang (bendera maklumat). */
  notaTidakDipakai?: boolean;
  masa_ms: number;
  /** Putaran variasi frasa bila guru menjana semula satu murid. */
  putaran?: number;
  /** J5d: frasa pembuka EN murid sebelum ini dalam tertib nama (`frasaPembuka`). */
  pembukaSebelum?: string[];
  id?: string;
}

const sebabTeks = (s: SebabDraf[], b: 'ms' | 'en') => s.map((x) => terjemah(b, `pengesah.sebab.${x}` as KunciTeks)).join(', ');

const kiraPerkataan = (s: string) => s.split(/\s+/).filter(Boolean).length;

/**
 * J26: a draft that copied the teacher note can end with a lone quote mark (`…rich vocabulary. "`). An unmatched quote at the end is
 * dropped before the validator and the name step; a quote with its partner stays. Exported for the regression test.
 * J33: a sentence that opens with "The student" / "This student" (`pembuka_ganti_nama`) opens with the name placeholder instead.
 */
export function bersihDraf(draf: string): string {
  let t = draf.trim();
  for (const p of ulasanConfig.pembuka_ganti_nama) {
    const corak = new RegExp(`(^|[.!?]\\s+)${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g');
    t = t.replace(corak, (_, awal: string) => `${awal}${ulasanConfig.pemegang_nama_draf}`);
  }
  for (;;) {
    const akhir = t.at(-1);
    const lurus = akhir === '"' && (t.match(/"/g) ?? []).length % 2 === 1;
    const lengkung = (akhir === '\u201C' || akhir === '\u201D') && (t.match(/\u201C/g) ?? []).length !== (t.match(/\u201D/g) ?? []).length;
    if (!lurus && !lengkung) return t;
    t = t.slice(0, -1).trimEnd();
  }
}

/** Sambung ayat ke draf bila jumlahnya masih dalam had panjang kelas; jika tidak draf dikekalkan (ulasan tidak dipanjangkan melebihi had). */
function sambungMuat(draf: string, ayat: string[], panjang: Kelas['panjang']): string {
  if (ayat.length === 0) return draf;
  const d = draf.trim();
  const teks = [/[.!?]$/.test(d) ? d : `${d}.`, ...ayat].join(' ');
  return kiraPerkataan(teks) <= appConfig.panjang_ulasan[panjang].maks_perkataan ? teks : draf;
}

// Pecah selepas . ! ? tanpa lookbehind (Safari < 16.4, D140): ruang selepas tanda baca diganti pemisah, kemudian dipecah.
const pecahAyat = (teks: string) => teks.trim().replace(/([.!?])\s+/g, '$1\u0000').split('\u0000').filter(Boolean);
const muat = (ayat: string[], panjang: Kelas['panjang']) => kiraPerkataan(ayat.join(' ')) <= appConfig.panjang_ulasan[panjang].maks_perkataan;

/**
 * J11 (D64): ayat pemerhatian disambung ke draf EN Nano supaya BM dan EN membawa pemerhatian yang sama, selagi dalam had panjang.
 * J33 (menggantikan sambungan kehadiran J19): bila susunan kelas memasukkan kehadiran, ayat draf Nano yang menyebut kehadiran dibuang
 * dan ayat kehadiran kit bagi kategori yang dikira SENTIASA disambung (BM dan EN sama). Melebihi had panjang = ayat TERAKHIR draf Nano
 * digugurkan dahulu (sekurang-kurangnya satu kekal), kemudian ayat pemerhatian; ayat kehadiran tidak pernah digugurkan.
 */
function denganPemerhatian(draf: string, kit: Kit, pilihan: Pilihan, panjang: Kelas['panjang'], nama: string): string {
  const pem = ayatPemerhatian(kit, pilihan, 'en', panjang).map((a) => gantiNama(a, nama));
  const nano = pecahAyat(draf).map((a) => (/[.!?]$/.test(a) ? a : `${a}.`));
  if (!ulasanConfig.susunan[panjang].kehadiran) return sambungMuat(draf, pem, panjang);
  let tanpaHadir = nano.filter((a) => !sebutKehadiran(a));
  if (tanpaHadir.length === 0) tanpaHadir = nano.slice(0, 1);
  const f = kit.frasa[pilihan.band] ?? kit.frasa[kit.band[0]!.kod]!;
  const hadir = pilihan.kehadiran ? [gantiNama(f.kehadiran[pilihan.kehadiran].en, nama)] : [];
  let p = pem;
  while (!muat([...tanpaHadir, ...p, ...hadir], panjang) && tanpaHadir.length > 1) tanpaHadir = tanpaHadir.slice(0, -1);
  if (!muat([...tanpaHadir, ...p, ...hadir], panjang)) p = [];
  return [...tanpaHadir, ...p, ...hadir].join(' ');
}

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
    const draf = bersihDraf(i.jawapan.draf_en);
    const tolak = [...salin.tolak, ...semakDraf(draf, pilihan.band, k)];
    if (draf.trim() && !draf.includes(ulasanConfig.pemegang_nama_draf)) tolak.push('tanpa_nama');
    if (tolak.length === 0) {
      const nama = namaPaparan(murid.nama, kit.gaya.nama);
      en = denganPemerhatian(gantiNama(draf, nama, ulasanConfig.pemegang_nama_draf), kit, pilihan, kelas.panjang, nama);
      sumber = 'ON_DEVICE';
    } else {
      flag.push(bendera('draf_ditolak', 'amaran', (b) => ({ sebab: sebabTeks(tolak, b) })));
    }
  } else if (i.perantiGagal) flag.push(bendera('peranti_gagal', 'amaran'));
  if (i.pemerhatianGagal) flag.push(bendera('pemerhatian_gagal', 'amaran'));
  if (i.notaTidakDipakai) flag.push(bendera('nota_tidak_dipakai', 'maklumat'));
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
