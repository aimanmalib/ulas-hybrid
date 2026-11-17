// P5h: ringkasan ringan laman utama (src/kelas/infoContoh.ts). Bilangan murid dan id kelas dari fail contoh sebenar; rakaman dikesan ikut
// id kelas; fail rakaman tanpa draf atau kelas lain = tiada rakaman. Pengesahan penuh rakaman kekal dalam cariRakaman (tests/rakaman.test.tsx).
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { infoContoh } from '../src/kelas/infoContoh';

const baca = (f: string) => JSON.parse(readFileSync(f, 'utf8')) as { kelas: { id: string } | string; murid?: unknown[] };

describe('infoContoh (laman utama)', () => {
  it('bilangan murid dan id kelas setiap fail contoh = isi fail', async () => {
    for (const f of readdirSync('data/contoh').filter((n) => n.endsWith('.json'))) {
      const isi = baca(`data/contoh/${f}`) as { kelas: { id: string }; murid: unknown[] };
      const i = await infoContoh(f.replace(/\.json$/, ''));
      expect(i).toMatchObject({ kelasId: isi.kelas.id, bilangan: isi.murid.length });
    }
  });

  it('rakaman = ada fail rakaman dengan id kelas yang sama dan sekurang-kurangnya satu draf', async () => {
    const contoh = { '/x/k.json': async () => ({ sintetik: true, kelas: { id: 'k1' }, murid: [{}, {}] }) };
    const sah = { '/r/a.json': async () => ({ kelas: 'k1', nano: { draf: [{ teks: 'x' }] } }) };
    expect((await infoContoh('k', contoh, sah)).rakaman).toBe(true);
    expect((await infoContoh('k', contoh, { '/r/a.json': async () => ({ kelas: 'k2', nano: { draf: [{}] } }) })).rakaman).toBe(false);
    expect((await infoContoh('k', contoh, { '/r/a.json': async () => ({ kelas: 'k1', nano: { draf: [] } }) })).rakaman).toBe(false);
    expect((await infoContoh('k', contoh, { '/r/a.json': async () => 'rosak' })).rakaman).toBe(false);
    expect((await infoContoh('k', contoh, {})).bilangan).toBe(2);
  });

  it('kelas contoh tiada = ralat (Laman memapar ralat muat, bukan nombor palsu)', async () => {
    await expect(infoContoh('tiada', {}, {})).rejects.toThrow();
  });
});
