import { describe, expect, it } from 'vitest';
import type { GarmentInput, WearEntryInput } from './model.ts';
import {
  looksLikeJpeg,
  validateBackupData,
  validateGarment,
  validateGarmentImage,
  validateGarmentImages,
  validateGarmentInput,
  validateImageFile,
  validateOccasion,
  validateOccasionInput,
  validateWearEntry,
  validateWearEntryInput,
} from './validate.ts';

const ID = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const OTHER_ID = '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const NOW = '2026-12-03T12:00:00.000Z';

const garmentInput: GarmentInput = {
  category: 'top',
  colors: ['navy', 'white'],
  formality: 2,
  warmth: 'medium',
  favorite: false,
};

const wearInput: WearEntryInput = { date: '2026-12-03', garmentIds: [ID], source: 'manual' };

function jpeg(size = 10): Blob {
  return new Blob([new Uint8Array(size)], { type: 'image/jpeg' });
}

function errorOf(result: { ok: boolean; error?: string }): string {
  expect(result.ok).toBe(false);
  return result.error ?? '';
}

describe('validateGarmentInput', () => {
  it('nimmt ein gültiges Teil an und lässt Name und Notiz weg, wenn sie fehlen', () => {
    const result = validateGarmentInput(garmentInput);
    expect(result).toEqual({ ok: true, value: garmentInput });
  });

  it('übernimmt Name und Notiz', () => {
    const input = { ...garmentInput, name: 'Lieblingshemd', notes: 'Kragen ist weich' };
    expect(validateGarmentInput(input)).toEqual({ ok: true, value: input });
  });

  it('behandelt undefined bei Name und Notiz wie fehlend', () => {
    const result = validateGarmentInput({ ...garmentInput, name: undefined, notes: undefined });
    expect(result).toEqual({ ok: true, value: garmentInput });
  });

  it('nimmt auch genau drei Farben an', () => {
    expect(validateGarmentInput({ ...garmentInput, colors: ['red', 'blue', 'olive'] }).ok).toBe(
      true,
    );
  });

  it.each([
    ['kein Objekt', 'text'],
    ['null', null],
    ['eine Liste', []],
    ['eine unbekannte Kategorie', { ...garmentInput, category: 'hat' }],
    ['keine Kategorie', { ...garmentInput, category: undefined }],
    ['keine Farbe', { ...garmentInput, colors: [] }],
    ['vier Farben', { ...garmentInput, colors: ['red', 'blue', 'olive', 'pink'] }],
    ['eine doppelte Farbe', { ...garmentInput, colors: ['red', 'red'] }],
    ['eine unbekannte Farbe', { ...garmentInput, colors: ['neon'] }],
    ['Farben als Text', { ...garmentInput, colors: 'red' }],
    ['Formalität 0', { ...garmentInput, formality: 0 }],
    ['Formalität 6', { ...garmentInput, formality: 6 }],
    ['Formalität als Text', { ...garmentInput, formality: '2' }],
    ['eine Kommazahl als Formalität', { ...garmentInput, formality: 2.5 }],
    ['eine unbekannte Wärme', { ...garmentInput, warmth: 'hot' }],
    ['ein Lieblingsfeld als Text', { ...garmentInput, favorite: 'ja' }],
    ['einen leeren Namen', { ...garmentInput, name: '' }],
    ['einen Namen nur aus Leerzeichen', { ...garmentInput, name: '   ' }],
    ['einen zu langen Namen', { ...garmentInput, name: 'a'.repeat(61) }],
    ['einen Namen als Zahl', { ...garmentInput, name: 5 }],
    ['eine zu lange Notiz', { ...garmentInput, notes: 'a'.repeat(501) }],
    ['ein unbekanntes Feld', { ...garmentInput, extra: 1 }],
    ['id und createdAt (die vergibt der Speicher)', { ...garmentInput, id: ID }],
  ])('lehnt ab: %s', (_name, value) => {
    expect(errorOf(validateGarmentInput(value))).toMatch(/^Kleidungsstück: /);
  });

  it('nennt das Feld in der Fehlermeldung', () => {
    expect(errorOf(validateGarmentInput({ ...garmentInput, extra: 1 }))).toContain('„extra“');
    expect(errorOf(validateGarmentInput({ ...garmentInput, warmth: 'x' }))).toContain('„warmth“');
  });
});

describe('validateGarment', () => {
  const garment = { ...garmentInput, id: ID, createdAt: NOW };

  it('nimmt ein gespeichertes Teil an', () => {
    expect(validateGarment(garment)).toEqual({ ok: true, value: garment });
  });

  it('nimmt einen Zeitpunkt ohne Millisekunden an', () => {
    expect(validateGarment({ ...garment, createdAt: '2026-12-03T12:00:00Z' }).ok).toBe(true);
  });

  it.each([
    ['ohne id', { ...garmentInput, createdAt: NOW }],
    ['mit ungültiger id', { ...garment, id: 'abc' }],
    ['mit id als Zahl', { ...garment, id: 7 }],
    ['ohne createdAt', { ...garmentInput, id: ID }],
    ['mit Datum statt Zeitpunkt', { ...garment, createdAt: '2026-12-03' }],
    ['mit der Uhrzeit 25 Uhr', { ...garment, createdAt: '2026-12-03T25:00:00.000Z' }],
    ['mit erfundenem Zeitpunkt', { ...garment, createdAt: '2026-02-30T00:00:00.000Z' }],
    ['mit Zeitpunkt als Zahl', { ...garment, createdAt: 1_700_000_000_000 }],
    ['mit unbekanntem Feld', { ...garment, extra: true }],
    ['mit ungültiger Kategorie', { ...garment, category: 'x' }],
  ])('lehnt ab: %s', (_name, value) => {
    expect(validateGarment(value).ok).toBe(false);
  });
});

describe('validateGarmentImages', () => {
  it('nimmt zwei JPEG-Bilder an', () => {
    const images = { thumb: jpeg(), full: jpeg(20) };
    expect(validateGarmentImages(images)).toEqual({ ok: true, value: images });
  });

  it.each([
    ['ohne Vorschaubild', { full: jpeg() }],
    ['mit leerem Bild', { thumb: jpeg(0), full: jpeg() }],
    ['mit PNG', { thumb: new Blob(['x'], { type: 'image/png' }), full: jpeg() }],
    ['mit Text statt Bild', { thumb: 'bild', full: jpeg() }],
    ['mit unbekanntem Feld', { thumb: jpeg(), full: jpeg(), original: jpeg() }],
  ])('lehnt ab: %s', (_name, value) => {
    expect(errorOf(validateGarmentImages(value))).toMatch(/^Bilder: /);
  });
});

describe('validateGarmentImage', () => {
  it('nimmt einen gespeicherten Bild-Eintrag an', () => {
    const image = { garmentId: ID, thumb: jpeg(), full: jpeg() };
    expect(validateGarmentImage(image)).toEqual({ ok: true, value: image });
  });

  it('lehnt eine ungültige Teil-Kennung und fehlende Kennung ab', () => {
    expect(validateGarmentImage({ garmentId: 'x', thumb: jpeg(), full: jpeg() }).ok).toBe(false);
    expect(validateGarmentImage({ thumb: jpeg(), full: jpeg() }).ok).toBe(false);
  });
});

describe('validateWearEntryInput', () => {
  it('nimmt einen gültigen Eintrag an', () => {
    expect(validateWearEntryInput(wearInput)).toEqual({ ok: true, value: wearInput });
    const withTwo = { ...wearInput, garmentIds: [ID, OTHER_ID], source: 'suggestion' };
    expect(validateWearEntryInput(withTwo)).toEqual({ ok: true, value: withTwo });
  });

  it('nimmt einen Schalttag an', () => {
    expect(validateWearEntryInput({ ...wearInput, date: '2028-02-29' }).ok).toBe(true);
  });

  it.each([
    ['ein erfundenes Datum', { ...wearInput, date: '2026-02-30' }],
    ['ein Datum mit Uhrzeit', { ...wearInput, date: '2026-12-03T10:00' }],
    ['ein Datum in falscher Schreibweise', { ...wearInput, date: '03.12.2026' }],
    ['den Monat 13', { ...wearInput, date: '2026-13-01' }],
    ['den 29. Februar im Nicht-Schaltjahr', { ...wearInput, date: '2027-02-29' }],
    ['ein Datum als Zahl', { ...wearInput, date: 20261203 }],
    ['keine Teile', { ...wearInput, garmentIds: [] }],
    ['elf Teile', { ...wearInput, garmentIds: Array.from({ length: 11 }, () => ID) }],
    ['ein doppeltes Teil', { ...wearInput, garmentIds: [ID, ID] }],
    ['eine ungültige Teil-Kennung', { ...wearInput, garmentIds: ['abc'] }],
    ['Teile als Text', { ...wearInput, garmentIds: ID }],
    ['eine unbekannte Quelle', { ...wearInput, source: 'auto' }],
    ['ein unbekanntes Feld', { ...wearInput, note: 'x' }],
  ])('lehnt ab: %s', (_name, value) => {
    expect(errorOf(validateWearEntryInput(value))).toMatch(/^Trage-Eintrag: /);
  });
});

describe('validateWearEntry', () => {
  const entry = { ...wearInput, id: OTHER_ID, createdAt: NOW };

  it('nimmt einen gespeicherten Eintrag an', () => {
    expect(validateWearEntry(entry)).toEqual({ ok: true, value: entry });
  });

  it('lehnt fehlende oder ungültige id und createdAt ab', () => {
    expect(validateWearEntry({ ...wearInput, createdAt: NOW }).ok).toBe(false);
    expect(validateWearEntry({ ...entry, id: 'x' }).ok).toBe(false);
    expect(validateWearEntry({ ...entry, createdAt: 'gestern' }).ok).toBe(false);
  });
});

describe('validateImageFile', () => {
  it('nimmt Bilder bis zur Grenze an', () => {
    expect(validateImageFile({ type: 'image/jpeg', size: 5_000_000 }).ok).toBe(true);
    expect(validateImageFile({ type: 'image/heic', size: 40 * 1024 * 1024 }).ok).toBe(true);
  });

  it('lehnt Dateien ohne Bildtyp, leere und zu große Dateien mit klarer Meldung ab', () => {
    expect(validateImageFile({ type: 'application/pdf', size: 10 })).toEqual({
      ok: false,
      error: 'Das ist keine Bilddatei.',
    });
    expect(validateImageFile({ type: '', size: 10 }).ok).toBe(false);
    expect(validateImageFile({ type: 'image/png', size: 0 })).toEqual({
      ok: false,
      error: 'Die Bilddatei ist leer.',
    });
    expect(validateImageFile({ type: 'image/png', size: 40 * 1024 * 1024 + 1 })).toEqual({
      ok: false,
      error: 'Das Bild ist zu groß (höchstens 40 MB).',
    });
  });
});

describe('validateOccasionInput', () => {
  it('nimmt gültige Anlässe an, auch mit gleicher Unter- und Obergrenze', () => {
    expect(validateOccasionInput({ name: 'Arbeit', min: 2, max: 4 })).toEqual({
      ok: true,
      value: { name: 'Arbeit', min: 2, max: 4 },
    });
    expect(validateOccasionInput({ name: 'Sport', min: 1, max: 1 }).ok).toBe(true);
  });

  it.each([
    ['einen leeren Namen', { name: '', min: 1, max: 3 }],
    ['einen zu langen Namen', { name: 'a'.repeat(31), min: 1, max: 3 }],
    ['min größer als max', { name: 'X', min: 4, max: 2 }],
    ['min außerhalb der Stufen', { name: 'X', min: 0, max: 3 }],
    ['max außerhalb der Stufen', { name: 'X', min: 1, max: 6 }],
    ['fehlendes max', { name: 'X', min: 1 }],
    ['ein unbekanntes Feld', { name: 'X', min: 1, max: 3, extra: 1 }],
    ['eine Kennung (die vergibt der Speicher)', { id: ID, name: 'X', min: 1, max: 3 }],
  ])('lehnt ab: %s', (_name, value) => {
    expect(errorOf(validateOccasionInput(value))).toMatch(/^Anlass: /);
  });
});

describe('validateOccasion', () => {
  it('verlangt eine gültige Kennung', () => {
    const occasion = { id: ID, name: 'Arbeit', min: 2, max: 4 };
    expect(validateOccasion(occasion)).toEqual({ ok: true, value: occasion });
    expect(validateOccasion({ ...occasion, id: 'x' }).ok).toBe(false);
    expect(validateOccasion({ name: 'Arbeit', min: 2, max: 4 }).ok).toBe(false);
  });
});

describe('looksLikeJpeg', () => {
  it('erkennt JPEG-Köpfe und lehnt anderes ab', () => {
    expect(looksLikeJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(looksLikeJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
    expect(looksLikeJpeg(new Uint8Array([0xff, 0xd8]))).toBe(false);
    expect(looksLikeJpeg(new Uint8Array())).toBe(false);
  });
});

describe('validateBackupData', () => {
  const garmentRecord = { ...garmentInput, id: ID, createdAt: NOW };
  const entryRecord = { ...wearInput, id: OTHER_ID, createdAt: NOW };
  const OCCASION_ID = '7a7a7a7a-1111-4222-8333-444455556666';
  const occasionRecord = { id: OCCASION_ID, name: 'Arbeit', min: 2, max: 4 };
  const backup = {
    schemaVersion: 1,
    exportedAt: NOW,
    garments: [garmentRecord],
    imageGarmentIds: [ID],
    wearEntries: [entryRecord],
    occasions: [occasionRecord],
    lastOccasionId: OCCASION_ID,
  };

  it('nimmt ein vollständiges Backup an, mit und ohne gemerkten Anlass', () => {
    expect(validateBackupData(backup)).toEqual({ ok: true, value: backup });
    const without = { ...backup, lastOccasionId: undefined };
    expect(validateBackupData(without)).toEqual({ ok: true, value: without });
    expect(
      validateBackupData({ ...backup, garments: [], imageGarmentIds: [], wearEntries: [] }).ok,
    ).toBe(true);
  });

  it('nennt eine neuere Version eigens', () => {
    expect(errorOf(validateBackupData({ ...backup, schemaVersion: 2 }))).toContain(
      'neueren Version',
    );
    expect(errorOf(validateBackupData({ ...backup, schemaVersion: 0 }))).toContain('unbekannt');
    expect(errorOf(validateBackupData({ ...backup, schemaVersion: '1' }))).toContain('unbekannt');
  });

  it.each([
    ['kein Objekt', 'x'],
    ['ein unbekanntes Feld', { ...backup, extra: 1 }],
    ['fehlende Teile', { ...backup, garments: undefined }],
    ['Teile als Text', { ...backup, garments: 'x' }],
    ['ein ungültiges Teil', { ...backup, garments: [{ ...garmentRecord, category: 'x' }] }],
    ['ein Teil mit unbekanntem Feld', { ...backup, garments: [{ ...garmentRecord, extra: 1 }] }],
    [
      'doppelte Teile',
      { ...backup, garments: [garmentRecord, garmentRecord], imageGarmentIds: [] },
    ],
    ['Bilder zu einem unbekannten Teil', { ...backup, imageGarmentIds: [OTHER_ID] }],
    ['doppelte Bilder', { ...backup, imageGarmentIds: [ID, ID] }],
    ['Bilder mit ungültiger Kennung', { ...backup, imageGarmentIds: ['x'] }],
    ['Bilder als Text', { ...backup, imageGarmentIds: 'x' }],
    [
      'einen ungültigen Eintrag',
      { ...backup, wearEntries: [{ ...entryRecord, date: '2026-02-30' }] },
    ],
    ['doppelte Einträge', { ...backup, wearEntries: [entryRecord, entryRecord] }],
    ['keinen Anlass', { ...backup, occasions: [], lastOccasionId: undefined }],
    ['einen ungültigen Anlass', { ...backup, occasions: [{ ...occasionRecord, min: 5, max: 1 }] }],
    ['doppelte Anlässe', { ...backup, occasions: [occasionRecord, occasionRecord] }],
    ['einen unbekannten letzten Anlass', { ...backup, lastOccasionId: OTHER_ID }],
    ['einen ungültigen letzten Anlass', { ...backup, lastOccasionId: 'x' }],
    ['einen ungültigen Zeitpunkt', { ...backup, exportedAt: 'gestern' }],
  ])('lehnt ab: %s', (_name, value) => {
    expect(errorOf(validateBackupData(value))).toMatch(/^Backup: /);
  });

  it('nennt, der wievielte Datensatz falsch ist', () => {
    const second = { ...garmentRecord, id: OTHER_ID, favorite: 'ja' };
    const error = errorOf(
      validateBackupData({ ...backup, garments: [garmentRecord, second], imageGarmentIds: [] }),
    );
    expect(error).toContain('Teil 2');
    expect(error).toContain('favorite');
  });
});
