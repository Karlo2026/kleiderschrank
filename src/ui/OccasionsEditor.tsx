import { useState } from 'react';
import { FORMALITY_LABELS, FORMALITY_LEVELS, MAX_OCCASION_NAME_LENGTH } from '../domain/config.ts';
import type { Formality, Occasion, OccasionInput } from '../domain/model.ts';
import { createOccasion, deleteOccasion, updateOccasion } from '../storage/occasions.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { errorMessage } from './errorMessage.ts';
import { useOccasions } from './useOccasions.ts';

function rangeText(occasion: OccasionInput): string {
  return occasion.min === occasion.max
    ? FORMALITY_LABELS[occasion.min]
    : `${FORMALITY_LABELS[occasion.min]} bis ${FORMALITY_LABELS[occasion.max]}`;
}

interface OccasionFormProps {
  /** Der Anlass, der geändert wird; ohne Angabe entsteht ein neuer. */
  occasion?: Occasion;
  canDelete: boolean;
  onSaved: () => void;
  onCancel: () => void;
}

function OccasionForm({ occasion, canDelete, onSaved, onCancel }: OccasionFormProps) {
  const [name, setName] = useState(occasion?.name ?? '');
  const [min, setMin] = useState<Formality>(occasion?.min ?? 1);
  const [max, setMax] = useState<Formality>(occasion?.max ?? 3);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
      onSaved();
    } catch (caught) {
      setError(errorMessage(caught));
      setConfirming(false);
      setBusy(false);
    }
  }

  function levelSelect(label: string, value: Formality, onChange: (level: Formality) => void) {
    return (
      <label className="field field--half">
        <span className="field__label">{label}</span>
        <select
          className="input"
          value={value}
          onChange={(event) => {
            const level = FORMALITY_LEVELS.find((entry) => String(entry) === event.target.value);
            if (level !== undefined) {
              onChange(level);
            }
          }}
        >
          {FORMALITY_LEVELS.map((level) => (
            <option key={level} value={level}>
              {FORMALITY_LABELS[level]}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <form
      className="occasion-form"
      onSubmit={(event) => {
        event.preventDefault();
        const input: OccasionInput = { name: name.trim(), min, max };
        void run(() => (occasion ? updateOccasion(occasion.id, input) : createOccasion(input)));
      }}
    >
      <label className="field">
        <span className="field__label">Name</span>
        <input
          className="input"
          type="text"
          value={name}
          maxLength={MAX_OCCASION_NAME_LENGTH}
          autoComplete="off"
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
      </label>
      <div className="occasion-form__range">
        {levelSelect('Von', min, (level) => {
          setMin(level);
          setMax((current) => (current < level ? level : current));
        })}
        {levelSelect('Bis', max, (level) => {
          setMax(level);
          setMin((current) => (current > level ? level : current));
        })}
      </div>
      {error !== undefined && (
        <p className="note note--error" role="alert">
          {error}
        </p>
      )}
      <div className="occasion-form__actions">
        <button type="button" className="button" onClick={onCancel} disabled={busy}>
          Abbrechen
        </button>
        {occasion && canDelete && (
          <button
            type="button"
            className="button button--danger"
            onClick={() => {
              setConfirming(true);
            }}
            disabled={busy}
          >
            Löschen
          </button>
        )}
        <button
          type="submit"
          className="button button--primary"
          disabled={busy || name.trim() === ''}
        >
          Speichern
        </button>
      </div>
      {confirming && occasion && (
        <ConfirmDialog
          title={`„${occasion.name}“ löschen?`}
          message="Der Anlass wird gelöscht. Deine Teile und Einträge bleiben, sie werden dadurch nicht verändert."
          confirmLabel="Löschen"
          busy={busy}
          onCancel={() => {
            setConfirming(false);
          }}
          onConfirm={() => {
            void run(() => deleteOccasion(occasion.id));
          }}
        />
      )}
    </form>
  );
}

type Editing = { id: string } | 'new' | undefined;

/** Die Anlässe mit ihrem Bereich an Formalität: ansehen, ändern, löschen, hinzufügen. */
export function OccasionsEditor() {
  const { occasions, error, reload } = useOccasions();
  const [editing, setEditing] = useState<Editing>();

  const done = () => {
    setEditing(undefined);
    void reload();
  };
  const cancel = () => {
    setEditing(undefined);
  };

  return (
    <div>
      {error !== undefined && (
        <p className="note note--error" role="alert">
          {error}
        </p>
      )}
      <ul className="occasions">
        {(occasions ?? []).map((occasion) => (
          <li key={occasion.id} className="occasions__item">
            {editing !== undefined && editing !== 'new' && editing.id === occasion.id ? (
              <OccasionForm
                occasion={occasion}
                canDelete={(occasions?.length ?? 0) > 1}
                onSaved={done}
                onCancel={cancel}
              />
            ) : (
              <button
                type="button"
                className="occasions__row"
                onClick={() => {
                  setEditing({ id: occasion.id });
                }}
              >
                <span className="occasions__name">{occasion.name}</span>
                <span className="occasions__range">{rangeText(occasion)}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      {editing === 'new' ? (
        <OccasionForm canDelete={false} onSaved={done} onCancel={cancel} />
      ) : (
        <button
          type="button"
          className="button"
          onClick={() => {
            setEditing('new');
          }}
        >
          Anlass hinzufügen
        </button>
      )}
    </div>
  );
}
