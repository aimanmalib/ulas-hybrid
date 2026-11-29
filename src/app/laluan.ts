/** Jadual laluan 8 skrin PRD §4.1. Corak `:nama` = parameter satu segmen. */
export const JADUAL_LALUAN = [
  { nama: 'laman', corak: '/' },
  { nama: 'murid', corak: '/kelas/:id/murid' },
  { nama: 'konteks', corak: '/kelas/:id/konteks' },
  { nama: 'kit', corak: '/kelas/:id/kit' },
  { nama: 'ulasan', corak: '/kelas/:id/ulasan' },
  { nama: 'eksport', corak: '/kelas/:id/eksport' },
  { nama: 'keluar', corak: '/keluar' },
  { nama: 'had', corak: '/had' },
  /** J57: one link for judges; plays the recorded run of the sample class, then opens the Comments screen. */
  { nama: 'juri', corak: '/judge' },
] as const;

export type NamaLaluan = (typeof JADUAL_LALUAN)[number]['nama'] | 'tidak_jumpa';

export interface Padanan {
  nama: NamaLaluan;
  param: Record<string, string>;
  laluan: string;
}

function pecah(laluan: string): string[] {
  return laluan.split('/').filter(Boolean);
}

export function padankan(laluanMentah: string): Padanan {
  const laluan = '/' + pecah(laluanMentah.split(/[?#]/)[0] ?? '').join('/');
  const bahagian = pecah(laluan);
  for (const l of JADUAL_LALUAN) {
    const corak = pecah(l.corak);
    if (corak.length !== bahagian.length) continue;
    const param: Record<string, string> = {};
    const sepadan = corak.every((c, i) => {
      const b = bahagian[i] as string;
      if (c.startsWith(':')) {
        param[c.slice(1)] = decodeURIComponent(b);
        return true;
      }
      return c === b;
    });
    if (sepadan) return { nama: l.nama, param, laluan };
  }
  return { nama: 'tidak_jumpa', param: {}, laluan };
}

/** Bina alamat dari corak + parameter (nilai dikod). */
export function binaLaluan(nama: (typeof JADUAL_LALUAN)[number]['nama'], param: Record<string, string> = {}): string {
  const l = JADUAL_LALUAN.find((x) => x.nama === nama);
  if (!l) throw new Error(`laluan tiada: ${nama}`);
  return l.corak.replace(/:(\w+)/g, (_, k: string) => {
    const v = param[k];
    if (v === undefined) throw new Error(`parameter tiada: ${k}`);
    return encodeURIComponent(v);
  });
}
