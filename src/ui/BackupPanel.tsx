import { useEffect, useRef, useState } from 'react';
import { backupFileName } from '../domain/backup.ts';
import { daysBetween, localDateOf } from '../domain/dates.ts';
import { countData, exportBackup, readBackup, restoreBackup } from '../storage/backup.ts';
import type { DataCounts, ParsedBackup } from '../storage/backup.ts';
import { getLastBackupAt, setLastBackupAt } from '../storage/settings.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { errorMessage } from './errorMessage.ts';
import { formatBytes } from './formatBytes.ts';
import { formatDay } from './formatDay.ts';
import { saveFile } from './saveFile.ts';

type Phase =
  | { kind: 'idle' }
  | { kind: 'working'; text: string }
  | { kind: 'ready'; blob: Blob; name: string }
  | { kind: 'confirm'; parsed: ParsedBackup; counts: DataCounts };

function countsText({ garments, wearEntries, occasions }: DataCounts): string {
  return `${String(garments)} Teile, ${String(wearEntries)} Einträge und ${String(occasions)} Anlässe`;
}

function ageText(lastBackupAt: string | undefined, today: string): string {
  if (lastBackupAt === undefined) {
    return 'Noch kein Backup gemacht.';
  }
  const days = daysBetween(localDateOf(new Date(lastBackupAt)), today);
  if (days <= 0) {
    return 'Letztes Backup: heute.';
  }
  return days === 1 ? 'Letztes Backup: gestern.' : `Letztes Backup: vor ${String(days)} Tagen.`;
}

/** Backup als ZIP erstellen und wieder einspielen. Eingespielt wird nur nach Rückfrage und ganz oder gar nicht. */
export function BackupPanel({ onRestored }: { onRestored: () => void }) {
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();
  const [lastBackupAt, setLast] = useState<string>();
  const [today] = useState(() => localDateOf(new Date()));
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getLastBackupAt()
      .then(setLast)
      .catch((caught: unknown) => {
        setError(errorMessage(caught));
      });
  }, []);

  async function attempt(text: string, action: () => Promise<Phase>) {
    setError(undefined);
    setMessage(undefined);
    setPhase({ kind: 'working', text });
    try {
      setPhase(await action());
    } catch (caught) {
      setError(errorMessage(caught));
      setPhase({ kind: 'idle' });
    }
  }

  const busy = phase.kind === 'working';

  return (
    <div>
      <p className="note">{ageText(lastBackupAt, today)}</p>
      <p className="note">
        Das Backup enthält alle Teile mit Fotos, deine Einträge und Anlässe. Sichere es z. B. in der
        Dateien-App oder in iCloud Drive.
      </p>

      {phase.kind === 'ready' ? (
        <div className="panel">
          <p className="note">Das Backup ist fertig ({formatBytes(phase.blob.size)}).</p>
          <button
            type="button"
            className="button button--primary"
            onClick={() => {
              void (async () => {
                const { blob, name } = phase;
                try {
                  const result = await saveFile(blob, name);
                  if (result !== 'cancelled') {
                    const now = new Date().toISOString();
                    await setLastBackupAt(now);
                    setLast(now);
                    setMessage('Das Backup wurde ausgegeben.');
                    setPhase({ kind: 'idle' });
                  }
                } catch (caught) {
                  setError(errorMessage(caught));
                }
              })();
            }}
          >
            Sichern oder teilen
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => {
            void attempt('Das Backup wird erstellt …', async () => ({
              kind: 'ready',
              blob: await exportBackup(),
              name: backupFileName(localDateOf(new Date())),
            }));
          }}
        >
          Backup erstellen
        </button>
      )}

      <button
        type="button"
        className="button panel__second"
        disabled={busy}
        onClick={() => fileInput.current?.click()}
      >
        Backup einspielen
      </button>
      <input
        ref={fileInput}
        className="visually-hidden"
        type="file"
        accept=".zip,application/zip"
        tabIndex={-1}
        onChange={() => {
          const file = fileInput.current?.files?.[0];
          if (fileInput.current) {
            fileInput.current.value = '';
          }
          if (file) {
            void attempt('Das Backup wird geprüft …', async () => ({
              kind: 'confirm',
              parsed: await readBackup(file),
              counts: await countData(),
            }));
          }
        }}
      />

      {phase.kind === 'working' && <p className="note">{phase.text}</p>}
      {message !== undefined && (
        <p className="note" role="status">
          {message}
        </p>
      )}
      {error !== undefined && (
        <p className="note note--error" role="alert">
          {error}
        </p>
      )}

      {phase.kind === 'confirm' && (
        <ConfirmDialog
          title="Alles ersetzen?"
          message={`Das Backup vom ${formatDay(localDateOf(new Date(phase.parsed.data.exportedAt)))} enthält ${countsText(
            {
              garments: phase.parsed.data.garments.length,
              wearEntries: phase.parsed.data.wearEntries.length,
              occasions: phase.parsed.data.occasions.length,
            },
          )}. Dein jetziger Stand (${countsText(phase.counts)}) wird dabei vollständig ersetzt. Das lässt sich nicht rückgängig machen.`}
          confirmLabel="Alles ersetzen"
          onCancel={() => {
            setPhase({ kind: 'idle' });
          }}
          onConfirm={() => {
            const { parsed } = phase;
            void attempt('Das Backup wird eingespielt …', async () => {
              await restoreBackup(parsed);
              setLast(await getLastBackupAt());
              setMessage('Das Backup wurde eingespielt.');
              onRestored();
              return { kind: 'idle' };
            });
          }}
        />
      )}
    </div>
  );
}
