import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { WearEntryInput } from '../domain/model.ts';
import { db } from './db.ts';
import { StorageError } from './errors.ts';
import { createGarment } from './garments.ts';
import { resetDatabase, shirt } from './testData.ts';
import { createWearEntry, deleteWearEntry, listWearEntries } from './wearEntries.ts';

beforeEach(resetDatabase);

describe('Trage-Einträge', () => {
  it('legt einen Eintrag an und lädt ihn', async () => {
    const garment = await createGarment(shirt);
    const entry = await createWearEntry({
      date: '2026-12-03',
      garmentIds: [garment.id],
      source: 'suggestion',
    });
    expect(entry.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(Date.parse(entry.createdAt)).not.toBeNaN();
    expect(await listWearEntries()).toEqual([entry]);
  });

  it('erlaubt mehrere Einträge am selben Tag und sortiert nach Datum', async () => {
    const garment = await createGarment(shirt);
    const entry = (date: string) =>
      createWearEntry({ date, garmentIds: [garment.id], source: 'manual' });
    const late = await entry('2026-12-03');
    const early = await entry('2026-11-30');
    const sameDay = await entry('2026-12-03');
    const ids = (await listWearEntries()).map((item) => item.id);
    expect(ids[0]).toBe(early.id);
    expect(ids.slice(1).sort()).toEqual([late.id, sameDay.id].sort());
  });

  it('meldet unbekannte Teile und speichert dann nichts', async () => {
    const known = await createGarment(shirt);
    const unknown = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
    const error = await createWearEntry({
      date: '2026-12-03',
      garmentIds: [known.id, unknown],
      source: 'manual',
    }).catch((e: unknown) => e);
    expect((error as StorageError).kind).toBe('not-found');
    expect(await listWearEntries()).toEqual([]);
  });

  it('lehnt ungültige Einträge ab', async () => {
    const garment = await createGarment(shirt);
    const error = await createWearEntry({
      date: '2026-02-30',
      garmentIds: [garment.id],
      source: 'manual',
    }).catch((e: unknown) => e);
    expect((error as StorageError).kind).toBe('invalid-data');
  });

  it('löscht einen Eintrag und lässt die anderen stehen', async () => {
    const garment = await createGarment(shirt);
    const input: WearEntryInput = {
      date: '2026-12-03',
      garmentIds: [garment.id],
      source: 'manual',
    };
    const a = await createWearEntry(input);
    const b = await createWearEntry(input);
    await deleteWearEntry(a.id);
    await deleteWearEntry(a.id);
    expect(await listWearEntries()).toEqual([b]);
  });

  it('meldet beschädigte Einträge klar', async () => {
    await db.wearEntries.put({ id: 'x' } as never);
    const error = await listWearEntries().catch((e: unknown) => e);
    expect((error as StorageError).kind).toBe('invalid-data');
    expect((error as StorageError).message).toContain('beschädigt');
  });
});
