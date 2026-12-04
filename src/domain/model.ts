// Alle fachlichen Typen der App. Jeder Typ ist genau einmal hier definiert.
// Abgeleitetes („zuletzt getragen“, „Anzahl getragen“, „Tage ungetragen“) wird nie gespeichert.
import type {
  CATEGORIES,
  COLORS,
  FORMALITY_LEVELS,
  TEMPERATURES,
  WARMTH_LEVELS,
  WEAR_SOURCES,
} from './config.ts';

export type Category = (typeof CATEGORIES)[number]['id'];
export type ColorId = (typeof COLORS)[number]['id'];
export type Warmth = (typeof WARMTH_LEVELS)[number]['id'];
export type Formality = (typeof FORMALITY_LEVELS)[number];
export type WearSource = (typeof WEAR_SOURCES)[number];
export type Temperature = (typeof TEMPERATURES)[number]['id'];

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

/** Ein Anlass mit dem Bereich an Formalität, der dazu passt (beide Grenzen gehören dazu). */
export interface Occasion {
  id: string;
  name: string;
  min: Formality;
  max: Formality;
}

export type OccasionInput = Omit<Occasion, 'id'>;

/** Was sich aus den Trage-Einträgen über ein Teil ergibt. Wird berechnet, nie gespeichert. */
export interface WearSummary {
  /** Lokales Datum des letzten Tragens. */
  lastWorn: string | undefined;
  /** Anzahl der Trage-Einträge, in denen das Teil vorkommt. */
  count: number;
  /** Tage seit dem letzten Tragen; für nie getragene Teile seit dem Anlegen. */
  daysUnworn: number;
  neverWorn: boolean;
}

/** Ein Teil mit dem, was die Trage-Einträge über es sagen (für die Statistik). */
export interface GarmentStat {
  garment: Garment;
  summary: WearSummary;
}

/** Ein bewerteter Vorschlag: Oberteil, Unterteil, Schuhe und gegebenenfalls ein Überzieher. */
export interface Outfit {
  /** Oberteil, Unterteil, Schuhe und gegebenenfalls Überzieher, mit Angaben zum Tragen. */
  parts: GarmentStat[];
  score: number;
}

/** Alles, was die Engine für Vorschläge braucht – auch das heutige Datum und den Seed. */
export interface OutfitRequest {
  garments: readonly Garment[];
  wearEntries: readonly WearEntry[];
  occasion: Occasion;
  temperature: Temperature;
  /** Heutiges lokales Datum `YYYY-MM-DD`. */
  today: string;
  seed: number;
}

/** Die Vorschläge und, falls es weniger als gewünscht gibt, was fehlt. */
export interface Suggestions {
  outfits: Outfit[];
  problems: string[];
}

/** Der Inhalt von `data.json` in einem Backup. Die Bilder liegen als eigene Dateien im ZIP. */
export interface BackupData {
  schemaVersion: number;
  /** Zeitpunkt des Exports (ISO-8601, UTC). */
  exportedAt: string;
  garments: Garment[];
  /** Kennungen der Teile, zu denen es Bilder im ZIP gibt. */
  imageGarmentIds: string[];
  wearEntries: WearEntry[];
  occasions: Occasion[];
  /** Der zuletzt gewählte Anlass, falls einer gemerkt war. */
  lastOccasionId?: string;
}

/** Warum die App an ein Backup erinnert. */
export interface BackupReminder {
  /** `never`: noch nie gesichert; `old`: das letzte Backup ist zu alt. */
  kind: 'never' | 'old';
  /** Tage seit dem letzten Backup, bei `never` seit dem ältesten Teil. */
  days: number;
}

/** RGBA-Pixel eines Bildes, vier Werte je Pixel (rot, grün, blau, Alpha), Zeile für Zeile. */
export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Eine erkannte Farbe mit ihrem Anteil (0 bis 1) an den gezählten Pixeln. */
export interface ColorShare {
  colorId: ColorId;
  share: number;
}
