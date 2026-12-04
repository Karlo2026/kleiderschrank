import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db.ts';
import { StorageError } from './errors.ts';
import { createOccasion, deleteOccasion, listOccasions, updateOccasion } from './occasions.ts';
import {
  dismissInstallHint,
  getLastBackupAt,
  isInstallHintDismissed,
  getLastOccasionId,
  isAutoCutoutEnabled,
  setAutoCutoutEnabled,
  setLastBackupAt,
  setLastOccasionId,
} from './settings.ts';
import { resetDatabase } from './testData.ts';

beforeEach(resetDatabase);

async function kindOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    return error instanceof StorageError ? error.kind : 'other';
  }
  return undefined;
}

describe('Anlässe', () => {
  it('legt einen Anlass an und sortiert nach Formalität und Name', async () => {
    const sport = await createOccasion({ name: 'Sport', min: 1, max: 1 });
    expect(sport.id).toMatch(/^[0-9a-f-]{36}$/);
    const names = (await listOccasions()).map((occasion) => occasion.name);
    expect(names).toEqual(['Sport', 'Freizeit', 'Arbeit', 'Feiern']);
  });

  it('ändert Name und Bereich und behält die Kennung', async () => {
    const [first] = await listOccasions();
    if (!first) {
      throw new Error('Vorgabe-Anlass fehlt');
    }
    const updated = await updateOccasion(first.id, { name: 'Daheim', min: 1, max: 2 });
    expect(updated).toEqual({ id: first.id, name: 'Daheim', min: 1, max: 2 });
    expect((await listOccasions()).find((occasion) => occasion.id === first.id)).toEqual(updated);
  });

  it('lehnt ungültige Anlässe ab', async () => {
    expect(await kindOf(createOccasion({ name: '', min: 1, max: 2 }))).toBe('invalid-data');
    expect(await kindOf(createOccasion({ name: 'X', min: 4, max: 2 }))).toBe('invalid-data');
    expect(await kindOf(updateOccasion('x', { name: 'X', min: 5, max: 1 }))).toBe('invalid-data');
    expect(await listOccasions()).toHaveLength(3);
  });

  it('meldet einen fehlenden Anlass beim Ändern', async () => {
    const id = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
    expect(await kindOf(updateOccasion(id, { name: 'X', min: 1, max: 2 }))).toBe('not-found');
  });

  it('löscht Anlässe, aber nie den letzten', async () => {
    const [a, b, c] = await listOccasions();
    if (!a || !b || !c) {
      throw new Error('Vorgabe-Anlässe fehlen');
    }
    await deleteOccasion(a.id);
    await deleteOccasion(b.id);
    expect(await kindOf(deleteOccasion(c.id))).toBe('invalid-data');
    expect(await listOccasions()).toEqual([c]);
  });

  it('meldet beschädigte Anlässe klar', async () => {
    await db.occasions.put({ id: 'x', name: 'kaputt' } as never);
    const error = await listOccasions().catch((e: unknown) => e);
    expect((error as StorageError).kind).toBe('invalid-data');
    expect((error as StorageError).message).toContain('Anlass');
  });
});

describe('Einstellungen', () => {
  it('hat „Automatisch freistellen“ vorgegeben an und merkt sich die Wahl', async () => {
    expect(await isAutoCutoutEnabled()).toBe(true);
    await setAutoCutoutEnabled(false);
    expect(await isAutoCutoutEnabled()).toBe(false);
    await setAutoCutoutEnabled(true);
    expect(await isAutoCutoutEnabled()).toBe(true);
  });

  it('merkt sich, dass der Hinweis zum Home-Bildschirm weggetippt wurde', async () => {
    expect(await isInstallHintDismissed()).toBe(false);
    await dismissInstallHint();
    expect(await isInstallHintDismissed()).toBe(true);
  });

  it('merkt sich den letzten Anlass', async () => {
    expect(await getLastOccasionId()).toBeUndefined();
    await setLastOccasionId('abc');
    expect(await getLastOccasionId()).toBe('abc');
    await setLastOccasionId('def');
    expect(await getLastOccasionId()).toBe('def');
    expect(await db.settings.count()).toBe(1);
  });

  it('merkt sich das Datum des letzten Backups', async () => {
    expect(await getLastBackupAt()).toBeUndefined();
    await setLastBackupAt('2026-12-03T12:00:00.000Z');
    expect(await getLastBackupAt()).toBe('2026-12-03T12:00:00.000Z');
  });
});
