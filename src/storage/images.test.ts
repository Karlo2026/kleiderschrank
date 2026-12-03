import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db.ts';
import { StorageError } from './errors.ts';
import { createGarment } from './garments.ts';
import { getGarmentImages, saveGarmentImages } from './images.ts';
import { images, jpeg, resetDatabase, shirt } from './testData.ts';

beforeEach(resetDatabase);

describe('Bilder', () => {
  it('speichert und lädt beide Größen unverändert', async () => {
    const garment = await createGarment(shirt);
    expect(await getGarmentImages(garment.id)).toBeUndefined();
    const original = { thumb: new Blob(['abc'], { type: 'image/jpeg' }), full: jpeg(7) };
    await saveGarmentImages(garment.id, original);
    const stored = await getGarmentImages(garment.id);
    expect(stored?.thumb.type).toBe('image/jpeg');
    expect(await stored?.thumb.text()).toBe('abc');
    expect(stored?.full.size).toBe(7);
  });

  it('ersetzt vorhandene Bilder', async () => {
    const garment = await createGarment(shirt, images());
    await saveGarmentImages(garment.id, { thumb: jpeg(1), full: jpeg(2) });
    expect((await getGarmentImages(garment.id))?.full.size).toBe(2);
    expect(await db.images.count()).toBe(1);
  });

  it('meldet ein fehlendes Teil und speichert dann nichts', async () => {
    const id = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
    const error = await saveGarmentImages(id, images()).catch((e: unknown) => e);
    expect((error as StorageError).kind).toBe('not-found');
    expect(await db.images.count()).toBe(0);
  });

  it('lehnt Bilder ab, die keine JPEG sind', async () => {
    const garment = await createGarment(shirt);
    const bad = { thumb: new Blob(['x'], { type: 'image/png' }), full: jpeg() };
    const error = await saveGarmentImages(garment.id, bad).catch((e: unknown) => e);
    expect((error as StorageError).kind).toBe('invalid-data');
  });

  it('meldet beschädigte gespeicherte Bilder klar', async () => {
    const garment = await createGarment(shirt);
    await db.images.put({ garmentId: garment.id, thumb: 'kaputt' } as never);
    const error = await getGarmentImages(garment.id).catch((e: unknown) => e);
    expect((error as StorageError).kind).toBe('invalid-data');
    expect((error as StorageError).message).toContain('Bild');
  });
});
