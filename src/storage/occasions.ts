// Anlässe anlegen, ändern, löschen und laden.
import type { Occasion, OccasionInput } from '../domain/model.ts';
import { validateOccasion, validateOccasionInput } from '../domain/validate.ts';
import { db } from './db.ts';
import { guarded, orInvalid, StorageError } from './errors.ts';
import { newId } from './stamps.ts';

const BROKEN = 'Ein gespeicherter Anlass ist beschädigt.';

export function createOccasion(input: OccasionInput): Promise<Occasion> {
  return guarded(async () => {
    const checked = orInvalid(validateOccasionInput(input), 'Der Anlass ist ungültig.');
    const occasion: Occasion = { ...checked, id: newId() };
    await db.occasions.add(occasion);
    return occasion;
  });
}

export function updateOccasion(id: string, input: OccasionInput): Promise<Occasion> {
  return guarded(() => {
    const checked = orInvalid(validateOccasionInput(input), 'Der Anlass ist ungültig.');
    return db.transaction('rw', db.occasions, async () => {
      if ((await db.occasions.get(id)) === undefined) {
        throw new StorageError('not-found', 'Diesen Anlass gibt es nicht mehr.');
      }
      const updated: Occasion = { ...checked, id };
      await db.occasions.put(updated);
      return updated;
    });
  });
}

/** Löscht einen Anlass. Der letzte bleibt, weil die Vorschläge immer einen Anlass brauchen. */
export function deleteOccasion(id: string): Promise<void> {
  return guarded(() =>
    db.transaction('rw', db.occasions, async () => {
      if ((await db.occasions.count()) <= 1) {
        throw new StorageError('invalid-data', 'Es muss mindestens ein Anlass bleiben.');
      }
      await db.occasions.delete(id);
    }),
  );
}

/** Alle Anlässe, geordnet nach Formalität (von leger bis festlich), dann nach Name. */
export function listOccasions(): Promise<Occasion[]> {
  return guarded(async () => {
    const occasions = (await db.occasions.toArray()).map((raw) =>
      orInvalid(validateOccasion(raw), BROKEN),
    );
    return occasions.sort(
      (a, b) => a.min - b.min || a.max - b.max || a.name.localeCompare(b.name, 'de'),
    );
  });
}
