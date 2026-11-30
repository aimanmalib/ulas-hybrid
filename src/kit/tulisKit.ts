import { appConfig } from '../config';
import { db } from '../kelas/db';
import type { Kit } from '../kelas/skema';
import { pratonton, type PenghantarAwan } from '../keluar/hantarAwan';
import type { Padanan } from '../keluar/semak';
import { binaKitRequest } from '../keluar/permintaan';
import { hantarDenganCubaSemula, type PilihanCuba } from './cubaSemula';
import { kelasRalatAwan, type SebabGagalAwan } from './ralat';
import type { PenulisKitPeranti } from './peranti';
import type { ConfigKit } from './remoteConfig';
import { tulisKitPeranti, type HentiPeranti, type KemajuanPeranti, type PilihanPeranti } from './sandaranPeranti';
import { huraiKit } from './skema';
import { binaKit } from './templat';

/** Kenapa kit jatuh ke TEMPLAT (dipapar kepada guru; kunci i18n `kit.sebab.*`). */
export type SebabTemplat = 'tiada_awan' | SebabGagalAwan | 'jawapan_tidak_sah' | 'peranti_batal' | 'peranti_tamat';

/** Kit dari sandaran peranti (J7): berapa band Nano tulis, kenapa berhenti, dan kenapa awan gagal dahulu. */
export interface SandaranKit {
  siap: number;
  jumlah: number;
  henti?: HentiPeranti;
  sebab_awan: SebabTemplat;
}

export type HasilKit =
  | { status: 'siap'; kit: Kit; tempoh_ms: number; sebab?: SebabTemplat; sandaran?: SandaranKit }
  | { status: 'had_kadar'; baki_s: number }
  | { status: 'disekat'; padanan: Padanan[] }
  | { status: 'tidak_sah' | 'terlalu_besar' | 'tiada_kelas' | 'ralat' }
  /** J31: guru memilih larian rakaman semasa menunggu; tiada kit disimpan (rakaman sudah menggantikannya). */
  | { status: 'dibatal' };

export interface PilihanTulis extends Pick<PilihanCuba, 'tidur' | 'rawak' | 'kemajuan'> {
  /** "Tulis semula kit" = tindakan sedar (PRD §4.4); tanpanya kit cache dipulangkan. */
  paksa?: boolean;
  /**
   * Dibina malas (Firebase dimuat hanya bila perlu); `null` = awan belum dipasang. Senarai = model ikut keutamaan (J2). `model` = senarai
   * dari Remote Config (D137); tiada = `config/ai.json`.
   */
  penghantar: (model?: readonly string[]) => Promise<PenghantarAwan | PenghantarAwan[] | null>;
  /**
   * D137: Firebase Remote Config (model kit + frasa larangan tambahan). Dipanggil SEKALI, hanya bila panggilan model akan benar-benar
   * berlaku (awan dipasang, had kadar lulus, gerbang keluar lulus, dalam talian). Tiada = nilai `config/`.
   */
  configKit?: () => Promise<ConfigKit>;
  jam?: () => number;
  /** Keadaan talian pelayar (lalai `navigator.onLine`); diganti dalam ujian. */
  dalamTalian?: () => boolean;
  /** J7: penulis kit padat di peranti bila awan gagal; `null` = Nano tidak sedia (terus templat). Tiada = tiada sandaran peranti. */
  peranti?: () => Promise<PenulisKitPeranti | null>;
  /** Butang "Berhenti" guru semasa sandaran peranti; sebab `SEBAB_RAKAMAN` (J31) = berhenti di mana-mana fasa tanpa menyimpan kit. */
  isyarat?: AbortSignal;
  kemajuanPeranti?: (k: KemajuanPeranti) => void;
  configPeranti?: PilihanPeranti['config'];
}

const MODEL_TEMPLAT = 'templat';
/** J31: sebab batal bila guru memilih larian rakaman semasa kit sedang ditulis. */
export const SEBAB_RAKAMAN = 'rakaman';

/** Had kadar klien 1 kit setiap `had_kadar_kit_saat` (PRD §7 kuota). Disimpan di localStorage supaya muat semula tidak memintasnya. */
function bakiHad(sekarang: number): number {
  const terakhir = Number(globalThis.localStorage?.getItem(appConfig.kunci_storan.kit_terakhir) ?? 0);
  const baki = terakhir + appConfig.had_kadar_kit_saat * 1000 - sekarang;
  return baki > 0 ? Math.ceil(baki / 1000) : 0;
}

const senaraiPenghantar = (d: PenghantarAwan | PenghantarAwan[] | null): PenghantarAwan[] => (d === null ? [] : Array.isArray(d) ? d : [d]);

export async function kitKelas(kelasId: string): Promise<Kit | undefined> {
  const kelas = await db.kelas.get(kelasId);
  return kelas?.kitId ? db.kit.get(kelas.kitId) : undefined;
}

/** Simpan kit sebagai kit tunggal kelas (kit lama kelas itu dibuang dalam transaksi yang sama). */
export async function simpanKit(kit: Kit): Promise<void> {
  await db.transaction('rw', db.kit, db.kelas, async () => {
    const lama = await db.kit.where('kelasId').equals(kit.kelasId).primaryKeys();
    await db.kit.bulkDelete(lama);
    await db.kit.add(kit);
    await db.kelas.update(kit.kelasId, { kitId: kit.id, dikemaskini: kit.dicipta });
  });
}

/**
 * Tulis kit kelas (PRD §4.4): cache → had kadar → Remote Config (D137, model + frasa larangan tambahan, had masa sendiri) → gerbang keluar
 * (`hantarAwan`, D5; cuba semula + model kedua J2) → `SkemaKit` → simpan. Awan
 * gagal atau jawapan tidak sah = sandaran peranti J7 (kit padat EN berperingkat, BM templat, D56) bila Nano sedia, jika tidak kit TEMPLAT.
 * Awan belum dipasang = TEMPLAT. Disekat atau konteks tidak sah = TIADA kit dan tiada permintaan: guru membetulkan konteks dahulu.
 */
export async function tulisKit(kelasId: string, p: PilihanTulis): Promise<HasilKit> {
  const jam = p.jam ?? Date.now;
  const kelas = await db.kelas.get(kelasId);
  if (!kelas) return { status: 'tiada_kelas' };
  if (!p.paksa) {
    const ada = await kitKelas(kelasId);
    if (ada) return { status: 'siap', kit: ada, tempoh_ms: 0 };
  }
  const mula = jam();
  const templat = async (sebab: SebabTemplat): Promise<HasilKit> => {
    const kit = binaKit(kelas, { sumber: 'TEMPLAT', model: MODEL_TEMPLAT });
    await simpanKit(kit);
    return { status: 'siap', kit, tempoh_ms: jam() - mula, sebab };
  };

  const dibina = await p.penghantar();
  let senarai = senaraiPenghantar(dibina);
  if (senarai.length === 0) return templat('tiada_awan');
  const baki = bakiHad(mula);
  if (baki > 0) return { status: 'had_kadar', baki_s: baki };

  const murid = await db.murid.where('kelasId').equals(kelasId).toArray();
  const kunci = appConfig.kunci_storan.kit_terakhir;
  const sebelum = globalThis.localStorage?.getItem(kunci) ?? null;
  globalThis.localStorage?.setItem(kunci, String(mula));
  const pulihHad = () => {
    if (sebelum === null) globalThis.localStorage?.removeItem(kunci);
    else globalThis.localStorage?.setItem(kunci, sebelum);
  };
  const dalamTalian = p.dalamTalian ?? (() => globalThis.navigator?.onLine !== false);
  const calon = binaKitRequest(kelas, murid);
  const nama = murid.map((m) => m.nama);
  // D137: Remote Config hanya bila permintaan model akan benar-benar keluar; payload disekat atau luar talian = tiada permintaan config.
  const cfg = p.configKit && dalamTalian() && pratonton(calon, nama).status === 'sedia' ? await p.configKit() : undefined;
  // J31: guru memilih larian rakaman semasa Remote Config ditanya = berhenti sebelum sebarang permintaan model (had kadar dipulihkan).
  if (cfg && p.isyarat?.aborted && p.isyarat.reason === SEBAB_RAKAMAN) {
    pulihHad();
    return { status: 'dibatal' };
  }
  if (cfg?.model_dari === 'remote_config' && cfg.model_awan.join('\n') !== senarai.map((x) => x.model).join('\n')) {
    const semula = senaraiPenghantar(await p.penghantar(cfg.model_awan));
    if (semula.length > 0) senarai = semula;
  }
  // Model kit hanya "dari Remote Config" bila senarai yang dipakai memang senarai itu.
  const dariRc = cfg?.model_dari === 'remote_config' && cfg.model_awan.join('\n') === senarai.map((x) => x.model).join('\n');
  const jauh = cfg ? { modelDari: dariRc ? ('remote_config' as const) : ('lalai' as const), frasaTambahan: cfg.frasa_tambahan } : {};
  const hasil = await hantarDenganCubaSemula(calon, nama, senarai, {
    tidur: p.tidur,
    rawak: p.rawak,
    kemajuan: p.kemajuan,
    dalamTalian,
    ...(p.isyarat ? { isyarat: p.isyarat } : {}),
  });
  const dibatal = () => p.isyarat?.aborted === true && p.isyarat.reason === SEBAB_RAKAMAN;
  if (dibatal()) return { status: 'dibatal' };
  if (hasil.status === 'disekat' || hasil.status === 'tidak_sah' || hasil.status === 'terlalu_besar') {
    // Tiada permintaan dibuat: had kadar tidak dikira.
    pulihHad();
    return hasil.status === 'disekat' ? { status: 'disekat', padanan: hasil.padanan } : { status: hasil.status };
  }
  const sandaran = async (sebab: SebabTemplat): Promise<HasilKit> => {
    const penulis = p.peranti ? await p.peranti().catch(() => null) : null;
    if (!penulis) return templat(sebab);
    const r = await tulisKitPeranti(kelas, murid, penulis, { isyarat: p.isyarat, kemajuan: p.kemajuanPeranti, config: p.configPeranti });
    if (dibatal()) return { status: 'dibatal' };
    if (!r.awan) return templat(r.henti === 'batal' ? 'peranti_batal' : r.henti === 'tamat' ? 'peranti_tamat' : sebab);
    const kit = binaKit(kelas, { sumber: 'ON_DEVICE', model: penulis.model, frasaTambahan: cfg?.frasa_tambahan }, r.awan, undefined, true);
    await simpanKit(kit);
    return { status: 'siap', kit, tempoh_ms: jam() - mula, sandaran: { siap: r.siap, jumlah: r.jumlah, henti: r.henti, sebab_awan: sebab } };
  };
  if (hasil.status === 'gagal') {
    const sebab = kelasRalatAwan(hasil.ralat, dalamTalian(), undefined, hasil.http);
    // Permintaan yang tidak sampai (luar talian) tidak dikira dalam had kadar: guru boleh cuba semula sebaik talian pulih.
    if (sebab === 'luar_talian') pulihHad();
    return sandaran(sebab);
  }
  const awan = huraiKit(hasil.jawapan.teks);
  if (!awan) return sandaran('jawapan_tidak_sah');
  // Model sebenar yang menjawab (J2: boleh jadi model kedua dalam senarai) dipapar pada lencana kit.
  const kit = binaKit(kelas, { sumber: hasil.jawapan.sumber, model: hasil.model, ...jauh }, awan);
  await simpanKit(kit);
  return { status: 'siap', kit, tempoh_ms: jam() - mula };
}
