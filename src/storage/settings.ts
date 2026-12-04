// Kleine Einstellungen, die sich die App merkt.
import { db } from './db.ts';
import { guarded } from './errors.ts';

export const LAST_OCCASION_KEY = 'lastOccasionId';
const LAST_BACKUP_KEY = 'lastBackupAt';
const INSTALL_HINT_KEY = 'installHintDismissed';

/** Der zuletzt gewählte Anlass, falls die App sich einen gemerkt hat. */
export function getLastOccasionId(): Promise<string | undefined> {
  return guarded(async () => (await db.settings.get(LAST_OCCASION_KEY))?.value);
}

export function setLastOccasionId(id: string): Promise<void> {
  return guarded(async () => {
    await db.settings.put({ key: LAST_OCCASION_KEY, value: id });
  });
}

/** Zeitpunkt des letzten Backups (ISO-8601). Steht nur auf diesem Gerät, nie im Backup selbst. */
export function getLastBackupAt(): Promise<string | undefined> {
  return guarded(async () => (await db.settings.get(LAST_BACKUP_KEY))?.value);
}

export function setLastBackupAt(timestamp: string): Promise<void> {
  return guarded(async () => {
    await db.settings.put({ key: LAST_BACKUP_KEY, value: timestamp });
  });
}

/** Ob der Hinweis „Zum Home-Bildschirm hinzufügen“ schon weggetippt wurde (gilt nur für diesen Speicher). */
export function isInstallHintDismissed(): Promise<boolean> {
  return guarded(async () => (await db.settings.get(INSTALL_HINT_KEY)) !== undefined);
}

export function dismissInstallHint(): Promise<void> {
  return guarded(async () => {
    await db.settings.put({ key: INSTALL_HINT_KEY, value: '1' });
  });
}
