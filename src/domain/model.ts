// Alle fachlichen Typen der App. Jeder Typ ist genau einmal hier definiert.
// Abgeleitetes („zuletzt getragen“, „Anzahl getragen“, „Tage ungetragen“) wird nie gespeichert.
import type {
  CATEGORIES,
  COLORS,
  FORMALITY_LEVELS,
  WARMTH_LEVELS,
  WEAR_SOURCES,
} from './config.ts';

export type Category = (typeof CATEGORIES)[number]['id'];
export type ColorId = (typeof COLORS)[number]['id'];
export type Warmth = (typeof WARMTH_LEVELS)[number]['id'];
export type Formality = (typeof FORMALITY_LEVELS)[number];
export type WearSource = (typeof WEAR_SOURCES)[number];

/** Ein Kleidungsstück. Zeitpunkte sind ISO-8601-Texte in UTC. */
export interface Garment {
  id: string;
  category: Category;
  /** 1 bis 3 Farben aus der Palette. */
  colors: ColorId[];
  formality: Formality;
  warmth: Warmth;
  favorite: boolean;
  name?: string;
  notes?: string;
  createdAt: string;
}

/** Alles, was beim Anlegen oder Ändern eines Teils vorgegeben wird. */
export type GarmentInput = Omit<Garment, 'id' | 'createdAt'>;

/** Die beiden Bildgrößen eines Teils (beide JPEG). */
export interface GarmentImages {
  /** Etwa 400 px, für Listen und Raster. */
  thumb: Blob;
  /** Etwa 1200 px, für die Detailansicht. */
  full: Blob;
}

/** Bilder in einer eigenen Tabelle, damit eine Liste der Teile nie Bilddaten mitlädt. */
export interface GarmentImage extends GarmentImages {
  garmentId: string;
}

/** Ein Tag, an dem Teile getragen wurden. Mehrere Einträge pro Tag sind erlaubt. */
export interface WearEntry {
  id: string;
  /** Lokales Datum als `YYYY-MM-DD`. */
  date: string;
  garmentIds: string[];
  source: WearSource;
  createdAt: string;
}

export type WearEntryInput = Omit<WearEntry, 'id' | 'createdAt'>;
