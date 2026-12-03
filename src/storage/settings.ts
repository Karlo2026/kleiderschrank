// Kleine Einstellungen, die sich die App merkt.
import { db } from './db.ts';
import { guarded } from './errors.ts';

const LAST_OCCASION = 'lastOccasionId';

/** Der zuletzt gewählte Anlass, falls die App sich einen gemerkt hat. */
export function getLastOccasionId(): Promise<string | undefined> {
  return guarded(async () => (await db.settings.get(LAST_OCCASION))?.value);
}

export function setLastOccasionId(id: string): Promise<void> {
  return guarded(async () => {
    await db.settings.put({ key: LAST_OCCASION, value: id });
  });
}
