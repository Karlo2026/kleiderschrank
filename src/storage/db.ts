// Die Datenbank: einzige Stelle, die Dexie und IndexedDB anfasst.
// Schemaänderungen kommen als neue `db.version(n)`-Blöcke mit `upgrade`, nie durch Ändern von Version 1.
import Dexie, { type EntityTable } from 'dexie';
import { DB_NAME } from '../domain/config.ts';
import type { Garment, GarmentImage, WearEntry } from '../domain/model.ts';

type Database = Dexie & {
  garments: EntityTable<Garment, 'id'>;
  images: EntityTable<GarmentImage, 'garmentId'>;
  wearEntries: EntityTable<WearEntry, 'id'>;
};

export const db = new Dexie(DB_NAME) as Database;

db.version(1).stores({
  garments: 'id',
  images: 'garmentId',
  wearEntries: 'id',
});
