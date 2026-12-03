import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db.ts';
import { getGarmentImages } from './images.ts';
import { createGarment, listGarments } from './garments.ts';
import { listOccasions } from './occasions.ts';
import { listWearEntries } from './wearEntries.ts';
import { images, resetDatabase, shirt } from './testData.ts';

beforeEach(resetDatabase);

describe('Datenbank', () => {
  it('heißt „kleiderschrank“ und hat Version 2 mit allen Tabellen', () => {
    expect(db.name).toBe('kleiderschrank');
    expect(db.verno).toBe(2);
    expect(db.tables.map((table) => table.name).sort()).toEqual([
      'garments',
      'images',
      'occasions',
      'settings',
      'wearEntries',
    ]);
  });

  it('legt in einer neuen Datenbank die drei Vorgabe-Anlässe an', async () => {
    const occasions = await listOccasions();
    expect(occasions.map(({ name, min, max }) => ({ name, min, max }))).toEqual([
      { name: 'Freizeit', min: 1, max: 3 },
      { name: 'Arbeit', min: 2, max: 4 },
      { name: 'Feiern', min: 3, max: 5 },
    ]);
  });

  it('behält Daten nach dem Neuöffnen', async () => {
    const garment = await createGarment(shirt, images());
    const occasions = await listOccasions();
    db.close();
    await db.open();
    expect(await listGarments()).toEqual([garment]);
    expect(await getGarmentImages(garment.id)).toBeDefined();
    expect(await listOccasions()).toEqual(occasions);
  });
});

describe('Migration von Version 1 auf 2', () => {
  async function createVersionOneDatabase() {
    await db.delete();
    const old = new Dexie('kleiderschrank');
    old.version(1).stores({ garments: 'id', images: 'garmentId', wearEntries: 'id' });
    const garment = {
      ...shirt,
      id: '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
      createdAt: '2026-11-01T12:00:00.000Z',
    };
    const entry = {
      id: '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
      date: '2026-11-02',
      garmentIds: [garment.id],
      source: 'manual',
      createdAt: '2026-11-02T08:00:00.000Z',
    };
    await old.table('garments').add(garment);
    await old.table('images').add({ garmentId: garment.id, ...images() });
    await old.table('wearEntries').add(entry);
    old.close();
    return { garment, entry };
  }

  it('erhält Teile, Bilder und Trage-Einträge und ergänzt die Anlässe', async () => {
    const { garment, entry } = await createVersionOneDatabase();
    await db.open();
    expect(db.verno).toBe(2);
    expect(await listGarments()).toEqual([garment]);
    expect((await getGarmentImages(garment.id))?.full.size).toBe(30);
    expect(await listWearEntries()).toEqual([entry]);
    expect((await listOccasions()).map((occasion) => occasion.name)).toEqual([
      'Freizeit',
      'Arbeit',
      'Feiern',
    ]);
  });

  it('legt die Anlässe beim Umstieg nur einmal an', async () => {
    await createVersionOneDatabase();
    await db.open();
    db.close();
    await db.open();
    expect(await listOccasions()).toHaveLength(3);
  });
});
