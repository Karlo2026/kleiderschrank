import { useState } from 'react';
import { COLOR_BY_ID, COLORS, MAX_COLORS_PER_GARMENT } from '../domain/config.ts';
import type { ColorId } from '../domain/model.ts';

interface ColorChipsProps {
  selected: readonly ColorId[];
  /** Anteile der vorgeschlagenen Farben in Prozent; fehlt eine Farbe, wurde sie selbst gewählt. */
  shares: ReadonlyMap<ColorId, number>;
  onChange: (colors: ColorId[]) => void;
}

/**
 * Die gewählten Farben als Chips (mit Anteil, wenn erkannt). Antippen wählt ab, „+“ öffnet die
 * Palette zum Hinzufügen. Solange nichts gewählt ist, steht die Palette gleich offen.
 */
export function ColorChips({ selected, shares, onChange }: ColorChipsProps) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const full = selected.length >= MAX_COLORS_PER_GARMENT;
  const showPalette = (paletteOpen || selected.length === 0) && !full;

  return (
    <div>
      <div className="chips" role="group" aria-label="Gewählte Farben">
        {selected.map((id) => {
          const share = shares.get(id);
          const label = COLOR_BY_ID[id].label;
          return (
            <button
              key={id}
              type="button"
              className="chip chip--color"
              aria-pressed="true"
              aria-label={`${label} abwählen`}
              onClick={() => {
                onChange(selected.filter((candidate) => candidate !== id));
              }}
            >
              <span className="chip__dot" style={{ backgroundColor: COLOR_BY_ID[id].hex }} />
              {label}
              {share !== undefined && ` ${String(share)} %`}
            </button>
          );
        })}
        {!full && selected.length > 0 && (
          <button
            type="button"
            className="chip"
            aria-expanded={paletteOpen}
            aria-label="Farbe hinzufügen"
            onClick={() => {
              setPaletteOpen((open) => !open);
            }}
          >
            +
          </button>
        )}
      </div>
      {showPalette && (
        <div className="swatches">
          {COLORS.filter((color) => !selected.includes(color.id)).map((color) => (
            <button
              key={color.id}
              type="button"
              className="swatch"
              aria-pressed="false"
              onClick={() => {
                onChange([...selected, color.id]);
                setPaletteOpen(false);
              }}
            >
              <span className="swatch__color" style={{ backgroundColor: color.hex }} />
              <span className="swatch__label">{color.label}</span>
            </button>
          ))}
        </div>
      )}
      {full && (
        <p className="note">
          Höchstens {String(MAX_COLORS_PER_GARMENT)} Farben. Tippe eine an, um sie abzuwählen.
        </p>
      )}
    </div>
  );
}
