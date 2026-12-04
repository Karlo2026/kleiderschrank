import { useEffect, useState } from 'react';
import { backupReminder } from '../domain/backup.ts';
import { localDateOf } from '../domain/dates.ts';
import type { BackupReminder as Reminder } from '../domain/model.ts';
import { getLastBackupAt } from '../storage/settings.ts';
import { useGarments } from './useGarments.ts';

/** Erinnert an ein Backup, wenn das letzte länger als 30 Tage her ist. Sonst zeigt es nichts. */
export function BackupReminder({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { garments } = useGarments();
  const [lastBackupAt, setLast] = useState<string | undefined | null>(null);
  const [today] = useState(() => localDateOf(new Date()));

  useEffect(() => {
    getLastBackupAt()
      .then(setLast)
      .catch(() => {
        // Ohne Datum gibt es keine Erinnerung; das ist besser als eine Fehlermeldung.
      });
  }, []);

  const reminder: Reminder | undefined =
    garments && lastBackupAt !== null ? backupReminder(lastBackupAt, garments, today) : undefined;
  if (!reminder) {
    return null;
  }
  return (
    <div className="notice" role="status">
      <span>
        {reminder.kind === 'never'
          ? 'Du hast noch kein Backup gemacht.'
          : `Dein letztes Backup ist ${String(reminder.days)} Tage alt.`}
      </span>
      <button type="button" className="link" onClick={onOpenSettings}>
        Zum Backup
      </button>
    </div>
  );
}
