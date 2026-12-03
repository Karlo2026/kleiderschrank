// Kleidungsstücke anlegen, ändern, löschen und laden. Bilder liegen in `images.ts`.
import type { Garment, GarmentImages, GarmentInput } from '../domain/model.ts';
import {
  validateGarment,
  validateGarmentImages,
  validateGarmentInput,
} from '../domain/validate.ts';
import { db } from './db.ts';
import { guarded, orInvalid, StorageError } from './errors.ts';
import { newId, nowIso } from './stamps.ts';

const BROKEN = 'Ein gespeichertes Teil ist beschädigt.';

function readGarment(raw: unknown): Garment {
  return orInvalid(validateGarment(raw), BROKEN);
}

/** Legt ein Teil an, auf Wunsch zusammen mit seinen Bildern in einem Schritt (ganz oder gar nicht). */
export function createGarment(input: GarmentInput, images?: GarmentImages): Promise<Garment> {
  return guarded(() => {
    const checked = orInvalid(validateGarmentInput(input), 'Das Teil ist ungültig.');
    const checkedImages =
      images === undefined
        ? undefined
        : orInvalid(validateGarmentImages(images), 'Die Bilder sind ungültig.');
    const garment: Garment = { ...checked, id: newId(), createdAt: nowIso() };
    return db.transaction('rw', db.garments, db.images, async () => {
      await db.garments.add(garment);
      if (checkedImages) {
        await db.images.add({ garmentId: garment.id, ...checkedImages });
      }
      return garment;
    });
  });
}

/**
 * Ersetzt alle Angaben eines Teils. Kennung und Erstellzeitpunkt bleiben.
 * Mit `images` werden auch die Bilder ersetzt, in demselben Schritt (ganz oder gar nicht).
 */
export function updateGarment(
  id: string,
  input: GarmentInput,
  images?: GarmentImages,
): Promise<Garment> {
  return guarded(() => {
    const checked = orInvalid(validateGarmentInput(input), 'Das Teil ist ungültig.');
    const checkedImages =
      images === undefined
        ? undefined
        : orInvalid(validateGarmentImages(images), 'Die Bilder sind ungültig.');
    return db.transaction('rw', db.garments, db.images, async () => {
      const existing = await db.garments.get(id);
      if (!existing) {
        throw new StorageError('not-found', 'Dieses Teil gibt es nicht mehr.');
      }
      const updated = readGarment({ ...checked, id: existing.id, createdAt: existing.createdAt });
      await db.garments.put(updated);
      if (checkedImages) {
        await db.images.put({ garmentId: id, ...checkedImages });
      }
      return updated;
    });
  });
}

/** Löscht ein Teil samt Bildern. Trage-Einträge bleiben erhalten; ein fehlendes Teil ist kein Fehler. */
export function deleteGarment(id: string): Promise<void> {
  return guarded(() =>
    db.transaction('rw', db.garments, db.images, async () => {
      await db.garments.delete(id);
      await db.images.delete(id);
    }),
  );
}

export function getGarment(id: string): Promise<Garment | undefined> {
  return guarded(async () => {
    const raw = await db.garments.get(id);
    return raw === undefined ? undefined : readGarment(raw);
  });
}

/** Alle Teile, ältestes zuerst. Lädt keine Bilder. */
export function listGarments(): Promise<Garment[]> {
  return guarded(async () => {
    // Bewusst ohne Index sortiert, damit auch ein beschädigter Eintrag auffällt statt zu fehlen.
    const garments = (await db.garments.toArray()).map(readGarment);
    return garments.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  });
}
