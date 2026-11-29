// R63 (juri J63): on the recorded-run screens the recorded panel is ONE summary line (heading + kit/draft dates + "nothing generated
// just now") and the "Run live instead" button; the full explanation (screen intro, recorded-run note, older-prompt note, template-band
// note) stays in the page inside a closed <details>, EN and BM. Layout above the fold at 1440x900 = e2e/rakaman.spec.ts (R63).
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fixture from './fixtures/rakaman-3-murid.json';
import en from '../src/i18n/en.json';
import ms from '../src/i18n/ms.json';
import { PembekalI18n } from '../src/i18n';
import { db } from '../src/kelas/db';
import type { Kelas, Murid } from '../src/kelas/skema';
import { mainRakaman } from '../src/rakaman/main';
import { PanelRakaman } from '../src/rakaman/PanelRakaman';
import { SkemaRakaman } from '../src/rakaman/skema';

const kelas: Kelas = {
  id: 'kelas-rakaman-ujian', nama: '3 Ujian', subjek: 'English', tahap: 'Year 3', penggal: 'Term 2', topik: 'Stories', nada: 'mesra',
  bahasa: 'both', panjang: 'pendek', kitId: null, dicipta: 1, dikemaskini: 1,
  komponen: [
    { kod: 'READ', nama: 'Reading', min: 0, maks: 100 },
    { kod: 'WRITE', nama: 'Writing', min: 0, maks: 100 },
  ],
};
const murid: Murid[] = [
  { id: 'kr-m1', kelasId: kelas.id, nama: 'Aisyah binti Rahman', markah: { READ: 82, WRITE: 74 }, kehadiran: { peratus: 96 }, nota: '' },
  { id: 'kr-m2', kelasId: kelas.id, nama: 'Tan Wei Ming', markah: { READ: 64, WRITE: 55 }, kehadiran: { peratus: 88 }, nota: '' },
  { id: 'kr-m3', kelasId: kelas.id, nama: 'Kavitha a/p Raju', markah: { READ: 45, WRITE: 52 }, kehadiran: null, nota: '' },
];
const rakaman = SkemaRakaman.parse(fixture);

beforeEach(async () => {
  localStorage.clear();
  await Promise.all(db.tables.map((t) => t.clear()));
  await db.kelas.put(kelas);
  await db.murid.bulkPut(murid);
});
afterEach(cleanup);

describe('R63: recorded panel = one line + <details>', () => {
  for (const [bahasa, t] of [['en', en], ['ms', ms]] as const) {
    it(`${bahasa}: summary line and button visible; full explanation inside a closed <details>`, async () => {
      localStorage.setItem('ulas.bahasa', bahasa);
      const h = await mainRakaman(kelas.id, rakaman);
      if (h.status !== 'siap') throw new Error(h.status);
      expect(h.kit.rakaman?.prompt_sama).toBe(false);
      expect(h.kit.rakaman?.templat_band?.length).toBeGreaterThan(0);
      const { container } = render(
        <PembekalI18n>
          <PanelRakaman kelasId={kelas.id} kit={h.kit} tawar tempat="ulasan" pengantar={t['ulasan.ringkasan']} cari={async () => rakaman} />
        </PembekalI18n>,
      );
      await screen.findByText(t['rakaman.aktif'].slice(0, 20), { exact: false });
      const butiran = container.querySelectorAll('details[data-rakaman-butiran]');
      expect(butiran).toHaveLength(1);
      const d = butiran[0] as HTMLDetailsElement;
      expect(d.open).toBe(false);
      const ringkas = d.querySelector('summary')!.textContent!;
      expect(ringkas).toContain(t['rakaman.tajuk']);
      expect(ringkas).toContain(t['rakaman.baris'].split('{tarikh}')[1]!.trim());
      expect(ringkas).toContain(t['rakaman.butiran']);
      // One line: none of the long explanations are in the summary.
      for (const k of ['rakaman.prompt_lama', 'rakaman.templat_band', 'ulasan.ringkasan'] as const) expect(ringkas).not.toContain(t[k].slice(0, 30));
      const isi = d.textContent!;
      expect(isi).toContain(t['ulasan.ringkasan']);
      expect(isi).toContain(t['rakaman.prompt_lama']);
      expect(isi).toContain(t['rakaman.templat_band'].split('{band}')[0]!);
      expect(d.querySelector('[data-rakaman-templat-band]')).not.toBeNull();
      // The button is outside the <details>, so it is visible while the details are closed.
      const butang = screen.getByRole('button', { name: t['rakaman.langsung'] });
      expect(d.contains(butang)).toBe(false);
      expect(screen.getByRole('region', { name: t['rakaman.tajuk'] })).toBeTruthy();
    });
  }
});
