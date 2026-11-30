import { z } from 'zod';
import mentahAi from '../../config/ai.json';
import mentahFirebase from '../../config/firebase.web.json';
import mentahKit from '../../config/kit.json';
import mentahLalai from '../../config/kit-lalai.json';

const Teks = z.string().min(1);
const Dwi = <T extends z.ZodType>(s: T) => z.object({ ms: s, en: s }).strict();
const DwiSenarai = Dwi(z.array(Teks).min(1));

/**
 * Model awan dan had kit (PRD §4.4, D7): model ditukar di sini, bukan dalam kod. J2: `model_awan` = senarai ikut keutamaan; setiap model
 * dicuba `1 + cuba_semula` kali dengan undur eksponen + jitter, hanya pada kod HTTP `http_cuba_semula`, ralat rangkaian atau tamat masa.
 */
export const SkemaAiConfig = z
  .object({
    model_awan: z.array(Teks).min(1).refine((m) => new Set(m).size === m.length, 'model_awan berulang'),
    cuba_semula: z.number().int().min(0).max(5),
    had_masa_s: z.number().positive(),
    /**
     * J31 (D86): janji tunggu awan kepada guru, dalam saat. `(1 + cuba_semula) × model_awan × had_masa_s` mesti tidak melepasinya
     * (ujian `kit-cuba-semula`); mengubah cuba semula, had masa atau model tanpa mengubah janji ini = ujian merah.
     */
    bajet_tunggu_awan_maks_s: z.number().positive(),
    undur: z
      .object({ asas_ms: z.number().int().min(0), maks_ms: z.number().int().min(0), jitter: z.number().min(0).max(1) })
      .strict()
      .refine((u) => u.asas_ms <= u.maks_ms, 'undur.asas_ms mesti <= undur.maks_ms'),
    http_cuba_semula: z.array(z.number().int().min(400).max(599)),
    /** J31: kod HTTP yang skrin kit baca sebagai "tahap percuma Gemini sibuk" semasa mencuba semula (subset `http_cuba_semula`). */
    http_sibuk: z.array(z.number().int().min(400).max(599)),
    /** J31: kod HTTP yang bermaksud App Check menolak; HANYA kod ini (atau mesej tanpa kod HTTP) memberi mesej App Check. */
    http_app_check: z.array(z.number().int().min(400).max(499)),
    /** J31: kod HTTP yang bermaksud kuota (mesej `kit.sebab.kuota`); kod lain bukan App Check = awan gagal. */
    http_kuota: z.array(z.number().int().min(400).max(599)),
    /**
     * J32: substrings of the error body (case-insensitive) that mean the model's DAILY free quota is spent (with an `http_kuota` code).
     * Such a model is not retried; the next model in `model_awan` is tried at once.
     */
    corak_kuota_harian: z.array(Teks),
    /** Subrentetan mesej ralat `fetch` (tanpa kod HTTP) yang bermaksud rangkaian gagal; dipadan tanpa kira huruf besar. */
    corak_ralat_rangkaian: z.array(Teks),
    suhu: z.number().min(0).max(2),
    bahasa_peranti: z.array(z.enum(['en', 'ja', 'es', 'de', 'fr'])).min(1),
    /**
     * J7 (D56): bahasa OUTPUT sebenar kit awan (BM + EN). Diisytihar kepada sandaran peranti SDK `PREFER_IN_CLOUD`: Nano tiada BM, jadi
     * semakan ketersediaan SDK sendiri menolak sandaran peranti untuk kit penuh dwibahasa (U7: > 300 s tanpa kemajuan).
     */
    bahasa_kit: z.array(Teks).min(1),
    variasi: z
      .object({ min: z.number().int().positive(), maks: z.number().int().positive() })
      .strict()
      .refine((v) => v.min <= v.maks, 'variasi.min mesti <= variasi.maks'),
    teks_maks_aksara: z.number().int().positive(),
    larangan_maks: z.number().int().positive(),
    /** J7 (D56): kit padat EN di peranti bila awan gagal. Satu peringkat setiap band dalam kelas; `had_masa_s` = had SEMUA peringkat. */
    sandaran_peranti: z
      .object({ model: Teks, had_masa_s: z.number().positive(), variasi: z.number().int().positive() })
      .strict(),
    /**
     * D137: Firebase Remote Config for the class kit (`src/kit/remoteConfig.ts`), fetched only when the teacher presses "Write kit".
     * `parameter` = Remote Config parameter names (model list; add-only extra `frasa_dilarang`). A model name must match `corak_model`;
     * phrases are trimmed, lower-cased, de-duplicated and capped. Disabled, invalid, offline or slower than `had_masa_ms` = the values in
     * this file. `selang_minimum_ms` = Remote Config `minimumFetchIntervalMillis` (a fetch inside it reuses the cached template).
     */
    remote_config: z
      .object({
        aktif: z.boolean(),
        had_masa_ms: z.number().int().positive().max(10_000),
        selang_minimum_ms: z.number().int().min(0),
        parameter: z
          .object({ model_awan: z.string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,255}$/), frasa_dilarang: z.string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,255}$/) })
          .strict()
          .refine((p) => p.model_awan !== p.frasa_dilarang, 'parameter sama'),
        corak_model: Teks.refine((s) => {
          try {
            new RegExp(s);
            return s.startsWith('^') && s.endsWith('$');
          } catch {
            return false;
          }
        }, 'corak_model mesti regex berlabuh ^...$'),
        model_maks: z.number().int().positive(),
        frasa_maks: z.number().int().min(0),
        frasa_min_aksara: z.number().int().positive(),
        frasa_maks_aksara: z.number().int().positive(),
      })
      .strict()
      .refine((r) => r.frasa_min_aksara <= r.frasa_maks_aksara, 'frasa_min_aksara mesti <= frasa_maks_aksara'),
    /**
     * J10 (D63): "tulis semula frasa ini" pada bank frasa kit, `PREFER_ON_DEVICE`. `gaya` = kunci (butang, urutan dikekalkan) → arahan
     * EN dalam prompt; label butang = kunci i18n `kit.ubah_frasa.gaya.<kunci>`. Model awan = `model_awan` di atas.
     */
    ubah_frasa: z
      .object({
        gaya: z.record(z.string().regex(/^[a-z_]{1,20}$/), Teks).refine((g) => Object.keys(g).length > 0, 'ubah_frasa.gaya kosong'),
        model_peranti: Teks,
        cuba_semula: z.number().int().min(0).max(5),
        had_masa_s: z.number().positive(),
        suhu: z.number().min(0).max(2),
      })
      .strict(),
  })
  .strict()
  // D137: the built-in models must pass the same allowlist, and a Remote Config list may not stretch the J31 wait promise.
  .refine((a) => a.model_awan.every((m) => new RegExp(a.remote_config.corak_model).test(m)), 'model_awan tidak lulus remote_config.corak_model')
  .refine(
    (a) => (1 + a.cuba_semula) * a.remote_config.model_maks * a.had_masa_s <= a.bajet_tunggu_awan_maks_s,
    'remote_config.model_maks melepasi bajet_tunggu_awan_maks_s',
  );

/** Konfigurasi web Firebase = nilai awam (CLAUDE.md). Kosong = awan belum dipasang (P3b); kit jatuh ke templat. */
export const SkemaFirebaseWeb = z
  .object({
    apiKey: z.string(),
    authDomain: z.string(),
    projectId: z.string(),
    appId: z.string(),
    messagingSenderId: z.string(),
    app_check: z
      .object({ pembekal: z.enum(['recaptcha-enterprise', 'recaptcha-v3']), site_key: z.string(), wajib: z.boolean() })
      .strict(),
  })
  .strict();

const Band = z
  .object({ kod: Teks, label_ms: Teks, label_en: Teks, julat: z.tuple([z.number(), z.number()]) })
  .strict()
  .refine((b) => b.julat[0] <= b.julat[1], 'julat terbalik');

/** Band tahap penguasaan (sama dengan spike P1, D34): aplikasi memilih band, awan menulis frasa setiap band. */
export const SkemaKitConfig = z
  .object({
    band: z.array(Band).min(2),
    /**
     * J20: lower-case patterns a kit phrase may never contain (behaviour, habits, motor skills, events, school roles, peer comparison: things
     * a mark cannot show). Matched as substrings after lower-casing and collapsing spaces, so "native speaker" also catches "native speakers".
     */
    frasa_dilarang: z.array(Teks),
    /**
     * J40: bands whose next steps (`langkah`) always come from the built-in kit, whatever the cloud wrote. The cloud kept proposing
     * activities beyond a primary pupil for the top bands, and a pattern list never catches every new variant.
     */
    langkah_templat_band: z.array(Teks),
    /**
     * R62 (juri J62): bands whose opening, strength and next-step phrases come from the built-in kit when a RECORDED kit is replayed under a
     * different prompt (`rakaman.prompt_sama` false). The recorded kit predates the rule that levels 3 and 4 are middle levels and praises them
     * as excellent; the recording file stays unedited (it is evidence), so the replay path swaps these bands.
     */
    templat_band_rakaman: z.array(Teks),
    pemegang_nama: Teks,
    pemegang_komponen: Teks,
    /**
     * D148: component name in the language of a built-in phrase (keys = the class's component name in lower case). An English class
     * read "Writing ialah kekuatan yang menonjol" in its Malay comments, a Malay class "The work in Lisan…" in English. Names not listed
     * stay as the class wrote them.
     */
    nama_komponen: z
      .object({ _nota: z.string().optional(), ms: z.record(z.string(), Teks), en: z.record(z.string(), Teks) })
      .strict()
      .refine((n) => [...Object.keys(n.ms), ...Object.keys(n.en)].every((k) => k === k.trim().toLowerCase()), 'kunci nama_komponen mesti huruf kecil'),
    /** Subrentetan mesej ralat SDK yang menandakan sebab kegagalan awan (dipadan tanpa kira huruf besar; urutan = keutamaan). */
    corak_ralat_awan: z.object({ kuota: z.array(Teks).min(1), app_check: z.array(Teks).min(1) }).strict(),
  })
  .strict()
  .refine((k) => new Set(k.band.map((b) => b.kod)).size === k.band.length, 'kod band berulang')
  .refine((k) => k.langkah_templat_band.every((x) => k.band.some((b) => b.kod === x)), 'langkah_templat_band: band tiada')
  .refine((k) => k.templat_band_rakaman.every((x) => k.band.some((b) => b.kod === x)), 'templat_band_rakaman: band tiada');

const KunciKehadiran = z.object({ baik: Dwi(Teks), sederhana: Dwi(Teks), rendah: Dwi(Teks) }).strict();

/** Kit templat (PRD §4.4 sandaran terakhir): BM + EN, `{komponen}` diganti nama komponen kelas. */
export const SkemaKitLalai = z
  .object({
    pembuka: z.record(z.string(), DwiSenarai),
    kekuatan: z.object({ rendah: DwiSenarai, tinggi: DwiSenarai }).strict(),
    langkah: z.object({ rendah: DwiSenarai, tinggi: DwiSenarai }).strict(),
    kehadiran: KunciKehadiran,
    /** J11 (D64): satu ayat BM + EN setiap kod `config/pemerhatian.json` (`{nama}` = pemegang nama), dipakai bila kit awan tiada ayat itu. */
    pemerhatian: z.record(z.string(), Dwi(Teks)),
    band_rendah: z.array(Teks),
    larangan: z.array(Teks).min(1),
    gaya: z.object({ orang: z.literal('ketiga'), nama: z.enum(['pertama', 'penuh']) }).strict(),
  })
  .strict();

export const aiConfig = SkemaAiConfig.parse(mentahAi);
/** apiKey dan site key App Check tidak dikomit (D48, D49): binaan `production` menyuntiknya dari `state/` atau env (vite.config.ts). */
const kunciBinaan: string = import.meta.env.VITE_ULAS_FIREBASE_API_KEY ?? '';
const siteKeyBinaan: string = import.meta.env.VITE_ULAS_APPCHECK_SITE_KEY ?? '';
export const firebaseWeb = SkemaFirebaseWeb.parse({
  ...mentahFirebase,
  apiKey: mentahFirebase.apiKey || kunciBinaan,
  app_check: { ...mentahFirebase.app_check, site_key: mentahFirebase.app_check.site_key || siteKeyBinaan },
});
export const kitConfig = SkemaKitConfig.parse(mentahKit);
export const kitLalai = SkemaKitLalai.parse(mentahLalai);

const ratakan = (s: string) => s.toLocaleLowerCase().replace(/\s+/g, ' ');

/** J20: the first `frasa_dilarang` pattern found in `teks`, or null. */
export function padanDilarang(teks: string, senarai: readonly string[] = kitConfig.frasa_dilarang): string | null {
  const t = ratakan(teks);
  return senarai.find((p) => p.trim() && t.includes(ratakan(p.trim()))) ?? null;
}

export type FirebaseWeb = z.infer<typeof SkemaFirebaseWeb>;

/** Medan yang `getGenerativeModel` wajibkan (apiKey, projectId, appId), juga untuk `ONLY_ON_DEVICE` (D40). */
export function firebaseAsas(f: FirebaseWeb = firebaseWeb): boolean {
  return [f.apiKey, f.projectId, f.appId].every((v) => v.trim() !== '');
}

/** Awan dipasang bila medan wajib initializeApp ada; App Check wajib (D8) kecuali binaan ujian e2e. */
export function awanDipasang(f: FirebaseWeb = firebaseWeb): boolean {
  return firebaseAsas(f) && (!f.app_check.wajib || f.app_check.site_key.trim() !== '');
}
