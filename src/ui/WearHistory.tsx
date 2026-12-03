import { useState } from 'react';
import { WEAR_SOURCE_LABELS } from '../domain/config.ts';
import type { Garment, WearEntry } from '../domain/model.ts';
import { deleteWearEntry } from '../storage/wearEntries.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { errorMessage } from './errorMessage.ts';
import { formatDay } from './formatDay.ts';
import { GarmentThumb } from './GarmentThumb.tsx';

interface WearHistoryProps {
  entries: readonly WearEntry[];
  garments: readonly Garment[];
  onChanged: () => Promise<void>;
}

/** Verlauf aller Einträge, neueste zuerst, mit Löschen (nach Rückfrage). */
export function WearHistory({ entries, garments, onChanged }: WearHistoryProps) {
  const [deleting, setDeleting] = useState<WearEntry>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const byId = new Map(garments.map((garment) => [garment.id, garment]));
  const newestFirst = [...entries].reverse();

  async function remove(entry: WearEntry) {
    setBusy(true);
    setError(undefined);
    try {
      await deleteWearEntry(entry.id);
      await onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
      setDeleting(undefined);
    }
  }

  if (newestFirst.length === 0) {
    return (
      <p className="page__hint">
        Noch nichts eingetragen. Auf „Heute“ trägst du ein, was du anziehst.
      </p>
    );
  }

  return (
    <>
      {error !== undefined && (
        <p className="note note--error" role="alert">
          {error}
        </p>
      )}
      <ul className="history">
        {newestFirst.map((entry) => (
          <li key={entry.id} className="history__item">
            <div className="history__head">
              <div>
                <p className="history__date">{formatDay(entry.date)}</p>
                <p className="history__source">{WEAR_SOURCE_LABELS[entry.source]}</p>
              </div>
              <button
                type="button"
                className="link"
                disabled={busy}
                onClick={() => {
                  setDeleting(entry);
                }}
              >
                Löschen
              </button>
            </div>
            <div className="history__parts">
              {entry.garmentIds.map((id) => {
                const garment = byId.get(id);
                return garment ? (
                  <div key={id} className="history__part">
                    <GarmentThumb garment={garment} />
                  </div>
                ) : (
                  <div key={id} className="history__part history__part--gone">
                    Gelöscht
                  </div>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
      {deleting && (
        <ConfirmDialog
          title="Eintrag löschen?"
          message={`Der Eintrag vom ${formatDay(deleting.date)} mit ${String(deleting.garmentIds.length)} Teilen wird gelöscht. Die Teile selbst bleiben, sie zählen für diesen Tag aber nicht mehr als getragen.`}
          confirmLabel="Eintrag löschen"
          busy={busy}
          onCancel={() => {
            setDeleting(undefined);
          }}
          onConfirm={() => {
            void remove(deleting);
          }}
        />
      )}
    </>
  );
}
