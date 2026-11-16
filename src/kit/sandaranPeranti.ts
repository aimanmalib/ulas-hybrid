import { z } from 'zod';
import templatPrompt from '../prompt/kit-peranti.md?raw';
import type { Kelas, Murid } from '../kelas/skema';
import { binaKitRequest } from '../keluar/permintaan';
import { pengesahConfig } from '../pengesah/config';
import { bandDari, purataPeratus } from '../templat/pilihan';
import { aiConfig, kitConfig, kitLalai } from './config';
import type { PenulisKitPeranti } from './peranti';
import type { KitAwan } from './skema';

/** Kemajuan sandaran peranti yang skrin kit papar: band semasa, "n daripada m", had saat. */
export interface KemajuanPeranti {
  peringkat: number;
  jumlah: number;
  band: string;
  had_s: number;
}

/** Kenapa sandaran berhenti sebelum semua band siap: guru batal, had masa config, atau Nano gagal. */
export type HentiPeranti = 'batal' | 'tamat' | 'gagal';

export interface HasilPeranti {
  /** Frasa EN band yang siap (BM dan kehadiran dari kit templat); null = tiada band siap. */
  awan: KitAwan | null;
  siap: number;
  jumlah: number;
  henti?: HentiPeranti;
}

type BandConfig = (typeof kitConfig.band)[number];
type KelasKit = Pick<Kelas, 'subjek' | 'tahap' | 'penggal' | 'topik' | 'nada' | 'bahasa' | 'panjang' | 'komponen'>;

/** Band yang benar-benar ada murid dalam kelas ini (urutan config). Murid dengan markah tidak lengkap tidak dikira. */
export function bandDalamKelas(kelas: Pick<Kelas, 'komponen'>, murid: Pick<Murid, 'markah'>[]): BandConfig[] {
  const ada = new Set<string>();
  for (const m of murid) {
    const p = purataPeratus(m as Murid, kelas.komponen);
    if (p !== null) ada.add(bandDari(p, kitConfig.band));
  }
  return kitConfig.band.filter((b) => ada.has(b.kod));
}

/** Skema satu peringkat: EN sahaja, `variasi` frasa (tidak lebih), satu sel setiap komponen. */
function skemaPeringkat(variasi: number) {
  const Frasa = z.string().min(1).max(aiConfig.teks_maks_aksara);
  const Senarai = z.array(Frasa).min(1).max(variasi);
  const Sel = z.object({ komponen: z.string().min(1), en: Senarai }).strict();
  return z.object({ pembuka: Senarai, kekuatan: z.array(Sel), langkah: z.array(Sel) }).strict();
}

export function skemaJsonPeringkat(variasi: number = aiConfig.sandaran_peranti.variasi): Record<string, unknown> {
  const s = z.toJSONSchema(skemaPeringkat(variasi), { target: 'draft-7' }) as Record<string, unknown>;
  delete s.$schema;
  return s;
}

/** Prompt satu peringkat = templat tetap `src/prompt/kit-peranti.md` + ringkasan kelas agregat (sama dengan kit awan) + satu band. */
export function binaPromptPeringkat(jsonKelas: string, b: BandConfig, kelas: Pick<Kelas, 'komponen'>, variasi: number = aiConfig.sandaran_peranti.variasi): string {
  const nilai: Record<string, string> = {
    KELAS: jsonKelas,
    BAND: b.kod,
    LABEL: b.label_en,
    DARI: String(b.julat[0]),
    HINGGA: String(b.julat[1]),
    VARIASI: String(variasi),
    NAMA: kitConfig.pemegang_nama,
    KOD: kelas.komponen.map((k) => k.kod).join(', '),
    PUJIAN:
      b.julat[0] < pengesahConfig.pujian_purata_maks
        ? 'Students in this band can have a very low average: no praise words; describe the relatively stronger area plainly.'
        : 'Specific praise is fine; never exaggerated.',
  };
  return templatPrompt.replace(/\{\{(\w+)\}\}/g, (asal, k: string) => nilai[k] ?? asal);
}

function huraiPeringkat(teks: string, variasi: number): z.infer<ReturnType<typeof skemaPeringkat>> | null {
  const bersih = teks.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const sah = skemaPeringkat(variasi).safeParse(JSON.parse(bersih));
    return sah.success ? sah.data : null;
  } catch {
    return null;
  }
}

/** Tunggu `janji`, tetapi tolak serta-merta bila `isyarat` dibatalkan (Nano yang tidak menghormati isyarat tidak menahan guru). */
function perlumba<T>(janji: Promise<T>, isyarat: AbortSignal): Promise<T> {
  return new Promise<T>((lulus, tolak) => {
    const henti = () => tolak(new Error('dibatalkan'));
    if (isyarat.aborted) return henti();
    isyarat.addEventListener('abort', henti, { once: true });
    janji.then(lulus, tolak).finally(() => isyarat.removeEventListener('abort', henti));
  });
}

export interface PilihanPeranti {
  /** Batal oleh guru (butang "Berhenti"). */
  isyarat?: AbortSignal;
  kemajuan?: (k: KemajuanPeranti) => void;
  /** Lalai `config/ai.json` `sandaran_peranti`; ujian memberi nilai kecil. */
  config?: (typeof aiConfig)['sandaran_peranti'];
}

/**
 * Sandaran peranti kit (J7, D56; PRAHANTAR U7): BUKAN kit penuh dwibahasa. Satu peringkat setiap band yang ada murid dalam kelas,
 * EN sahaja, `variasi` frasa; BM dan kehadiran dari kit templat (`binaKit` dengan `bmTemplat`). SEMUA peringkat berkongsi satu had
 * `had_masa_s`; batal atau tamat = band yang sudah siap dikekalkan, selebihnya templat. Jawapan satu band yang tidak sah = band itu templat,
 * peringkat seterusnya diteruskan; Nano melontar ralat = berhenti (`gagal`).
 */
export async function tulisKitPeranti(kelas: KelasKit, murid: Pick<Murid, 'markah'>[], penulis: PenulisKitPeranti, p: PilihanPeranti = {}): Promise<HasilPeranti> {
  const c = p.config ?? aiConfig.sandaran_peranti;
  const senarai = bandDalamKelas(kelas, murid);
  const json = JSON.stringify(binaKitRequest(kelas, murid));
  const skema = skemaJsonPeringkat(c.variasi);
  const pengawal = new AbortController();
  const pemasa = setTimeout(() => pengawal.abort('tamat'), c.had_masa_s * 1000);
  const batal = () => pengawal.abort('batal');
  if (p.isyarat?.aborted) batal();
  p.isyarat?.addEventListener('abort', batal, { once: true });
  const frasa: KitAwan['frasa'] = [];
  let henti: HentiPeranti | undefined;
  try {
    for (const [i, b] of senarai.entries()) {
      if (pengawal.signal.aborted) break;
      p.kemajuan?.({ peringkat: i + 1, jumlah: senarai.length, band: b.kod, had_s: c.had_masa_s });
      let teks: string;
      try {
        teks = await perlumba(penulis.tulis(binaPromptPeringkat(json, b, kelas, c.variasi), skema, pengawal.signal), pengawal.signal);
      } catch {
        if (!pengawal.signal.aborted) henti = 'gagal';
        break;
      }
      const h = huraiPeringkat(teks, c.variasi);
      if (!h) continue;
      const sel = (s: { komponen: string; en: string[] }[]) => s.map((x) => ({ komponen: x.komponen, ms: [], en: x.en }));
      frasa.push({ band: b.kod, pembuka: { ms: [], en: h.pembuka }, kekuatan: sel(h.kekuatan), langkah: sel(h.langkah), kehadiran: kitLalai.kehadiran });
    }
  } finally {
    clearTimeout(pemasa);
    p.isyarat?.removeEventListener('abort', batal);
  }
  if (pengawal.signal.aborted) henti = pengawal.signal.reason === 'batal' ? 'batal' : 'tamat';
  return { awan: frasa.length > 0 ? { frasa, larangan: [] } : null, siap: frasa.length, jumlah: senarai.length, henti };
}
