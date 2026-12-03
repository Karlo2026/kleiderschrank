// Reine Hilfen rund um ein Kleidungsstück: Angaben als Eingabe, Anzeigename.
import { CATEGORY_BY_ID, COLOR_BY_ID } from './config.ts';
import type { Garment, GarmentInput } from './model.ts';

/** Die änderbaren Angaben eines Teils (ohne Kennung und Erstellzeitpunkt). */
export function garmentToInput(garment: Garment): GarmentInput {
  const input: GarmentInput = {
    category: garment.category,
    colors: [...garment.colors],
    formality: garment.formality,
    warmth: garment.warmth,
    favorite: garment.favorite,
  };
  if (garment.name !== undefined) {
    input.name = garment.name;
  }
  if (garment.notes !== undefined) {
    input.notes = garment.notes;
  }
  return input;
}

/** Name des Teils, sonst Kategorie und Farben, z. B. „Oberteil, Navy und Weiß“. */
export function garmentTitle(garment: Garment): string {
  if (garment.name !== undefined) {
    return garment.name;
  }
  const colors = garment.colors.map((id) => COLOR_BY_ID[id].label);
  const last = colors.pop();
  const colorText = colors.length > 0 ? `${colors.join(', ')} und ${last ?? ''}` : (last ?? '');
  return `${CATEGORY_BY_ID[garment.category].label}, ${colorText}`;
}
