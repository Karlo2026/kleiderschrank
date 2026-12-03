// Alle festen Listen und Grenzwerte der App. Jede Zahl und jede Liste steht nur hier.

/** Name der IndexedDB. Eigener Name, weil alle GitHub-Pages-Projekte unter einer Adresse laufen. */
export const DB_NAME = 'kleiderschrank';

export const CATEGORIES = [
  { id: 'top', label: 'Oberteil' },
  { id: 'bottom', label: 'Unterteil' },
  { id: 'shoes', label: 'Schuhe' },
  // Jacke oder Pullover darüber; im Outfit optional.
  { id: 'outerwear', label: 'Überzieher' },
] as const;

/** Die Farbpalette. Neutrale Farben passen zu allem (siehe Outfit-Bewertung). */
export const COLORS = [
  { id: 'black', label: 'Schwarz', neutral: true, hex: '#1f2124' },
  { id: 'white', label: 'Weiß', neutral: true, hex: '#fafaf7' },
  { id: 'gray', label: 'Grau', neutral: true, hex: '#9a9da1' },
  { id: 'navy', label: 'Navy', neutral: true, hex: '#1f2f54' },
  { id: 'beige', label: 'Beige', neutral: true, hex: '#d8c7a6' },
  { id: 'brown', label: 'Braun', neutral: true, hex: '#6b4a32' },
  { id: 'denim', label: 'Jeansblau', neutral: true, hex: '#4a6b94' },
  { id: 'red', label: 'Rot', neutral: false, hex: '#c0352f' },
  { id: 'burgundy', label: 'Bordeaux', neutral: false, hex: '#6d1f30' },
  { id: 'orange', label: 'Orange', neutral: false, hex: '#e0782b' },
  { id: 'yellow', label: 'Gelb', neutral: false, hex: '#e8c53a' },
  { id: 'green', label: 'Grün', neutral: false, hex: '#3f8a52' },
  { id: 'olive', label: 'Oliv', neutral: false, hex: '#6b6f2f' },
  { id: 'blue', label: 'Blau', neutral: false, hex: '#2f63c2' },
  { id: 'lightblue', label: 'Hellblau', neutral: false, hex: '#8fb8e3' },
  { id: 'purple', label: 'Lila', neutral: false, hex: '#7a4aa0' },
  { id: 'pink', label: 'Rosa', neutral: false, hex: '#e79bb4' },
] as const;

export const WARMTH_LEVELS = [
  { id: 'light', label: 'Leicht' },
  { id: 'medium', label: 'Mittel' },
  { id: 'warm', label: 'Warm' },
] as const;

/** Formalität von 1 (sehr leger) bis 5 (sehr festlich). */
export const FORMALITY_LEVELS = [1, 2, 3, 4, 5] as const;
export const DEFAULT_FORMALITY = 2 as const satisfies (typeof FORMALITY_LEVELS)[number];

/** Woher ein Trage-Eintrag stammt: aus einem Vorschlag oder selbst zusammengestellt. */
export const WEAR_SOURCES = ['suggestion', 'manual'] as const;

/** Kurze Beschreibung jeder Formalitätsstufe für die Auswahl. */
export const FORMALITY_LABELS: Record<(typeof FORMALITY_LEVELS)[number], string> = {
  1: 'Sehr leger',
  2: 'Leger',
  3: 'Gepflegt',
  4: 'Schick',
  5: 'Festlich',
};

function indexById<T extends { id: string }>(list: readonly T[]): Record<T['id'], T> {
  return Object.fromEntries(list.map((item) => [item.id, item])) as Record<T['id'], T>;
}

export const CATEGORY_BY_ID = indexById(CATEGORIES);
export const COLOR_BY_ID = indexById(COLORS);
export const WARMTH_BY_ID = indexById(WARMTH_LEVELS);

export const MAX_COLORS_PER_GARMENT = 3;
export const MAX_NAME_LENGTH = 60;
export const MAX_NOTES_LENGTH = 500;
export const MAX_GARMENTS_PER_WEAR_ENTRY = 10;

// Bilder: Fotos werden auf diese Größen verkleinert und als JPEG neu kodiert.
export const THUMB_MAX_EDGE = 400;
export const FULL_MAX_EDGE = 1200;
export const JPEG_QUALITY = 0.82;
/** Hintergrund, auf den Bilder mit Transparenz gesetzt werden. */
export const IMAGE_BACKGROUND = '#ece8de';
/** Größte erlaubte Bilddatei (auch sehr große Fotos mit 48 Megapixel liegen darunter). */
export const MAX_IMAGE_FILE_BYTES = 40 * 1024 * 1024;
