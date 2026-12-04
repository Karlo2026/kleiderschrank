// Erkennt, ob ein Bild schon freigestellt ist (z. B. ein aus der Fotos-App eingefügtes Motiv).
import { TRANSPARENT_PIXEL_SHARE } from './config.ts';
import type { Pixels } from './model.ts';

/** Ist ein nennenswerter Teil des Bildes durchsichtig? Dann ist der Hintergrund schon entfernt. */
export function hasTransparentBackground({ data }: Pixels): boolean {
  const total = Math.floor(data.length / 4);
  if (total === 0) {
    return false;
  }
  let transparent = 0;
  for (let index = 3; index < data.length; index += 4) {
    if ((data[index] ?? 255) < 255) {
      transparent += 1;
    }
  }
  return transparent / total >= TRANSPARENT_PIXEL_SHARE;
}
