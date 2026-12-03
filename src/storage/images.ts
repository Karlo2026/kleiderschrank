// Bilder (Vorschau und große Ansicht) eines Teils speichern und laden.
import type { GarmentImages } from '../domain/model.ts';
import { validateGarmentImage, validateGarmentImages } from '../domain/validate.ts';
import { db } from './db.ts';
import { guarded, orInvalid, StorageError } from './errors.ts';

/** Speichert die Bilder eines Teils und ersetzt vorhandene. */
export function saveGarmentImages(garmentId: string, images: GarmentImages): Promise<void> {
  return guarded(() => {
    const checked = orInvalid(validateGarmentImages(images), 'Die Bilder sind ungültig.');
    return db.transaction('rw', db.garments, db.images, async () => {
      if ((await db.garments.get(garmentId)) === undefined) {
        throw new StorageError('not-found', 'Dieses Teil gibt es nicht mehr.');
      }
      await db.images.put({ garmentId, ...checked });
    });
  });
}

export function getGarmentImages(garmentId: string): Promise<GarmentImages | undefined> {
  return guarded(async () => {
    const raw = await db.images.get(garmentId);
    if (raw === undefined) {
      return undefined;
    }
    const { thumb, full } = orInvalid(
      validateGarmentImage(raw),
      'Ein gespeichertes Bild ist beschädigt.',
    );
    return { thumb, full };
  });
}
