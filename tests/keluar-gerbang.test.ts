import { beforeEach, describe, expect, it, vi } from 'vitest';
import contoh from '../config/contoh.json';
import { keluarConfig } from '../src/config';
import { db } from '../src/kelas/db';
import { muatContoh, namaContoh } from '../src/kelas/repo';
import { hantarAwan, pratonton, type JawapanAwan, type PenghantarAwan } from '../src/keluar/hantarAwan';
import { senaraiLog } from '../src/keluar/log';
import { MEDAN_DIBENARKAN, SkemaKitRequest, binaKitRequest, histogram, kiraMedanMurid } from '../src/keluar/permintaan';
import { namaDisekat, semakTeks } from '../src/keluar/semak';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

const jenis = (teks: string, nama: string[] = []) => semakTeks(teks, namaDisekat(nama), 'topik').map((p) => p.jenis);

describe('regex MyPII (config/corak.json)', () => {
  it.each([
    ['No. KP 991332-98-7601.', 'mykad'],
    ['IC 770299012345', 'mykad'],
    ['Telefon 011-0000 0013', 'telefon'],
    ['+6017-000 0007 penjaga', 'telefon'],
    ['hubungi 0123456789', 'telefon'],
    ['e-mel ibu.bapa+x@contoh.edu.my', 'emel'],
  ])('%s → %s', (teks, j) => {
    expect(jenis(teks)).toContain(j);
  });

  it.each(['Pecahan dan perpuluhan', 'Unit 3: 25 halaman', 'Tahun 2026, penggal 1-3', 'markah 0-100'])('tiada padanan: %s', (teks) => {
    expect(jenis(teks)).toEqual([]);
  });
});

describe('padanan nama kelas', () => {
  const kelas = ['Adam bin Rahman', 'Nur Alya binti Ismail', 'Arjun a/l Ganesan', 'Kavya a/p Velu', 'Lim Mei', 'Tan Wei Jia'];

  it.each([
    ['Puisi untuk Adam', 'Adam'],
    ['ADAM BIN RAHMAN', 'Adam bin Rahman'],
    ['bantu nur alya', 'Nur Alya'],
    ['Arjun a/l Ganesan', 'Arjun a/l Ganesan'],
    ['Kavya suka sajak', 'Kavya'],
    ['Lim Mei menulis', 'Lim Mei'],
    ['projek (Tan Wei Jia)', 'Tan Wei Jia'],
  ])('%s → %s', (teks, nama) => {
    expect(semakTeks(teks, namaDisekat(kelas), 'topik').map((p) => p.nilai)).toContain(nama);
  });

  it('perkataan utuh sahaja: "Adamson", "Limau", "Mei 2026" tidak sepadan', () => {
    expect(jenis('Adamson dan pokok limau', kelas)).toEqual([]);
    expect(jenis('Peperiksaan Mei', kelas)).toEqual([]);
  });

  it('nama penuh yang disebut = satu padanan, bukan juga nama dirinya', () => {
    expect(semakTeks('Projek Adam bin Rahman', namaDisekat(kelas), 'topik').map((p) => p.nilai)).toEqual(['Adam bin Rahman']);
    expect(semakTeks('Adam dan Adam bin Rahman', namaDisekat(kelas), 'topik').map((p) => p.nilai)).toEqual(['Adam bin Rahman']);
  });

  it('bentuk lebih pendek daripada nama_min_aksara diabaikan', () => {
    expect(namaDisekat(['Ng', 'Lee Jun'])).toEqual(['Lee Jun']);
  });
});

describe('KitRequest .strict()', () => {
  const sah = binaKitRequest(
    { subjek: 'Sains', tahap: 'Tahun 5', penggal: 'Penggal 1', topik: 'Haiwan', nada: 'mesra', bahasa: 'both', panjang: 'sederhana', komponen: [{ kod: 'uji', nama: 'Ujian', min: 0, maks: 100 }] },
    [{ markah: { uji: 0 } }, { markah: { uji: 100 } }, { markah: { uji: null } }, { markah: { uji: 49.9 } }],
  );

  it('payload sah lulus; senarai benar = kunci skema', () => {
    expect(SkemaKitRequest.safeParse(sah).success).toBe(true);
    expect(MEDAN_DIBENARKAN).toEqual(Object.keys(sah));
    expect(kiraMedanMurid(sah)).toBe(0);
  });

  it.each(['nama', 'murid', 'nota', 'markah', 'kehadiran'])('medan tambahan "%s" ditolak', (k) => {
    expect(SkemaKitRequest.safeParse({ ...sah, [k]: 'x' }).success).toBe(false);
  });

  it('medan tambahan dalam komponen dan taburan ditolak; taburan mesti tepat bilangan band', () => {
    expect(SkemaKitRequest.safeParse({ ...sah, komponen: [{ ...sah.komponen[0], murid: ['Adam'] }] }).success).toBe(false);
    expect(SkemaKitRequest.safeParse({ ...sah, taburan: [{ ...sah.taburan[0], nama: 'Adam' }] }).success).toBe(false);
    expect(SkemaKitRequest.safeParse({ ...sah, taburan: [{ kod: 'uji', kiraan: [1, 2] }] }).success).toBe(false);
  });

  it('histogram: band sama lebar, maks dalam band terakhir, kosong dan luar julat tidak dikira', () => {
    expect(sah.taburan[0]!.kiraan).toHaveLength(keluarConfig.bilangan_band_histogram);
    expect(sah.taburan[0]!.kiraan.reduce((a, b) => a + b, 0)).toBe(3);
    expect(histogram([1, 6, 3, 9, null], 1, 6, 6)).toEqual([1, 0, 1, 0, 0, 1]);
    expect(sah.bilangan_murid).toBe(4);
  });
});

function penghantarPalsu(jawapan: JawapanAwan = { teks: '{"ok":true}', sumber: 'IN_CLOUD' }) {
  const hantar = vi.fn<(json: string) => Promise<JawapanAwan>>(async () => jawapan);
  return { model: 'model-ujian', hantar } satisfies PenghantarAwan;
}

describe('hantarAwan', () => {
  const konteks = { subjek: 'BM', tahap: 'Tahun 5', penggal: 'Penggal 1', topik: 'Puisi', nada: 'mesra', bahasa: 'ms' as const, panjang: 'pendek' as const, komponen: [] };

  it('lulus: penghantar dipanggil SEKALI dengan JSON tepat; log ditulis sebelum (menghantar) dan selepas (berjaya)', async () => {
    const p = penghantarPalsu();
    let statusSemasa: string | undefined;
    p.hantar.mockImplementation(async () => {
      statusSemasa = (await senaraiLog())[0]?.status;
      return { teks: 'jawapan', sumber: 'IN_CLOUD' };
    });
    const hasil = await hantarAwan(binaKitRequest(konteks, []), ['Adam bin Rahman'], p);
    expect(hasil.status).toBe('berjaya');
    expect(p.hantar).toHaveBeenCalledTimes(1);
    expect(statusSemasa).toBe('menghantar');
    const [log] = await senaraiLog();
    expect(log).toMatchObject({ status: 'berjaya', model: 'model-ujian', medan_murid: 0, payload: p.hantar.mock.calls[0]![0] });
    expect(log!.saiz).toBe(new TextEncoder().encode(log!.payload).length);
  });

  it('nama murid dalam topik: DISEKAT, tiada permintaan, log disekat tanpa payload', async () => {
    const p = penghantarPalsu();
    const hasil = await hantarAwan(binaKitRequest({ ...konteks, topik: 'Puisi Adam' }, []), ['Adam bin Rahman'], p);
    expect(hasil).toMatchObject({ status: 'disekat', padanan: [{ jenis: 'nama', medan: 'topik', nilai: 'Adam' }] });
    expect(p.hantar).not.toHaveBeenCalled();
    expect(await senaraiLog()).toMatchObject([{ status: 'disekat', payload: '' }]);
  });

  it('MyKad dalam nama komponen: disekat dengan lokasi komponen[0].nama', async () => {
    const p = penghantarPalsu();
    const hasil = await hantarAwan(binaKitRequest({ ...konteks, komponen: [{ kod: 'a', nama: 'IC 770299-01-2345', min: 0, maks: 10 }] }, []), [], p);
    expect(hasil).toMatchObject({ status: 'disekat', padanan: [{ jenis: 'mykad', medan: 'komponen[0].nama' }] });
    expect(p.hantar).not.toHaveBeenCalled();
  });

  it('skema gagal (medan murid ditambah): tidak_sah, tiada permintaan', async () => {
    const p = penghantarPalsu();
    const hasil = await hantarAwan({ ...binaKitRequest(konteks, []), murid: [{ nama: 'Adam' }] }, [], p);
    expect(hasil.status).toBe('tidak_sah');
    expect(p.hantar).not.toHaveBeenCalled();
    expect(await senaraiLog()).toMatchObject([{ status: 'tidak_sah', payload: '' }]);
  });

  it('melebihi had bait: tiada permintaan', async () => {
    const p = penghantarPalsu();
    const komponen = Array.from({ length: 20 }, (_, i) => ({ kod: `k${i}`, nama: 'x'.repeat(400), min: 0, maks: 10 }));
    const hasil = await hantarAwan(binaKitRequest({ ...konteks, komponen }, []), [], p);
    expect(hasil.status).toBe('terlalu_besar');
    expect(p.hantar).not.toHaveBeenCalled();
  });

  it('sandaran peranti SDK: log ditanda peranti, sumber diteruskan', async () => {
    const p = penghantarPalsu({ teks: '{}', sumber: 'ON_DEVICE' });
    const hasil = await hantarAwan(binaKitRequest(konteks, []), [], p);
    expect(hasil).toMatchObject({ status: 'berjaya', jawapan: { sumber: 'ON_DEVICE' } });
    expect((await senaraiLog())[0]?.status).toBe('peranti');
  });

  it('penghantar gagal: log dikemas kini ke gagal', async () => {
    const p = penghantarPalsu();
    p.hantar.mockRejectedValue(new Error('kuota'));
    expect(await hantarAwan(binaKitRequest(konteks, []), [], p)).toEqual({ status: 'gagal', ralat: 'kuota' });
    expect(await senaraiLog()).toMatchObject([{ status: 'gagal' }]);
  });
});

describe('kanari kelas contoh (config/contoh.json)', () => {
  it('payload setiap kelas contoh: sedia, dan tiada nama murid atau nilai kanari dalam JSON', async () => {
    for (const nama of namaContoh()) {
      const kelas = await muatContoh(nama);
      const murid = await db.murid.where('kelasId').equals(kelas.id).toArray();
      const p = pratonton(binaKitRequest(kelas, murid), murid.map((m) => m.nama));
      expect(p.status).toBe('sedia');
      if (p.status === 'tidak_sah') continue;
      for (const m of murid) expect(p.json.toLowerCase()).not.toContain(m.nama.toLowerCase());
      for (const k of contoh.kanari) expect(p.json).not.toContain(k.nilai);
    }
  });

  it('setiap kanari nama yang ditulis dalam topik disekat; kanari MyKad/telefon juga', async () => {
    let namaDiuji = 0;
    for (const nama of namaContoh()) {
      const kelas = await muatContoh(nama);
      const murid = await db.murid.where('kelasId').equals(kelas.id).toArray();
      const senarai = murid.map((m) => m.nama);
      for (const k of contoh.kanari.filter((x) => senarai.includes(x.nilai))) {
        expect(pratonton(binaKitRequest({ ...kelas, topik: `Projek ${k.nilai}` }, murid), senarai).status).toBe('disekat');
        namaDiuji += 1;
      }
      for (const k of contoh.kanari.filter((x) => x.medan !== 'nama')) {
        expect(pratonton(binaKitRequest({ ...kelas, topik: k.nilai }, murid), senarai).status).toBe('disekat');
      }
    }
    expect(namaDiuji).toBe(contoh.kanari.filter((k) => k.medan === 'nama').length);
  });
});
