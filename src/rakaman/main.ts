import { db } from '../kelas/db';
import { ikutNama } from '../kelas/guna';
import type { Kit, Ulasan } from '../kelas/skema';
import { huraiKit } from '../kit/skema';
import { kitConfig } from '../kit/config';
import { binaKit } from '../kit/templat';
import { simpanKit } from '../kit/tulisKit';
import { kiraPilihan } from '../templat/pilihan';
import { penjejakPembuka } from '../ulasan/baris';
import { binaUlasan } from '../ulasan/jana';
import { huraiPemerhatian, tapisBukti } from '../ulasan/pemerhatian';
import { huraiJawapan } from '../ulasan/skema';
import { SkemaRakaman, type Rakaman } from './skema';
import { versiPrompt } from './versi';

const failRakaman = import.meta.glob<unknown>('../../data/rakaman/*.json', { import: 'default' });

/** Rakaman untuk kelas ini (`kelas` dalam fail = id kelas contoh), atau null. Fail rosak = null + ralat konsol, bukan skrin rosak. */
export async function cariRakaman(kelasId: string, fail: Record<string, () => Promise<unknown>> = failRakaman): Promise<Rakaman | null> {
  for (const muat of Object.values(fail)) {
    const r = SkemaRakaman.safeParse(await muat());
    if (!r.success) console.error('rakaman tidak sah', r.error.issues[0]);
    else if (r.data.kelas === kelasId) return r.data;
  }
  return null;
}

/**
 * R62 (juri J62): pembuka, kekuatan dan langkah band `templat_band` diambil dari kit terbina; kehadiran kekal dari kit rakaman (corak J40,
 * hanya laluan main semula). Rakaman itu sendiri tidak disunting.
 */
function gantiBandTemplat(asas: Kit, terbina: Kit, templat_band: string[]): Kit['frasa'] {
  const frasa = { ...asas.frasa };
  for (const b of templat_band) {
    const t = terbina.frasa[b];
    if (t) frasa[b] = { ...t, kehadiran: asas.frasa[b]!.kehadiran };
  }
  return frasa;
}

export type HasilMain =
  | { status: 'siap'; kit: Kit; ulasan: Ulasan[]; prompt_sama: boolean }
  | { status: 'tiada_kelas' | 'kelas_lain' | 'kit_tidak_sah' };

/**
 * Main semula rakaman (J3): kit awan yang dirakam dihurai `huraiKit` dan dibina `binaKit` SEMASA (lencana "Cloud · recorded"), kemudian
 * setiap draf Nano yang dirakam dihurai dan melalui `binaUlasan`, iaitu pengesah SEMASA atas markah murid SEMASA. Draf yang ditolak
 * menjadi teks kit dengan bendera, sama seperti larian langsung. Jawapan pengelas nota yang dirakam (J11) memasang pemerhatian yang sama. Ulasan lama kelas ini diganti (suntingan guru juga: ini main semula sedar).
 */
export async function mainRakaman(kelasId: string, r: Rakaman): Promise<HasilMain> {
  const kelas = await db.kelas.get(kelasId);
  if (!kelas) return { status: 'tiada_kelas' };
  if (r.kelas !== kelasId) return { status: 'kelas_lain' };
  const awan = huraiKit(r.kit.teks);
  if (!awan) return { status: 'kit_tidak_sah' };
  const asas = binaKit(kelas, { sumber: 'IN_CLOUD', model: r.kit.model }, awan);
  const v = versiPrompt(kelas, asas);
  const prompt_sama = v.kit === r.versi_prompt.kit && v.ulasan === r.versi_prompt.ulasan;
  // D68: kit yang dirakam sebelum J11 tiada ayat pemerhatian; `binaKit` memakai ayat templat dan panel mesti menyebutnya.
  const pemerhatian_templat = !awan.pemerhatian?.length;
  const templat_band = prompt_sama ? [] : asas.band.map((b) => b.kod).filter((b) => kitConfig.templat_band_rakaman.includes(b));
  const kit: Kit = {
    ...asas,
    frasa: gantiBandTemplat(asas, binaKit(kelas, { sumber: 'TEMPLAT', model: '' }, undefined, asas.id), templat_band),
    rakaman: {
      tarikh: r.kit.tarikh,
      prompt_sama,
      ...(pemerhatian_templat ? { pemerhatian_templat } : {}),
      ...(templat_band.length ? { templat_band } : {}),
    },
  };

  const tertib = (await db.murid.where('kelasId').equals(kelasId).toArray()).sort(ikutNama);
  const draf = new Map(r.nano.draf.map((d) => [d.muridId, d]));
  const nota = new Map((r.pemerhatian?.hasil ?? []).map((h) => [h.muridId, huraiPemerhatian(h.teks)]));
  const pembuka = penjejakPembuka(tertib, kit, []);
  const ulasan: Ulasan[] = [];
  for (const murid of tertib) {
    const dikira = kiraPilihan(murid, kelas, kit.band);
    if (!dikira) continue;
    // J11: kod pemerhatian dari jawapan mentah pengelas yang dirakam, dihurai dengan kod SEMASA (kod yang dibuang dari config = null).
    // J19: kod yang perkataan nota tidak sokong dibuang, sama seperti larian langsung.
    const kod = nota.get(murid.id);
    const bukti = kod ? tapisBukti(murid.nota, kod) : null;
    const pilihan = bukti?.diterima.length ? { ...dikira, pemerhatian: bukti.diterima } : dikira;
    const d = draf.get(murid.id);
    const jawapan = d ? huraiJawapan(d.teks, kelas, kit.band) : null;
    const namaLain = tertib.filter((m) => m.id !== murid.id).map((m) => m.nama);
    const u = binaUlasan({ kelas, kit, murid, namaLain, pilihan, jawapan, perantiGagal: !!d && !jawapan, pemerhatianGagal: nota.has(murid.id) && kod === null, notaTidakDipakai: !!bukti?.ditolak.length, masa_ms: d?.masa_ms ?? 0, pembukaSebelum: pembuka.sebelum(murid) });
    pembuka.catat(murid.id, u.teks.en);
    ulasan.push(u.sumber === 'ON_DEVICE' ? { ...u, rakaman: { tarikh: r.nano.tarikh, versi_chrome: r.nano.versi_chrome, model: r.nano.model } } : u);
  }
  await simpanKit(kit);
  await db.transaction('rw', db.ulasan, async () => {
    await db.ulasan.where('kelasId').equals(kelasId).delete();
    await db.ulasan.bulkPut(ulasan);
  });
  return { status: 'siap', kit, ulasan, prompt_sama };
}
