import { COLOR_BY_ID } from '../domain/config.ts';
import type { ColorId } from '../domain/model.ts';

/** Kleine Farbpunkte für die Farben eines Teils. */
export function ColorDots({ colors }: { colors: readonly ColorId[] }) {
  return (
    <span className="dots">
      {colors.map((id) => (
        <span
          key={id}
          className="dot"
          style={{ backgroundColor: COLOR_BY_ID[id].hex }}
          title={COLOR_BY_ID[id].label}
          role="img"
          aria-label={COLOR_BY_ID[id].label}
        />
      ))}
    </span>
  );
}
