import 'fake-indexeddb/auto';
import { strToU8, zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backupImagePath } from '../domain/backup.ts';
import { BACKUP_MAX_FILES, BACKUP_MAX_ZIP_BYTES } from '../domain/config.ts';
import { countData, exportBackup, readBackup, restoreBackup } from './backup.ts';
import { db } from './db.ts';
import { StorageError } from './errors.ts';
import { createGarment, listGarments } from './garments.ts';
import { getGarmentImages } from './images.ts';
import { createOccasion, listOccasions, updateOccasion } from './occasions.ts';
import {
  getLastBackupAt,
  getLastOccasionId,
  setLastBackupAt,
  setLastOccasionId,
} from './settings.ts';
import { jpeg, jpegBytes, resetDatabase, shirt } from './testData.ts';
import { createWearEntry, listWearEntries } from './wearEntries.ts';
import { unzipLimited, zipFiles } from './zip.ts';

beforeEach(resetDatabase);
afterEach(() => {
  vi.restoreAllMocks();
});

const UUID_A = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';

/** Alles, was die App gespeichert hat, in vergleichbarer Form (Bilder als Bytes). */
async function snapshot() {
  const garments = await listGarments();
  const images = await Promise.all(
    garments.map(async (garment) => {
      const stored = await getGarmentImages(garment.id);
      return stored
        ? {
            id: garment.id,
            thumb: [...new Uint8Array(await stored.thumb.arrayBuffer())],
            thumbType: stored.thumb.type,
            full: [...new Uint8Array(await stored.full.arrayBuffer())],
            fullType: stored.full.type,
          }
        : { id: garment.id };
    }),
  );
  return {
    garments,
    images,
    wearEntries: await listWearEntries(),
    occasions: await listOccasions(),
    lastOccasionId: await getLastOccasionId(),
  };
}

/** Füllt die App mit Teilen (mit und ohne Bilder), Einträgen, einem eigenen Anlass und gemerkter Auswahl. */
async function fillWardrobe() {
  const a = await createGarment(
    { ...shirt, colors: ['navy', 'white'], name: 'Hemd', notes: 'weich', favorite: true },
    { thumb: jpeg(11, 1), full: jpeg(22, 2) },
  );
  const b = await createGarment({ ...shirt, category: 'shoes', colors: ['brown'], warmth: 'warm' });
  const c = await createGarment(
    { ...shirt, category: 'bottom', colors: ['denim'], formality: 4 },
    { thumb: jpeg(5, 7), full: jpeg(6, 9) },
  );
  await createWearEntry({ date: '2026-12-01', garmentIds: [a.id, b.id], source: 'suggestion' });
  await createWearEntry({ date: '2026-12-01', garmentIds: [c.id], source: 'manual' });
  const [first] = await listOccasions();
  if (!first) {
    throw new Error('Vorgabe-Anlass fehlt');
  }
  await updateOccasion(first.id, { name: 'Daheim', min: 1, max: 2 });
  const sport = await createOccasion({ name: 'Sport', min: 1, max: 1 });
  await setLastOccasionId(sport.id);
}

async function expectRejected(promise: Promise<unknown>, part: string): Promise<void> {
  const error = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(StorageError);
  expect((error as StorageError).kind).toBe('invalid-data');
  expect((error as StorageError).message).toContain(part);
}

function backupFile(files: Record<string, Uint8Array>): Blob {
  return new Blob([new Uint8Array(zipFiles(files))], { type: 'application/zip' });
}

/** Ein gültiges `data.json` mit den gewünschten Änderungen. */
async function dataJson(patch: Record<string, unknown> = {}): Promise<Uint8Array> {
  const blob = await exportBackup();
  const files = unzipLimited(new Uint8Array(await blob.arrayBuffer()), {
    maxFiles: 100,
    maxTotalBytes: 10_000_000,
    limitFor: () => 10_000_000,
  });
  const parsed: unknown = JSON.parse(new TextDecoder().decode(files.get('data.json')));
  return strToU8(JSON.stringify({ ...(parsed as object), ...patch }));
}

describe('Export und Import', () => {
  it('Export → alles löschen → Import ergibt exakt denselben Stand', async () => {
    await fillWardrobe();
    const before = await snapshot();
    expect(before.garments).toHaveLength(3);
    expect(before.images.filter((image) => 'thumb' in image)).toHaveLength(2);
    const backup = await exportBackup();

    await resetDatabase();
    await db.delete();
    await db.open();
    expect((await snapshot()).garments).toEqual([]);
    expect(await snapshot()).not.toEqual(before);

    await restoreBackup(await readBackup(backup));
    expect(await snapshot()).toEqual(before);
  });

  it('ersetzt vorhandene andere Daten vollständig', async () => {
    await fillWardrobe();
    const before = await snapshot();
    const backup = await exportBackup();

    await createGarment({ ...shirt, name: 'Neu' }, { thumb: jpeg(3), full: jpeg(4) });
    await createWearEntry({
      date: '2026-12-02',
      garmentIds: [(await listGarments())[0]?.id ?? ''],
      source: 'manual',
    });
    await db.occasions.clear();
    await setLastOccasionId('nicht-mehr-da');

    await restoreBackup(await readBackup(backup));
    expect(await snapshot()).toEqual(before);
    expect(await db.images.count()).toBe(2);
  });

  it('klappt auch bei leerem Schrank', async () => {
    const before = await snapshot();
    await resetDatabase();
    await restoreBackup(await readBackup(await exportBackup()));
    expect(await snapshot()).toEqual({ ...before, occasions: await listOccasions() });
    expect((await listOccasions()).map((occasion) => occasion.name)).toEqual([
      'Freizeit',
      'Arbeit',
      'Feiern',
    ]);
  });

  it('lässt Einträge mit inzwischen gelöschten Teilen unberührt', async () => {
    await fillWardrobe();
    const [first] = await listGarments();
    await db.garments.delete(first?.id ?? '');
    await db.images.delete(first?.id ?? '');
    const before = await snapshot();
    expect(before.wearEntries.some((entry) => entry.garmentIds.includes(first?.id ?? ''))).toBe(
      true,
    );
    const backup = await exportBackup();
    await resetDatabase();
    await restoreBackup(await readBackup(backup));
    expect(await snapshot()).toEqual(before);
  });

  it('lässt einen gemerkten Anlass weg, den es nicht mehr gibt, statt das Backup unlesbar zu machen', async () => {
    await fillWardrobe();
    await setLastOccasionId(UUID_A);
    const parsed = await readBackup(await exportBackup());
    expect(parsed.data.lastOccasionId).toBeUndefined();
  });

  it('schreibt keine rein lokalen Angaben ins Backup', async () => {
    await fillWardrobe();
    await setLastBackupAt('2026-11-01T12:00:00.000Z');
    const text = new TextDecoder().decode(await dataJson());
    expect(Object.keys(JSON.parse(text) as object).sort()).toEqual([
      'exportedAt',
      'garments',
      'imageGarmentIds',
      'lastOccasionId',
      'occasions',
      'schemaVersion',
      'wearEntries',
    ]);
    expect(text).not.toContain('lastBackupAt');
  });

  it('nennt die Anzahlen der gespeicherten Daten', async () => {
    await fillWardrobe();
    expect(await countData()).toEqual({ garments: 3, wearEntries: 2, occasions: 4 });
  });
});

describe('Datum des letzten Backups', () => {
  it('wird beim Einspielen auf das Datum des Backups gesetzt, wenn dieses neuer ist', async () => {
    await fillWardrobe();
    const parsed = await readBackup(await exportBackup());
    await setLastBackupAt('2020-01-01T00:00:00.000Z');
    await restoreBackup(parsed);
    expect(await getLastBackupAt()).toBe(parsed.data.exportedAt);
  });

  it('bleibt, wenn es schon neuer ist', async () => {
    const parsed = await readBackup(await exportBackup());
    await setLastBackupAt('2999-01-01T00:00:00.000Z');
    await restoreBackup(parsed);
    expect(await getLastBackupAt()).toBe('2999-01-01T00:00:00.000Z');
  });
});

describe('Alles oder nichts', () => {
  it('lässt bei einem Fehler mitten im Einspielen den alten Stand vollständig erhalten', async () => {
    await fillWardrobe();
    const backup = await exportBackup();
    await createGarment({ ...shirt, name: 'Danach' }, { thumb: jpeg(8, 5), full: jpeg(9, 5) });
    const before = await snapshot();

    for (const table of ['garments', 'images', 'wearEntries', 'occasions'] as const) {
      const spy = vi.spyOn(db[table], 'bulkAdd').mockRejectedValue(new Error('kaputt'));
      await expect(restoreBackup(await readBackup(backup))).rejects.toThrow();
      spy.mockRestore();
      expect(await snapshot()).toEqual(before);
    }
  });

  it('meldet vollen Speicher verständlich und behält den alten Stand', async () => {
    await fillWardrobe();
    const backup = await exportBackup();
    await createGarment({ ...shirt, name: 'Danach' });
    const before = await snapshot();
    vi.spyOn(db.images, 'bulkAdd').mockRejectedValue(
      new DOMException('voll', 'QuotaExceededError'),
    );
    const error = await restoreBackup(await readBackup(backup)).catch((caught: unknown) => caught);
    expect((error as StorageError).kind).toBe('quota');
    vi.restoreAllMocks();
    expect(await snapshot()).toEqual(before);
  });

  it('verändert beim Lesen eines fehlerhaften Backups nichts', async () => {
    await fillWardrobe();
    const before = await snapshot();
    await expectRejected(readBackup(new Blob(['kein zip'])), 'kein gültiges Backup');
    expect(await snapshot()).toEqual(before);
  });
});

describe('readBackup: Prüfungen', () => {
  const noImages = { imageGarmentIds: [] };

  it('lehnt Dateien ab, die zu groß sind', async () => {
    const huge = { size: BACKUP_MAX_ZIP_BYTES + 1 } as Blob;
    await expectRejected(readBackup(huge), 'zu groß');
  });

  it('lehnt ein ZIP ohne data.json ab', async () => {
    await expectRejected(readBackup(backupFile({})), '„data.json“ fehlt');
  });

  it('lehnt kaputtes JSON und andere Kodierung ab', async () => {
    await expectRejected(
      readBackup(backupFile({ 'data.json': strToU8('{kaputt') })),
      'nicht lesbar',
    );
    await expectRejected(
      readBackup(backupFile({ 'data.json': new Uint8Array([0xff, 0xfe, 0xfd]) })),
      'nicht lesbar',
    );
  });

  it('lehnt eine falsche oder neuere Version und unbekannte Felder ab', async () => {
    await fillWardrobe();
    await expectRejected(
      readBackup(
        backupFile({
          'data.json': await dataJson({ schemaVersion: 2, ...noImages, garments: [] }),
        }),
      ),
      'neueren Version',
    );
    await expectRejected(
      readBackup(
        backupFile({ 'data.json': await dataJson({ extra: true, ...noImages, garments: [] }) }),
      ),
      'Unbekanntes Feld',
    );
  });

  it('lehnt ein ungültiges Feld in einem Teil ab', async () => {
    await fillWardrobe();
    const bad = (await listGarments()).map((garment) => ({ ...garment, colors: ['neon'] }));
    await expectRejected(
      readBackup(backupFile({ 'data.json': await dataJson({ garments: bad, ...noImages }) })),
      'Teil 1',
    );
  });

  it('lehnt fehlende, überzählige und falsch benannte Bilder ab', async () => {
    await fillWardrobe();
    const backup = await exportBackup();
    const files = unzipLimited(new Uint8Array(await backup.arrayBuffer()), {
      maxFiles: 100,
      maxTotalBytes: 10_000_000,
      limitFor: () => 10_000_000,
    });
    const withFiles = (change: (copy: Record<string, Uint8Array>) => void) => {
      const copy = Object.fromEntries(files);
      change(copy);
      return backupFile(copy);
    };
    const [imagePath] = [...files.keys()].filter((path) => path.startsWith('images/'));
    expect(imagePath).toBeDefined();

    await expectRejected(
      readBackup(withFiles((copy) => Reflect.deleteProperty(copy, imagePath ?? ''))),
      'fehlt ein Bild',
    );
    await expectRejected(
      readBackup(withFiles((copy) => (copy[backupImagePath(UUID_A, 'thumb')] = jpegBytes(5)))),
      'zu keinem Teil',
    );
    await expectRejected(
      readBackup(withFiles((copy) => (copy['skript.js'] = strToU8('x')))),
      'nicht hingehört',
    );
    await expectRejected(
      readBackup(
        withFiles((copy) => (copy[imagePath ?? ''] = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1]))),
      ),
      'kein JPEG',
    );
  });

  it('lehnt zu große Bilder ab, auch als winzige ZIP-Bombe', async () => {
    await fillWardrobe();
    const [garment] = await listGarments();
    const id = garment?.id ?? '';
    // Wie ein Angreifer: Alles wird komprimiert, auch das „Bild“.
    const bomb = new Blob([
      new Uint8Array(
        zipSync({
          'data.json': await dataJson(),
          [backupImagePath(id, 'thumb')]: jpegBytes(10),
          [backupImagePath(id, 'full')]: jpegBytes(50_000_000),
        }),
      ),
    ]);
    expect(bomb.size).toBeLessThan(200_000);
    await expectRejected(readBackup(bomb), 'zu große Datei');
  });

  it('lehnt zu viele Dateien ab', async () => {
    const files: Record<string, Uint8Array> = { 'data.json': await dataJson() };
    for (let index = 0; index <= BACKUP_MAX_FILES; index++) {
      const id = `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
      files[backupImagePath(id, 'thumb')] = jpegBytes(3);
    }
    await expectRejected(readBackup(backupFile(files)), 'zu viele Dateien');
  });
});
