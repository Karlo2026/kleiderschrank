// Alle festen Listen und Grenzwerte der App. Jede Zahl und jede Liste steht nur hier.

/** Name der IndexedDB. Eigener Name, weil alle GitHub-Pages-Projekte unter einer Adresse laufen. */
export const DB_NAME = 'kleiderschrank';

export const CATEGORIES = [
  { id: 'top', label: 'Oberteil', plural: 'Oberteile' },
  { id: 'bottom', label: 'Unterteil', plural: 'Unterteile' },
  { id: 'shoes', label: 'Schuhe', plural: 'Schuhe' },
  // Jacke oder Pullover darüber; im Outfit optional.
  { id: 'outerwear', label: 'Überzieher', plural: 'Überzieher' },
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
export const WEAR_SOURCE_LABELS: Record<(typeof WEAR_SOURCES)[number], string> = {
  suggestion: 'Vorschlag',
  manual: 'Selbst zusammengestellt',
};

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

// Anlässe und Temperatur

export const MAX_OCCASION_NAME_LENGTH = 30;

/** Anlässe, die es beim ersten Start gibt. Der Formalitätsbereich reicht von `min` bis `max`. */
export const DEFAULT_OCCASIONS = [
  { name: 'Freizeit', min: 1, max: 3 },
  { name: 'Arbeit', min: 2, max: 4 },
  { name: 'Feiern', min: 3, max: 5 },
] as const;

export const TEMPERATURES = [
  { id: 'warm', label: 'Warm', weather: 'warmem Wetter' },
  { id: 'mild', label: 'Mild', weather: 'mildem Wetter' },
  { id: 'cold', label: 'Kalt', weather: 'kaltem Wetter' },
] as const;

export const TEMPERATURE_BY_ID = indexById(TEMPERATURES);

/** Vorgabe der Temperatur je Monat (Januar bis Dezember). */
export const TEMPERATURE_BY_MONTH = [
  'cold',
  'cold',
  'mild',
  'mild',
  'mild',
  'warm',
  'warm',
  'warm',
  'mild',
  'mild',
  'cold',
  'cold',
] as const satisfies readonly (typeof TEMPERATURES)[number]['id'][];

// Outfit-Engine

/** So viele Vorschläge liefert die Engine. */
export const OUTFIT_COUNT = 3;
/** Ein weiterer Vorschlag darf höchstens so viele Teile mit einem früheren teilen. */
export const MAX_SHARED_GARMENTS = 1;
/** Mehr bunte Farben als das kosten Punkte. Neutrale Farben zählen nicht. */
export const MAX_CHROMATIC_COLORS = 2;
/** Dieselbe Kombination aus Oberteil, Unterteil und Schuhen in so vielen letzten Tagen gilt als Wiederholung. */
export const REPEAT_WINDOW_DAYS = 14;
/** Ein Teil, das vor so vielen Tagen getragen wurde (gestern, vorgestern), bekommt einen leichten Abzug. */
export const RECENT_WORN_DAYS = [1, 2] as const;

/** Gewichte der Bewertung. Alle Teilwerte werden mit diesen Zahlen multipliziert und addiert. */
export const OUTFIT_WEIGHTS = {
  /** Pluspunkte, wenn höchstens `MAX_CHROMATIC_COLORS` bunte Farben vorkommen. */
  colorHarmony: 1,
  /** Abzug je bunter Farbe über dem Limit. */
  extraColorPenalty: 2,
  /** Pluspunkte, wenn die Formalitäten höchstens 1 auseinander liegen. */
  coherence: 1,
  /** Pluspunkte je Lieblingsteil. */
  favorite: 0.4,
  /** Faktor auf `log(1 + Tage seit zuletzt getragen)` je Teil. */
  forgetting: 1,
  /** Starker Abzug für eine Kombination, die erst vor Kurzem getragen wurde. */
  repeatPenalty: 10,
  /** Leichter Abzug je Teil, das gestern oder vorgestern getragen wurde. */
  recentWornPenalty: 0.8,
  /** Kleiner Zufallsanteil je Teil aus dem Seed: entscheidet bei Gleichstand und sorgt für Abwechslung. */
  jitter: 0.35,
} as const;

// Backup

/** Version des Backup-Formats in `data.json`. Ein Backup mit anderer Version wird abgelehnt. */
export const BACKUP_SCHEMA_VERSION = 1;
/** Nach so vielen Tagen ohne Backup erinnert die App. */
export const BACKUP_REMINDER_DAYS = 30;
/** Grenzen gegen ZIP-Bomben und kaputte Dateien beim Einlesen. */
export const BACKUP_MAX_GARMENTS = 2000;
/** Jedes Teil hat höchstens zwei Bilddateien, dazu kommt `data.json`. */
export const BACKUP_MAX_FILES = 2 * BACKUP_MAX_GARMENTS + 1;
export const BACKUP_MAX_ZIP_BYTES = 300 * 1024 * 1024;
export const BACKUP_MAX_UNPACKED_BYTES = 500 * 1024 * 1024;
export const BACKUP_MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const BACKUP_MAX_DATA_BYTES = 20 * 1024 * 1024;
export const BACKUP_MAX_WEAR_ENTRIES = 100_000;
export const BACKUP_MAX_OCCASIONS = 100;

// Farberkennung

/** Anzahl der Hauptfarben, die k-Means im Bild sucht. */
export const COLOR_CLUSTERS = 4;
/** Höchste Zahl an k-Means-Durchläufen. */
export const COLOR_MAX_ITERATIONS = 12;
/** Fester Startwert, damit die Erkennung für dasselbe Bild immer dasselbe ergibt. */
export const COLOR_DETECTION_SEED = 7;
/** Pixel mit kleinerem Alpha-Wert (0 bis 255) zählen nicht, sie gehören zum entfernten Hintergrund. */
export const COLOR_MIN_ALPHA = 128;
/** Ohne Freistellung zählt nur die Mitte des Bildes: dieser Anteil von Breite und Höhe. */
export const COLOR_CENTER_SHARE = 0.6;
/** Farben mit kleinerem Anteil am Bild werden nicht vorgeschlagen. */
export const COLOR_MIN_SHARE = 0.15;
/** Kantenlänge, auf die ein Bild für die Farberkennung verkleinert wird. */
export const COLOR_SAMPLE_SIZE = 100;

// Freistellen

/** Unterordner der Seite, in dem Modell und WASM des Freistellens liegen (Build und Laufzeit). */
export const BACKGROUND_REMOVAL_FOLDER = 'background-removal';
/**
 * Diese Ressourcen des Datenpakets liefert der Build aus: das kleine (quantisierte) Modell und die
 * WASM-Datei, einmal mit SIMD und einmal ohne für ältere Geräte. Mehrfädige Varianten fehlen, weil
 * GitHub Pages die dafür nötigen Kopfzeilen nicht setzen kann.
 */
export const BACKGROUND_REMOVAL_MODEL = '/models/small';
export const BACKGROUND_REMOVAL_WASM = [
  '/onnxruntime-web/ort-wasm-simd.wasm',
  '/onnxruntime-web/ort-wasm.wasm',
] as const;
/** Name des Caches, in dem der Service Worker diese Dateien nach dem ersten Laden aufbewahrt. */
export const BACKGROUND_REMOVAL_CACHE = 'background-removal';
/** Nach so vielen Sekunden bricht das Freistellen ab, und es geht mit dem Original weiter. */
export const BACKGROUND_REMOVAL_TIMEOUT_SECONDS = 60;
/** Ungefähre Größe des einmaligen Downloads (Modell und WASM) für die Rückfrage, in Megabyte. */
export const BACKGROUND_REMOVAL_DOWNLOAD_MB = 55;
/** Ein Bild gilt als schon freigestellt, wenn mindestens so viele Pixel (Anteil) durchsichtig sind. */
export const TRANSPARENT_PIXEL_SHARE = 0.02;
