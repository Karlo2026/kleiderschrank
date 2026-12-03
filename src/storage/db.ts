// Die Datenbank: einzige Stelle, die Dexie und IndexedDB anfasst.
// Schemaänderungen kommen als neue `db.version(n)`-Blöcke mit `upgrade`, nie durch Ändern einer
// veröffentlichten Version.
import Dexie, { type EntityTable } from 'dexie';
import { DB_NAME, DEFAULT_OCCASIONS } from '../domain/config.ts';
import type { Garment, GarmentImage, Occasion, WearEntry } from '../domain/model.ts';
import { newId } from './stamps.ts';

/** Ein einzelner Wert, den die App sich merkt (z. B. der zuletzt gewählte Anlass). */
export interface Setting {
  key: string;
  value: string;
}

type Database = Dexie & {
  garments: EntityTable<Garment, 'id'>;
  images: EntityTable<GarmentImage, 'garmentId'>;
  wearEntries: EntityTable<WearEntry, 'id'>;
  occasions: EntityTable<Occasion, 'id'>;
  settings: EntityTable<Setting, 'key'>;
};

export const db = new Dexie(DB_NAME) as Database;

db.version(1).stores({
  garments: 'id',
  images: 'garmentId',
  wearEntries: 'id',
});

/** Version 2: Anlässe und gemerkte Einstellungen. Vorhandene Daten bleiben unberührt. */
db.version(2)
  .stores({ occasions: 'id', settings: 'key' })
  .upgrade((transaction) =>
    transaction.table<Occasion, string>('occasions').bulkAdd(defaultOccasions()),
  );

// Eine ganz neue Datenbank durchläuft keine Migration, bekommt die Anlässe aber hier.
db.on('populate', (transaction) => {
  void transaction.table<Occasion, string>('occasions').bulkAdd(defaultOccasions());
});

function defaultOccasions(): Occasion[] {
  return DEFAULT_OCCASIONS.map((occasion) => ({ ...occasion, id: newId() }));
}
