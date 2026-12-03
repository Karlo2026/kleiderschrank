// Handgeschriebene Prüfungen für alles, was von außen kommt (Eingaben, Datenbank, später Backup).
// Strenge Regeln: jedes Feld wird geprüft, unbekannte Felder werden abgelehnt.
import {
  CATEGORIES,
  COLORS,
  FORMALITY_LEVELS,
  MAX_COLORS_PER_GARMENT,
  MAX_IMAGE_FILE_BYTES,
  MAX_GARMENTS_PER_WEAR_ENTRY,
  MAX_NAME_LENGTH,
  MAX_OCCASION_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  WARMTH_LEVELS,
  WEAR_SOURCES,
} from './config.ts';
import type {
  Garment,
  GarmentImage,
  GarmentImages,
  GarmentInput,
  Occasion,
  OccasionInput,
  WearEntry,
  WearEntryInput,
} from './model.ts';

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** Intern: ein Prüfer wirft das, die Hüllfunktionen machen daraus ein `Result`. */
class Invalid extends Error {}

type Fields = Readonly<Record<string, unknown>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/;

const CATEGORY_IDS = CATEGORIES.map((category) => category.id);
const COLOR_IDS = COLORS.map((color) => color.id);
const WARMTH_IDS = WARMTH_LEVELS.map((level) => level.id);

function attempt<T>(what: string, run: () => T): Result<T> {
  try {
    return { ok: true, value: run() };
  } catch (error) {
    if (error instanceof Invalid) {
      return { ok: false, error: `${what}: ${error.message}` };
    }
    throw error;
  }
}

function record(value: unknown, allowed: readonly string[]): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Invalid('Das ist kein Objekt.');
  }
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      throw new Invalid(`Unbekanntes Feld „${key}“.`);
    }
  }
  return value as Fields;
}

function pick<T extends string | number>(value: unknown, allowed: readonly T[], key: string): T {
  const found = allowed.find((candidate) => candidate === value);
  if (found === undefined) {
    throw new Invalid(`Ungültiger Wert für „${key}“.`);
  }
  return found;
}

function text(fields: Fields, key: string, maxLength: number): string {
  const value = fields[key];
  if (typeof value !== 'string' || value.trim() === '' || value.length > maxLength) {
    throw new Invalid(`„${key}“ muss ein Text mit 1 bis ${String(maxLength)} Zeichen sein.`);
  }
  return value;
}

function optionalText(fields: Fields, key: string, maxLength: number): string | undefined {
  return fields[key] === undefined ? undefined : text(fields, key, maxLength);
}

function flag(fields: Fields, key: string): boolean {
  const value = fields[key];
  if (typeof value !== 'boolean') {
    throw new Invalid(`„${key}“ muss wahr oder falsch sein.`);
  }
  return value;
}

function uuid(value: unknown, key: string): string {
  if (typeof value !== 'string' || !UUID.test(value)) {
    throw new Invalid(`„${key}“ ist keine gültige Kennung.`);
  }
  return value;
}

/** Prüft `JJJJ-MM-TT` am Anfang eines Textes auf ein Datum, das es im Kalender gibt. */
function isCalendarDate(value: string): boolean {
  const match = DATE_PREFIX.exec(value);
  if (!match) {
    return false;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function timestamp(fields: Fields, key: string): string {
  const value = fields[key];
  if (
    typeof value !== 'string' ||
    !TIMESTAMP.test(value) ||
    !isCalendarDate(value) ||
    Number.isNaN(Date.parse(value))
  ) {
    throw new Invalid(`„${key}“ ist kein gültiger Zeitpunkt.`);
  }
  return value;
}

function localDate(fields: Fields, key: string): string {
  const value = fields[key];
  if (typeof value !== 'string' || !LOCAL_DATE.test(value) || !isCalendarDate(value)) {
    throw new Invalid(`„${key}“ ist kein gültiges Datum (JJJJ-MM-TT).`);
  }
  return value;
}

/** Eine Liste ohne doppelte Einträge, deren Länge zwischen 1 und `max` liegt. */
function uniqueList<T>(fields: Fields, key: string, max: number, read: (item: unknown) => T): T[] {
  const value = fields[key];
  if (!Array.isArray(value) || value.length < 1 || value.length > max) {
    throw new Invalid(`„${key}“ braucht 1 bis ${String(max)} Einträge.`);
  }
  const items = (value as unknown[]).map(read);
  if (new Set(items).size !== items.length) {
    throw new Invalid(`„${key}“ enthält einen Eintrag doppelt.`);
  }
  return items;
}

function jpeg(fields: Fields, key: string): Blob {
  const value = fields[key];
  if (!(value instanceof Blob) || value.type !== 'image/jpeg' || value.size === 0) {
    throw new Invalid(`„${key}“ muss ein nicht leeres JPEG-Bild sein.`);
  }
  return value;
}

const GARMENT_INPUT_KEYS = [
  'category',
  'colors',
  'formality',
  'warmth',
  'favorite',
  'name',
  'notes',
] as const;

function readGarmentInput(fields: Fields): GarmentInput {
  const input: GarmentInput = {
    category: pick(fields['category'], CATEGORY_IDS, 'category'),
    colors: uniqueList(fields, 'colors', MAX_COLORS_PER_GARMENT, (item) =>
      pick(item, COLOR_IDS, 'colors'),
    ),
    formality: pick(fields['formality'], FORMALITY_LEVELS, 'formality'),
    warmth: pick(fields['warmth'], WARMTH_IDS, 'warmth'),
    favorite: flag(fields, 'favorite'),
  };
  const name = optionalText(fields, 'name', MAX_NAME_LENGTH);
  const notes = optionalText(fields, 'notes', MAX_NOTES_LENGTH);
  if (name !== undefined) {
    input.name = name;
  }
  if (notes !== undefined) {
    input.notes = notes;
  }
  return input;
}

export function validateGarmentInput(value: unknown): Result<GarmentInput> {
  return attempt('Kleidungsstück', () => readGarmentInput(record(value, GARMENT_INPUT_KEYS)));
}

export function validateGarment(value: unknown): Result<Garment> {
  return attempt('Kleidungsstück', () => {
    const fields = record(value, [...GARMENT_INPUT_KEYS, 'id', 'createdAt']);
    return {
      ...readGarmentInput(fields),
      id: uuid(fields['id'], 'id'),
      createdAt: timestamp(fields, 'createdAt'),
    };
  });
}

export function validateGarmentImages(value: unknown): Result<GarmentImages> {
  return attempt('Bilder', () => {
    const fields = record(value, ['thumb', 'full']);
    return { thumb: jpeg(fields, 'thumb'), full: jpeg(fields, 'full') };
  });
}

export function validateGarmentImage(value: unknown): Result<GarmentImage> {
  return attempt('Bilder', () => {
    const fields = record(value, ['garmentId', 'thumb', 'full']);
    return {
      garmentId: uuid(fields['garmentId'], 'garmentId'),
      thumb: jpeg(fields, 'thumb'),
      full: jpeg(fields, 'full'),
    };
  });
}

const WEAR_ENTRY_INPUT_KEYS = ['date', 'garmentIds', 'source'] as const;

function readWearEntryInput(fields: Fields): WearEntryInput {
  return {
    date: localDate(fields, 'date'),
    garmentIds: uniqueList(fields, 'garmentIds', MAX_GARMENTS_PER_WEAR_ENTRY, (item) =>
      uuid(item, 'garmentIds'),
    ),
    source: pick(fields['source'], WEAR_SOURCES, 'source'),
  };
}

export function validateWearEntryInput(value: unknown): Result<WearEntryInput> {
  return attempt('Trage-Eintrag', () => readWearEntryInput(record(value, WEAR_ENTRY_INPUT_KEYS)));
}

export function validateWearEntry(value: unknown): Result<WearEntry> {
  return attempt('Trage-Eintrag', () => {
    const fields = record(value, [...WEAR_ENTRY_INPUT_KEYS, 'id', 'createdAt']);
    return {
      ...readWearEntryInput(fields),
      id: uuid(fields['id'], 'id'),
      createdAt: timestamp(fields, 'createdAt'),
    };
  });
}

const OCCASION_INPUT_KEYS = ['name', 'min', 'max'] as const;

function readOccasionInput(fields: Fields): OccasionInput {
  const input: OccasionInput = {
    name: text(fields, 'name', MAX_OCCASION_NAME_LENGTH),
    min: pick(fields['min'], FORMALITY_LEVELS, 'min'),
    max: pick(fields['max'], FORMALITY_LEVELS, 'max'),
  };
  if (input.min > input.max) {
    throw new Invalid('„min“ darf nicht größer sein als „max“.');
  }
  return input;
}

export function validateOccasionInput(value: unknown): Result<OccasionInput> {
  return attempt('Anlass', () => readOccasionInput(record(value, OCCASION_INPUT_KEYS)));
}

export function validateOccasion(value: unknown): Result<Occasion> {
  return attempt('Anlass', () => {
    const fields = record(value, [...OCCASION_INPUT_KEYS, 'id']);
    return { ...readOccasionInput(fields), id: uuid(fields['id'], 'id') };
  });
}

/** Prüft eine ausgewählte Datei, bevor sie als Bild gelesen wird. Die Meldung ist für Menschen. */
export function validateImageFile(file: { type: string; size: number }): Result<true> {
  if (!file.type.startsWith('image/')) {
    return { ok: false, error: 'Das ist keine Bilddatei.' };
  }
  if (file.size === 0) {
    return { ok: false, error: 'Die Bilddatei ist leer.' };
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    const megabytes = Math.round(MAX_IMAGE_FILE_BYTES / (1024 * 1024));
    return { ok: false, error: `Das Bild ist zu groß (höchstens ${String(megabytes)} MB).` };
  }
  return { ok: true, value: true };
}
