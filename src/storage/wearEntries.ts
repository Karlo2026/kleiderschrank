// Trage-Einträge anlegen, löschen und laden.
import type { WearEntry, WearEntryInput } from '../domain/model.ts';
import { validateWearEntry, validateWearEntryInput } from '../domain/validate.ts';
import { db } from './db.ts';
import { guarded, orInvalid, StorageError } from './errors.ts';
import { newId, nowIso } from './stamps.ts';

/** Legt einen Eintrag an. Alle genannten Teile müssen es in diesem Moment geben. */
export function createWearEntry(input: WearEntryInput): Promise<WearEntry> {
  return guarded(() => {
    const checked = orInvalid(validateWearEntryInput(input), 'Der Eintrag ist ungültig.');
    const entry: WearEntry = { ...checked, id: newId(), createdAt: nowIso() };
    return db.transaction('rw', db.garments, db.wearEntries, async () => {
      const found = await db.garments.bulkGet(entry.garmentIds);
      if (found.includes(undefined)) {
        throw new StorageError('not-found', 'Eines der Teile gibt es nicht mehr.');
      }
      await db.wearEntries.add(entry);
      return entry;
    });
  });
}

export function deleteWearEntry(id: string): Promise<void> {
  return guarded(() => db.wearEntries.delete(id));
}

/** Alle Einträge, ältester zuerst (bei gleichem Tag nach Anlegezeit). */
export function listWearEntries(): Promise<WearEntry[]> {
  return guarded(async () => {
    const raw = await db.wearEntries.toArray();
    const entries = raw.map((item) =>
      orInvalid(validateWearEntry(item), 'Ein gespeicherter Eintrag ist beschädigt.'),
    );
    return entries.sort(
      (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
    );
  });
}
