import { Dexie, type EntityTable } from 'dexie';
import type { Kelas, Kit, LogKeluar, Murid, Ulasan } from './skema';

/** Satu pangkalan `ulas`, lima jadual (PRD §4.2). Semuanya kekal dalam pelayar ini. */
export class PangkalanUlas extends Dexie {
  kelas!: EntityTable<Kelas, 'id'>;
  murid!: EntityTable<Murid, 'id'>;
  kit!: EntityTable<Kit, 'id'>;
  ulasan!: EntityTable<Ulasan, 'id'>;
  log_keluar!: EntityTable<LogKeluar, 'id'>;

  constructor(nama = 'ulas') {
    super(nama);
    this.version(1).stores({
      kelas: 'id, dikemaskini',
      murid: 'id, kelasId',
      kit: 'id, kelasId',
      ulasan: 'id, kelasId, muridId',
      log_keluar: 'id, masa',
    });
  }
}

export const db = new PangkalanUlas();
