// Gemeinsame Testdaten und Aufräumhilfe für die Speicher-Tests (wird von der App nicht geladen).
import type { GarmentImages, GarmentInput } from '../domain/model.ts';
import { db } from './db.ts';

export const shirt: GarmentInput = {
  category: 'top',
  colors: ['navy'],
  formality: 2,
  warmth: 'medium',
  favorite: false,
};

export function jpeg(size = 10): Blob {
  return new Blob([new Uint8Array(size)], { type: 'image/jpeg' });
}

export function images(): GarmentImages {
  return { thumb: jpeg(10), full: jpeg(30) };
}

/** Leert die Datenbank für den nächsten Test. */
export async function resetDatabase(): Promise<void> {
  await db.delete();
  await db.open();
}
