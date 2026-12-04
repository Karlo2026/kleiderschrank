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

/** Ein Bild-Blob, dessen Bytes mit dem JPEG-Kopf beginnen und sonst `fill` enthalten. */
export function jpegBytes(size: number, fill = 0): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(size).fill(fill);
  bytes.set([0xff, 0xd8, 0xff].slice(0, size));
  return bytes;
}

export function jpeg(size = 10, fill = 0): Blob {
  return new Blob([jpegBytes(size, fill)], { type: 'image/jpeg' });
}

export function images(): GarmentImages {
  return { thumb: jpeg(10), full: jpeg(30) };
}

/** Leert die Datenbank für den nächsten Test. */
export async function resetDatabase(): Promise<void> {
  await db.delete();
  await db.open();
}
