import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db.ts';
import { StorageError } from './errors.ts';
import {
  createGarment,
  deleteGarment,
  getGarment,
  listGarments,
  updateGarment,
} from './garments.ts';
import { getGarmentImages } from './images.ts';
import { images, jpeg, resetDatabase, shirt } from './testData.ts';
import { createWearEntry, listWearEntries } from './wearEntries.ts';

beforeEach(resetDatabase);
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

async function kindOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    return error instanceof StorageError ? error.kind : 'other';
  }
  return undefined;
}

describe('createGarment', () => {
  it('legt ein Teil mit Kennung und Zeitpunkt an und speichert es', async () => {
    const garment = await createGarment({ ...shirt, name: 'Hemd' });
    expect(garment.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(Date.parse(garment.createdAt)).not.toBeNaN();
    expect(garment).toMatchObject({ ...shirt, name: 'Hemd' });
    expect(await getGarment(garment.id)).toEqual(garment);
    expect(await listGarments()).toEqual([garment]);
  });

  it('vergibt für jedes Teil eine andere Kennung', async () => {
    const a = await createGarment(shirt);
    const b = await createGarment(shirt);
    expect(a.id).not.toBe(b.id);
  });

  it('speichert Teil und Bilder zusammen', async () => {
    const garment = await createGarment(shirt, images());
    const stored = await getGarmentImages(garment.id);
    expect(stored?.thumb.size).toBe(10);
    expect(stored?.full.size).toBe(30);
  });

  it('lehnt ungültige Teile ab und speichert nichts', async () => {
    const invalid = { ...shirt, colors: [] } as unknown as typeof shirt;
    expect(await kindOf(createGarment(invalid))).toBe('invalid-data');
    expect(await listGarments()).toEqual([]);
  });

  it('lehnt ungültige Bilder ab und speichert auch das Teil nicht', async () => {
    const bad = { thumb: new Blob(['x'], { type: 'image/png' }), full: images().full };
    expect(await kindOf(createGarment(shirt, bad))).toBe('invalid-data');
    expect(await listGarments()).toEqual([]);
  });

  it('macht alles rückgängig, wenn das Speichern der Bilder scheitert', async () => {
    vi.spyOn(db.images, 'add').mockRejectedValue(new Error('kaputt'));
    expect(await kindOf(createGarment(shirt, images()))).toBe('other');
    expect(await listGarments()).toEqual([]);
  });

  it('meldet vollen Speicher verständlich und behält den alten Stand', async () => {
    const before = await createGarment(shirt);
    vi.spyOn(db.garments, 'add').mockRejectedValue(new DOMException('voll', 'QuotaExceededError'));
    const error = await createGarment(shirt).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StorageError);
    expect((error as StorageError).kind).toBe('quota');
    expect((error as StorageError).message).toContain('Speicher');
    vi.restoreAllMocks();
    expect(await listGarments()).toEqual([before]);
  });
});

describe('updateGarment', () => {
  it('ersetzt die Angaben und behält Kennung und Erstellzeitpunkt', async () => {
    const original = await createGarment({ ...shirt, name: 'Hemd', notes: 'alt' });
    const updated = await updateGarment(original.id, {
      ...shirt,
      category: 'outerwear',
      colors: ['red', 'white'],
      favorite: true,
    });
    expect(updated).toEqual({
      ...shirt,
      category: 'outerwear',
      colors: ['red', 'white'],
      favorite: true,
      id: original.id,
      createdAt: original.createdAt,
    });
    expect(updated.name).toBeUndefined();
    expect(await getGarment(original.id)).toEqual(updated);
  });

  it('ersetzt auf Wunsch auch die Bilder', async () => {
    const original = await createGarment(shirt, images());
    await updateGarment(original.id, shirt, { thumb: jpeg(3), full: jpeg(4) });
    const stored = await getGarmentImages(original.id);
    expect([stored?.thumb.size, stored?.full.size]).toEqual([3, 4]);
    await updateGarment(original.id, { ...shirt, favorite: true });
    expect((await getGarmentImages(original.id))?.full.size).toBe(4);
  });

  it('ändert nichts, wenn die neuen Bilder nicht gespeichert werden können', async () => {
    const original = await createGarment(shirt, images());
    vi.spyOn(db.images, 'put').mockRejectedValue(new Error('kaputt'));
    expect(await kindOf(updateGarment(original.id, { ...shirt, favorite: true }, images()))).toBe(
      'other',
    );
    vi.restoreAllMocks();
    expect(await getGarment(original.id)).toEqual(original);
  });

  it('meldet ein fehlendes Teil', async () => {
    const id = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
    expect(await kindOf(updateGarment(id, shirt))).toBe('not-found');
  });

  it('lehnt ungültige Angaben ab und lässt das Teil unverändert', async () => {
    const original = await createGarment(shirt);
    const invalid = { ...shirt, formality: 9 } as unknown as typeof shirt;
    expect(await kindOf(updateGarment(original.id, invalid))).toBe('invalid-data');
    expect(await getGarment(original.id)).toEqual(original);
  });
});

describe('deleteGarment', () => {
  it('löscht Teil und Bilder, aber nicht die Trage-Einträge', async () => {
    const garment = await createGarment(shirt, images());
    await createWearEntry({ date: '2026-12-01', garmentIds: [garment.id], source: 'manual' });
    await deleteGarment(garment.id);
    expect(await getGarment(garment.id)).toBeUndefined();
    expect(await getGarmentImages(garment.id)).toBeUndefined();
    expect(await listWearEntries()).toHaveLength(1);
  });

  it('lässt andere Teile in Ruhe und wirft bei einem fehlenden Teil nicht', async () => {
    const keep = await createGarment(shirt, images());
    const gone = await createGarment(shirt, images());
    await deleteGarment(gone.id);
    await deleteGarment(gone.id);
    expect(await listGarments()).toEqual([keep]);
    expect(await getGarmentImages(keep.id)).toBeDefined();
  });
});

describe('Laden', () => {
  it('liefert undefined für ein unbekanntes Teil', async () => {
    expect(await getGarment('3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f')).toBeUndefined();
  });

  it('sortiert die Liste nach Erstellzeitpunkt, ältestes zuerst', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    const second = await createGarment(shirt);
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    const first = await createGarment(shirt);
    vi.setSystemTime(new Date('2026-12-05T10:00:00Z'));
    const third = await createGarment(shirt);
    expect((await listGarments()).map((g) => g.id)).toEqual([first.id, second.id, third.id]);
  });

  it('meldet beschädigte Daten klar statt abzustürzen', async () => {
    const id = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
    await db.garments.put({ id, category: 'hat' } as never);
    const error = await listGarments().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StorageError);
    expect((error as StorageError).kind).toBe('invalid-data');
    expect((error as StorageError).message).toContain('beschädigt');
    expect(await kindOf(getGarment(id))).toBe('invalid-data');
  });
});

describe('Datenbank', () => {
  it('heißt „kleiderschrank“, hat Version 1 und behält Daten nach dem Neuöffnen', async () => {
    expect(db.name).toBe('kleiderschrank');
    expect(db.verno).toBe(1);
    expect(db.tables.map((table) => table.name).sort()).toEqual([
      'garments',
      'images',
      'wearEntries',
    ]);
    const garment = await createGarment(shirt, images());
    db.close();
    await db.open();
    expect(await listGarments()).toEqual([garment]);
    expect(await getGarmentImages(garment.id)).toBeDefined();
  });
});
