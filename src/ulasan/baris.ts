import { useSyncExternalStore } from 'react';
import { db } from '../kelas/db';
import { ikutNama } from '../kelas/guna';
import type { Kelas, Kit, Murid, Pilihan, Ulasan } from '../kelas/skema';
import { segarStatusModel, tetapStatusModel } from '../model/status';
import { frasaPembuka } from '../pengesah';
import { pengesahConfig } from '../pengesah/config';
import { namaPaparan } from '../templat/pasang';
import { kiraPilihan } from '../templat/pilihan';
import { ulasanConfig } from './config';
import { binaUlasan } from './jana';
import { binaPengelas, pemerhatianConfig, tapisBukti, type Pengelas } from './pemerhatian';
import { binaPenulisPeranti, type PenulisPeranti } from './peranti';
import { promptMurid, promptSistem } from './prompt';
import { huraiJawapan, skemaPilihanUlasan } from './skema';

export type Mod = 'peranti' | 'templat';

/** Keadaan baris gilir setiap kelas (PRD §4.5: berturutan, boleh jeda, simpan setiap murid). */
export type KeadaanBaris =
  | { status: 'rehat' }
  | {
      status: 'menyediakan' | 'berjalan' | 'dijeda' | 'siap';
      mod: Mod;
      jumlah: number;
      selesai: number;
      /** Murid yang tidak boleh dijana (markah tidak lengkap); dibetulkan di skrin Murid. */
      dilangkau: number;
      semasa: string | null;
      purata_ms: number;
    }
  | { status: 'gagal'; mod: Mod; sebab: 'tiada_kit' | 'peranti' };

const REHAT: KeadaanBaris = { status: 'rehat' };
const keadaan = new Map<string, KeadaanBaris>();
const jeda = new Set<string>();
const pendengar = new Set<() => void>();

type KilangPenulis = (kelas: Kelas, kit: Kit) => Promise<PenulisPeranti | null>;
let kilang: KilangPenulis = (kelas, kit) => binaPenulisPeranti(promptSistem(kelas, kit), skemaPilihanUlasan(kelas, kit.band));
type KilangPengelas = () => Promise<Pengelas | null>;
let kilangPengelas: KilangPengelas = () => binaPengelas();

function tetap(id: string, k: KeadaanBaris) {
  keadaan.set(id, k);
  pendengar.forEach((f) => f());
}

function tamatMasa<T>(p: Promise<T>, s: number): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([p, new Promise<T>((_, tolak) => (t = setTimeout(() => tolak(new Error('tamat_masa')), s * 1000)))]).finally(() => clearTimeout(t));
}

async function muat(kelasId: string): Promise<{ kelas: Kelas; kit: Kit; murid: Murid[]; ada: Ulasan[] } | null> {
  const kelas = await db.kelas.get(kelasId);
  const kit = kelas?.kitId ? await db.kit.get(kelas.kitId) : undefined;
  if (!kelas || !kit) return null;
  const murid = await db.murid.where('kelasId').equals(kelasId).toArray();
  const ada = await db.ulasan.where('kelasId').equals(kelasId).toArray();
  return { kelas, kit, murid, ada };
}

/** Simpan satu ulasan; ulasan lama murid yang sama dibuang dalam transaksi yang sama (satu ulasan setiap murid). */
async function simpan(u: Ulasan): Promise<void> {
  await db.transaction('rw', db.ulasan, async () => {
    await db.ulasan.where('muridId').equals(u.muridId).delete();
    await db.ulasan.put(u);
  });
}

/**
 * J5d: frasa pembuka EN murid sebelum ini dalam tertib nama (`tertib` sudah disusun `ikutNama`), termasuk ulasan sedia ada. Dikongsi baris gilir
 * dan main semula rakaman (J3) supaya kedua-duanya menilai pembuka berulang dengan cara yang sama.
 */
export function penjejakPembuka(tertib: Murid[], kit: Kit, ada: Ulasan[]) {
  const pembuka = new Map(ada.map((u) => [u.muridId, u.teks.en]));
  return {
    sebelum: (m: Murid) =>
      tertib.slice(Math.max(0, tertib.indexOf(m) - pengesahConfig.pembuka_berturut_maks), tertib.indexOf(m)).map((x) => {
        const en = pembuka.get(x.id);
        return en ? frasaPembuka(en, namaPaparan(x.nama, kit.gaya.nama)) : '';
      }),
    catat: (muridId: string, en: string) => void pembuka.set(muridId, en),
  };
}

/**
 * Jana ulasan kelas. Murid yang sudah ada ulasan untuk kit semasa dilangkau (sambung selepas jeda atau muat semula); `hanya` = jana semula
 * satu murid dengan putaran frasa baharu; `semua` = jana semula seluruh kelas KECUALI ulasan yang guru sunting (suntingan tidak ditindih). Mod peranti: model disediakan dahulu (muat turun dengan kemajuan); satu murid gagal = teks kit
 * dengan bendera, baris tidak berhenti.
 */
export async function mulaJana(kelasId: string, mod: Mod, o: { hanya?: string; semua?: boolean } = {}): Promise<KeadaanBaris> {
  const kini = keadaan.get(kelasId);
  if (kini && (kini.status === 'berjalan' || kini.status === 'menyediakan')) return kini;
  jeda.delete(kelasId);
  const d = await muat(kelasId);
  if (!d) {
    tetap(kelasId, { status: 'gagal', mod, sebab: 'tiada_kit' });
    return keadaan.get(kelasId)!;
  }
  const { kelas, kit } = d;
  const semasa = d.ada.filter((u) => u.kitId === kit.id);
  const siapId = new Set(semasa.map((u) => u.muridId));
  const disuntingId = new Set(semasa.filter((u) => u.disunting).map((u) => u.muridId));
  const kekal = o.semua ? disuntingId : siapId;
  // Tertib nama = tertib guru membaca (J5d): pembuka berulang dikesan merentas murid bersebelahan, termasuk ulasan sedia ada.
  const tertib = [...d.murid].sort(ikutNama);
  const sasaran = o.hanya ? tertib.filter((m) => m.id === o.hanya) : tertib.filter((m) => !kekal.has(m.id));
  const pembuka = penjejakPembuka(tertib, kit, semasa);
  const asas = { mod, jumlah: o.hanya ? 1 : d.murid.length, selesai: o.hanya ? 0 : d.murid.length - sasaran.length, dilangkau: 0, semasa: null, purata_ms: 0 };
  let penulis: PenulisPeranti | null = null;
  let pengelas: Pengelas | null = null;
  if (mod === 'peranti') {
    tetap(kelasId, { status: 'menyediakan', ...asas });
    try {
      penulis = await kilang(kelas, kit);
      if (!penulis) throw new Error('belum_dipasang');
      await penulis.sediakan((p) => tetapStatusModel({ status: 'downloading', pecahan: p }));
      await segarStatusModel();
      // J11: pengelas nota memakai model yang sama (sudah disediakan); tiada = ulasan tanpa ayat pemerhatian, bukan ralat.
      pengelas = await kilangPengelas().catch(() => null);
    } catch (e) {
      console.error(e);
      await segarStatusModel().catch(() => undefined);
      tetap(kelasId, { status: 'gagal', mod, sebab: 'peranti' });
      return keadaan.get(kelasId)!;
    }
  }
  const s = { ...asas };
  let masaJumlah = 0;
  let dijana = 0;
  for (const murid of sasaran) {
    if (jeda.has(kelasId)) {
      tetap(kelasId, { status: 'dijeda', ...s, semasa: null });
      return keadaan.get(kelasId)!;
    }
    tetap(kelasId, { status: 'berjalan', ...s, semasa: murid.id });
    const dikira = kiraPilihan(murid, kelas, kit.band);
    if (!dikira) {
      s.dilangkau++;
      s.selesai++;
      continue;
    }
    const mula = performance.now();
    const { pilihan, pemerhatianGagal, notaTidakDipakai } = await denganPemerhatian(dikira, murid.nota, pengelas);
    let jawapan = null;
    let perantiGagal = false;
    if (penulis) {
      try {
        const teks = await tamatMasa(penulis.tulis(promptMurid(murid, kelas, kit, pilihan)), ulasanConfig.had_masa_peranti_s);
        jawapan = huraiJawapan(teks, kelas, kit.band);
        perantiGagal = jawapan === null;
      } catch (e) {
        // P5h: kegagalan model peranti untuk SATU murid ditangani (ulasan templat + bendera `peranti_gagal` di skrin), jadi amaran,
        // bukan ralat konsol. Diukur: Chrome 157 kadang-kadang menolak satu prompt dengan `UnknownError: kErrorUnknown`.
        console.warn('draf peranti gagal; ulasan templat dipakai', e);
        perantiGagal = true;
      }
    }
    const masa_ms = Math.round(performance.now() - mula);
    const lama = d.ada.find((u) => u.muridId === murid.id);
    const namaLain = d.murid.filter((m) => m.id !== murid.id).map((m) => m.nama);
    const putaran = o.hanya ? Date.now() : 0;
    const u = binaUlasan({ kelas, kit, murid, namaLain, pilihan, jawapan, perantiGagal, pemerhatianGagal, notaTidakDipakai, masa_ms, putaran, pembukaSebelum: pembuka.sebelum(murid), id: lama?.id });
    pembuka.catat(murid.id, u.teks.en);
    // R66 (D132): the class kit changed while this pupil was being written (the recorded run or a new kit replaced it). Stop without
    // saving, so a comment for the old kit does not delete the recorded or newer comment of this pupil.
    if ((await db.kelas.get(kelasId))?.kitId !== kit.id) {
      tetap(kelasId, { status: 'dijeda', ...s, semasa: null });
      return keadaan.get(kelasId)!;
    }
    await simpan(u);
    masaJumlah += masa_ms;
    dijana++;
    s.selesai++;
    s.purata_ms = Math.round(masaJumlah / dijana);
  }
  tetap(kelasId, { status: 'siap', ...s, semasa: null });
  return keadaan.get(kelasId)!;
}

/**
 * J11 (D64): Nano membaca nota guru SATU murid di peranti dan memilih kod pemerhatian (panggilan berasingan dari draf, prompt sama
 * dengan gerbang 60 nota berlabel). Nota kosong = tiada panggilan. Gagal = tiada pemerhatian + bendera, baris tidak berhenti.
 * J19: kod yang tidak disokong perkataan nota sendiri (`tapisBukti`) dibuang; ada yang dibuang = bendera maklumat "nota tidak dipakai".
 */
async function denganPemerhatian(
  pilihan: Pilihan,
  nota: string,
  pengelas: Pengelas | null,
): Promise<{ pilihan: Pilihan; pemerhatianGagal: boolean; notaTidakDipakai: boolean }> {
  if (!pengelas || !nota.trim()) return { pilihan, pemerhatianGagal: false, notaTidakDipakai: false };
  try {
    const { diterima, ditolak } = tapisBukti(nota, await tamatMasa(pengelas.kelas(nota), pemerhatianConfig.had_masa_s));
    return { pilihan: diterima.length ? { ...pilihan, pemerhatian: diterima } : pilihan, pemerhatianGagal: false, notaTidakDipakai: ditolak.length > 0 };
  } catch (e) {
    console.warn('pemerhatian peranti gagal; ulasan tanpa ayat pemerhatian', e);
    return { pilihan, pemerhatianGagal: true, notaTidakDipakai: false };
  }
}

/** Jeda selepas murid semasa (Nano tidak boleh dihentikan di tengah jawapan tanpa membuang kerja). */
export function jedaJana(kelasId: string): void {
  jeda.add(kelasId);
}

/** Anggaran baki saat: purata sebenar bila ada, jika tidak anggaran config (D34). */
export function anggaranBaki(k: KeadaanBaris): number | null {
  if (k.status === 'rehat' || k.status === 'gagal') return null;
  const setiap = k.purata_ms > 0 ? k.purata_ms / 1000 : k.mod === 'peranti' ? ulasanConfig.anggaran_saat_peranti : ulasanConfig.anggaran_saat_templat;
  return Math.ceil((k.jumlah - k.selesai) * setiap);
}

export function useBaris(kelasId: string): KeadaanBaris {
  return useSyncExternalStore(
    (f) => {
      pendengar.add(f);
      return () => pendengar.delete(f);
    },
    () => keadaan.get(kelasId) ?? REHAT,
  );
}

/** Ujian sahaja: ganti penulis peranti dan kosongkan keadaan. */
export function setKilangPenulisUjian(k: KilangPenulis, p: KilangPengelas = async () => null): void {
  kilang = k;
  kilangPengelas = p;
  keadaan.clear();
  jeda.clear();
}
