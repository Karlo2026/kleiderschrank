import { useEffect, useState } from 'react';
import {
  CATEGORIES,
  COLORS,
  DEFAULT_FORMALITY,
  FORMALITY_LABELS,
  FORMALITY_LEVELS,
  MAX_COLORS_PER_GARMENT,
  MAX_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  WARMTH_LEVELS,
} from '../domain/config.ts';
import { garmentToInput } from '../domain/garment.ts';
import type {
  Category,
  ColorId,
  Formality,
  Garment,
  GarmentImages,
  GarmentInput,
  Warmth,
} from '../domain/model.ts';
import { createGarment, updateGarment } from '../storage/garments.ts';
import { getGarmentImages } from '../storage/images.ts';
import { errorMessage } from './errorMessage.ts';
import { PhotoPicker } from './PhotoPicker.tsx';
import { useObjectUrl } from './useObjectUrl.ts';

interface GarmentFormProps {
  /** Das Teil, das geändert wird; ohne Angabe wird ein neues angelegt. */
  initial?: Garment;
  /** Wird nach dem Speichern mit dem gespeicherten Teil aufgerufen. */
  onSaved: (garment: Garment) => void;
  onCancel: () => void;
}

/** Erfassen und Ändern eines Teils. Pflicht sind nur Kategorie und eine Farbe. */
export function GarmentForm({ initial, onSaved, onCancel }: GarmentFormProps) {
  const [category, setCategory] = useState<Category | undefined>(initial?.category);
  const [colors, setColors] = useState<ColorId[]>(initial?.colors ?? []);
  const [formality, setFormality] = useState<Formality>(initial?.formality ?? DEFAULT_FORMALITY);
  const [warmth, setWarmth] = useState<Warmth>(initial?.warmth ?? 'medium');
  const [name, setName] = useState(initial?.name ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [favorite, setFavorite] = useState(initial?.favorite ?? false);
  const [images, setImages] = useState<GarmentImages>();
  const [existing, setExisting] = useState<GarmentImages>();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);

  const initialId = initial?.id;
  useEffect(() => {
    if (initialId === undefined) {
      return;
    }
    let cancelled = false;
    getGarmentImages(initialId)
      .then((stored) => {
        if (!cancelled) {
          setExisting(stored);
        }
      })
      .catch((caught: unknown) => {
        setError(errorMessage(caught));
      });
    return () => {
      cancelled = true;
    };
  }, [initialId]);

  const previewUrl = useObjectUrl((images ?? existing)?.full);
  const complete = category !== undefined && colors.length > 0;

  function toggleColor(id: ColorId) {
    setColors((current) => {
      if (current.includes(id)) {
        return current.filter((candidate) => candidate !== id);
      }
      return current.length < MAX_COLORS_PER_GARMENT ? [...current, id] : current;
    });
  }

  async function save() {
    if (category === undefined || colors.length === 0) {
      return;
    }
    const trimmed = name.trim();
    const input: GarmentInput = {
      ...(initial ? garmentToInput(initial) : {}),
      category,
      colors,
      formality,
      warmth,
      favorite,
    };
    if (trimmed === '') {
      delete input.name;
    } else {
      input.name = trimmed;
    }
    const trimmedNotes = notes.trim();
    if (trimmedNotes === '') {
      delete input.notes;
    } else {
      input.notes = trimmedNotes;
    }
    setSaving(true);
    setError(undefined);
    try {
      const saved = initial
        ? await updateGarment(initial.id, input, images)
        : await createGarment(input, images);
      onSaved(saved);
    } catch (caught) {
      setError(errorMessage(caught));
      setSaving(false);
    }
  }

  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <header className="bar">
        <button type="button" className="link" onClick={onCancel}>
          Abbrechen
        </button>
        <h1 className="bar__title">{initial ? 'Teil ändern' : 'Neues Teil'}</h1>
      </header>

      <div className="photo-row">
        <div className="photo photo--small">
          {previewUrl ? (
            <img className="photo__image" src={previewUrl} alt="Vorschau des Fotos" />
          ) : (
            <p className="photo__empty">Foto freiwillig</p>
          )}
        </div>
        <PhotoPicker onImages={setImages} onBusyChange={setProcessing} />
      </div>

      <fieldset className="field">
        <legend className="field__label">Was ist es?</legend>
        <div className="chips">
          {CATEGORIES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="chip"
              aria-pressed={category === entry.id}
              onClick={() => {
                setCategory(entry.id);
              }}
            >
              {entry.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend className="field__label">
          Farben <span className="field__hint">(bis zu {MAX_COLORS_PER_GARMENT})</span>
        </legend>
        <div className="swatches">
          {COLORS.map((color) => (
            <button
              key={color.id}
              type="button"
              className="swatch"
              aria-pressed={colors.includes(color.id)}
              disabled={!colors.includes(color.id) && colors.length >= MAX_COLORS_PER_GARMENT}
              onClick={() => {
                toggleColor(color.id);
              }}
            >
              <span className="swatch__color" style={{ backgroundColor: color.hex }} />
              <span className="swatch__label">{color.label}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend className="field__label">
          Wie förmlich? <span className="field__hint">(freiwillig)</span>
        </legend>
        <div className="chips">
          {FORMALITY_LEVELS.map((level) => (
            <button
              key={level}
              type="button"
              className="chip"
              aria-pressed={formality === level}
              onClick={() => {
                setFormality(level);
              }}
            >
              {FORMALITY_LABELS[level]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend className="field__label">
          Wie warm? <span className="field__hint">(freiwillig)</span>
        </legend>
        <div className="chips">
          {WARMTH_LEVELS.map((level) => (
            <button
              key={level.id}
              type="button"
              className="chip"
              aria-pressed={warmth === level.id}
              onClick={() => {
                setWarmth(level.id);
              }}
            >
              {level.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <label className="field__label" htmlFor="garment-name">
          Name <span className="field__hint">(freiwillig)</span>
        </label>
        <input
          id="garment-name"
          className="input"
          type="text"
          value={name}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="off"
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
      </div>

      <div className="field">
        <label className="field__label" htmlFor="garment-notes">
          Notiz <span className="field__hint">(freiwillig)</span>
        </label>
        <textarea
          id="garment-notes"
          className="input input--multiline"
          rows={3}
          value={notes}
          maxLength={MAX_NOTES_LENGTH}
          onChange={(event) => {
            setNotes(event.target.value);
          }}
        />
      </div>

      <label className="check">
        <input
          type="checkbox"
          checked={favorite}
          onChange={(event) => {
            setFavorite(event.target.checked);
          }}
        />
        <span>Lieblingsteil</span>
      </label>

      {error !== undefined && (
        <p className="note note--error" role="alert">
          {error}
        </p>
      )}

      <div className="sticky-action">
        {!complete && <p className="note">Wähle noch Kategorie und mindestens eine Farbe.</p>}
        <button
          type="submit"
          className="button button--primary"
          disabled={!complete || saving || processing}
        >
          {saving ? 'Wird gespeichert …' : processing ? 'Foto wird verarbeitet …' : 'Speichern'}
        </button>
      </div>
    </form>
  );
}
