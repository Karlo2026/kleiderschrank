import { describe, expect, it } from 'vitest';
import {
  backupFileLimit,
  backupFileName,
  backupImagePath,
  backupReminder,
  parseBackupImagePath,
} from './backup.ts';
import { BACKUP_MAX_DATA_BYTES, BACKUP_MAX_IMAGE_BYTES } from './config.ts';
import type { Garment } from './model.ts';

const ID = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';

function garment(createdAt: string): Garment {
  return {
    id: ID,
    category: 'top',
    colors: ['navy'],
    formality: 2,
    warmth: 'medium',
    favorite: false,
    createdAt,
  };
}

describe('Pfade im Backup', () => {
  it('baut und zerlegt Bildpfade', () => {
    expect(backupImagePath(ID, 'thumb')).toBe(`images/${ID}.thumb.jpg`);
    expect(parseBackupImagePath(backupImagePath(ID, 'full'))).toEqual({
      garmentId: ID,
      size: 'full',
    });
    expect(parseBackupImagePath(backupImagePath(ID, 'thumb'))).toEqual({
      garmentId: ID,
      size: 'thumb',
    });
  });

  it.each([
    'data.json',
    `images/${ID}.jpg`,
    `images/${ID}.big.jpg`,
    `images/../${ID}.thumb.jpg`,
    `/images/${ID}.thumb.jpg`,
    `images/${ID}.thumb.jpg/`,
    'images/x.thumb.jpg',
    `other/${ID}.thumb.jpg`,
  ])('erkennt %s nicht als Bildpfad', (path) => {
    expect(parseBackupImagePath(path)).toBeUndefined();
  });

  it('nennt die Grenze je erlaubter Datei und lehnt alles andere ab', () => {
    expect(backupFileLimit('data.json')).toBe(BACKUP_MAX_DATA_BYTES);
    expect(backupFileLimit(backupImagePath(ID, 'full'))).toBe(BACKUP_MAX_IMAGE_BYTES);
    expect(backupFileLimit('virus.exe')).toBeUndefined();
    expect(backupFileLimit('images/')).toBeUndefined();
  });

  it('nennt die Datei nach dem Tag', () => {
    expect(backupFileName('2026-12-03')).toBe('kleiderschrank-backup-2026-12-03.zip');
  });
});

describe('backupReminder', () => {
  const today = '2026-12-03';

  it('erinnert nicht, wenn es keine Teile gibt oder das Backup jung ist', () => {
    expect(backupReminder(undefined, [], today)).toBeUndefined();
    expect(
      backupReminder('2026-11-10T12:00:00.000Z', [garment('2026-01-01T12:00:00.000Z')], today),
    ).toBeUndefined();
  });

  it('erinnert nach mehr als 30 Tagen, nicht schon bei genau 30', () => {
    const old = [garment('2026-01-01T12:00:00.000Z')];
    expect(backupReminder('2026-11-03T12:00:00.000Z', old, today)).toBeUndefined();
    expect(backupReminder('2026-11-02T12:00:00.000Z', old, today)).toEqual({
      kind: 'old',
      days: 31,
    });
  });

  it('erinnert ohne Backup erst, wenn das älteste Teil mehr als 30 Tage alt ist', () => {
    expect(backupReminder(undefined, [garment('2026-11-20T12:00:00.000Z')], today)).toBeUndefined();
    expect(
      backupReminder(
        undefined,
        [garment('2026-12-01T12:00:00.000Z'), garment('2026-10-01T12:00:00.000Z')],
        today,
      ),
    ).toEqual({ kind: 'never', days: 63 });
  });
});
