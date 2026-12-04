// Das Backup-Format: Dateinamen im ZIP, Dateigrößen-Grenzen und die Erinnerung.
import { BACKUP_MAX_DATA_BYTES, BACKUP_MAX_IMAGE_BYTES, BACKUP_REMINDER_DAYS } from './config.ts';
import { daysBetween, localDateOf } from './dates.ts';
import type { BackupReminder, Garment } from './model.ts';

export const BACKUP_DATA_FILE = 'data.json';

export type BackupImageSize = 'thumb' | 'full';

const IMAGE_PATH =
  /^images\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(thumb|full)\.jpg$/;

/** Pfad eines Bildes im ZIP. */
export function backupImagePath(garmentId: string, size: BackupImageSize): string {
  return `images/${garmentId}.${size}.jpg`;
}

/** Zerlegt einen Pfad im ZIP; `undefined`, wenn es kein Bild-Pfad ist. */
export function parseBackupImagePath(
  path: string,
): { garmentId: string; size: BackupImageSize } | undefined {
  const match = IMAGE_PATH.exec(path);
  const garmentId = match?.[1];
  const size = match?.[2];
  return garmentId !== undefined && (size === 'thumb' || size === 'full')
    ? { garmentId, size }
    : undefined;
}

/** Höchste erlaubte Größe einer Datei im ZIP; `undefined`, wenn die Datei dort nichts zu suchen hat. */
export function backupFileLimit(path: string): number | undefined {
  if (path === BACKUP_DATA_FILE) {
    return BACKUP_MAX_DATA_BYTES;
  }
  return parseBackupImagePath(path) ? BACKUP_MAX_IMAGE_BYTES : undefined;
}

/** Dateiname des Backups, z. B. `kleiderschrank-backup-2026-12-03.zip`. */
export function backupFileName(today: string): string {
  return `kleiderschrank-backup-${today}.zip`;
}

/**
 * Sagt, ob die App an ein Backup erinnern soll: wenn es Teile gibt und das letzte Backup (oder, falls
 * es noch keins gibt, das älteste Teil) länger als 30 Tage zurückliegt.
 */
export function backupReminder(
  lastBackupAt: string | undefined,
  garments: readonly Garment[],
  today: string,
): BackupReminder | undefined {
  const oldest = garments.map((garment) => garment.createdAt).sort()[0];
  const reference = lastBackupAt ?? oldest;
  if (reference === undefined) {
    return undefined;
  }
  const days = daysBetween(localDateOf(new Date(reference)), today);
  if (days <= BACKUP_REMINDER_DAYS) {
    return undefined;
  }
  return { kind: lastBackupAt === undefined ? 'never' : 'old', days };
}
