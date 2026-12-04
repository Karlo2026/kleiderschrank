import { useState } from 'react';
import { CATEGORIES, MAX_GARMENTS_PER_WEAR_ENTRY } from '../domain/config.ts';
import { garmentTitle } from '../domain/garment.ts';
import { isAfterToday } from '../domain/dates.ts';
import type { Category, WearEntry } from '../domain/model.ts';
import { createWearEntry } from '../storage/wearEntries.ts';
import { errorMessage } from './errorMessage.ts';
import { GarmentThumb } from './GarmentThumb.tsx';
import { CheckIcon } from './icons.tsx';
import { useGarments } from './useGarments.ts';

interface ManualOutfitProps {
  /** Heutiges lokales Datum; spätere Tage lassen sich nicht eintragen. */
  today: string;
  onSaved: (entry: WearEntry) => void;
  onCancel: () => void;
}

/** Teile antippen, die man heute anzieht, und als Eintrag speichern (auch ohne Vorschlag). */
export function ManualOutfit({ today, onSaved, onCancel }: ManualOutfitProps) {
  const { garments, error: loadError } = useGarments();
  const [selected, setSelected] = useState<string[]>([]);
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const [date, setDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  const dateInvalid = !/^\d{4}-\d{2}-\d{2}$/.test(date) || isAfterToday(date, today);

  const shown = [...(garments ?? [])]
    .reverse()
    .filter((garment) => filter === 'all' || garment.category === filter);

  function toggle(id: string) {
    setSelected((current) => {
      if (current.includes(id)) {
        return current.filter((candidate) => candidate !== id);
      }
      return current.length < MAX_GARMENTS_PER_WEAR_ENTRY ? [...current, id] : current;
    });
  }

  async function save() {
    setSaving(true);
    setError(undefined);
    try {
      onSaved(await createWearEntry({ date, garmentIds: selected, source: 'manual' }));
    } catch (caught) {
      setError(errorMessage(caught));
      setSaving(false);
    }
  }

  return (
    <section className="page">
      <header className="bar">
        <button type="button" className="link" onClick={onCancel}>
          Abbrechen
        </button>
        <h1 className="bar__title">Selbst zusammengestellt</h1>
      </header>
      <div className="field field--tight">
        <label className="field__label" htmlFor="wear-date">
          Für welchen Tag?
        </label>
        <input
          id="wear-date"
          className="input"
          type="date"
          value={date}
          max={today}
          onChange={(event) => {
            setDate(event.target.value);
          }}
        />
        {dateInvalid && (
          <p className="note note--error" role="alert">
            Wähle heute oder einen früheren Tag.
          </p>
        )}
      </div>
      <p className="note">Tippe die Teile an, die du an diesem Tag angezogen hast.</p>

      <div className="chips chips--scroll" role="group" aria-label="Nach Art filtern">
        <button
          type="button"
          className="chip"
          aria-pressed={filter === 'all'}
          onClick={() => {
            setFilter('all');
          }}
        >
          Alle
        </button>
        {CATEGORIES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className="chip"
            aria-pressed={filter === entry.id}
            onClick={() => {
              setFilter(entry.id);
            }}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {(loadError ?? error) !== undefined && (
        <p className="note note--error" role="alert">
          {loadError ?? error}
        </p>
      )}
      {garments?.length === 0 && (
        <p className="page__hint">Dein Schrank ist noch leer. Erfasse zuerst ein paar Teile.</p>
      )}

      <ul className="grid">
        {shown.map((garment) => {
          const picked = selected.includes(garment.id);
          return (
            <li key={garment.id} className="grid__cell">
              <button
                type="button"
                className="tile"
                aria-pressed={picked}
                aria-label={garmentTitle(garment)}
                onClick={() => {
                  toggle(garment.id);
                }}
              >
                <GarmentThumb garment={garment} />
                {picked && (
                  <span className="tile__check">
                    <CheckIcon />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="sticky-action">
        <button
          type="button"
          className="button button--primary"
          disabled={selected.length === 0 || saving || dateInvalid}
          onClick={() => {
            void save();
          }}
        >
          {selected.length === 0
            ? 'Wähle mindestens ein Teil'
            : `Eintragen (${String(selected.length)})`}
        </button>
      </div>
    </section>
  );
}
