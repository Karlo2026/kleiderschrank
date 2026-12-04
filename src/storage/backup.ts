// Backup: alles als ZIP ausgeben und ein ZIP geprüft einspielen (ganz oder gar nicht).
import { strToU8 } from 'fflate';
import { BACKUP_DATA_FILE, backupFileLimit, backupImagePath } from '../domain/backup.ts';
import {
  BACKUP_MAX_FILES,
  BACKUP_MAX_UNPACKED_BYTES,
  BACKUP_MAX_ZIP_BYTES,
  BACKUP_SCHEMA_VERSION,
} from '../domain/config.ts';
import type { BackupData, GarmentImages } from '../domain/model.ts';
import { looksLikeJpeg, validateBackupData } from '../domain/validate.ts';
import { db } from './db.ts';
import { guarded, orInvalid, StorageError } from './errors.ts';
import { listGarments } from './garments.ts';
import { listOccasions } from './occasions.ts';
import {
  LAST_OCCASION_KEY,
  getLastBackupAt,
  getLastOccasionId,
  setLastBackupAt,
} from './settings.ts';
import { nowIso } from './stamps.ts';
import { listWearEntries } from './wearEntries.ts';
import { unzipLimited, zipFiles } from './zip.ts';

/** Ein eingelesenes und geprüftes Backup, bereit zum Einspielen. Noch ist nichts verändert. */
export interface ParsedBackup {
  data: BackupData;
  images: Map<string, GarmentImages>;
}

export interface DataCounts {
  garments: number;
  wearEntries: number;
  occasions: number;
}

const NOT_A_BACKUP = 'Das ist kein gültiges Backup. ';

/** Wie viel gerade gespeichert ist (für die Rückfrage vor dem Überschreiben). */
export function countData(): Promise<DataCounts> {
  return guarded(async () => ({
    garments: await db.garments.count(),
    wearEntries: await db.wearEntries.count(),
    occasions: await db.occasions.count(),
  }));
}

/**
 * Erstellt ein Backup aller Daten als ZIP: `data.json` plus die Bilder.
 * Alles wird in einer Lese-Transaktion gesammelt, damit der Stand zusammenpasst. Die Bilder werden
 * erst danach in Bytes umgewandelt: Eine Transaktion von IndexedDB endet von selbst, sobald man in
 * ihr auf etwas anderes als IndexedDB wartet.
 */
export async function exportBackup(): Promise<Blob> {
  const snapshot = await guarded(() =>
    db.transaction(
      'r',
      db.garments,
      db.images,
      db.wearEntries,
      db.occasions,
      db.settings,
      async () => ({
        garments: await listGarments(),
        occasions: await listOccasions(),
        wearEntries: await listWearEntries(),
        lastOccasionId: await getLastOccasionId(),
        images: new Map((await db.images.toArray()).map((record) => [record.garmentId, record])),
      }),
    ),
  );

  const files: Record<string, Uint8Array> = {};
  const imageGarmentIds: string[] = [];
  for (const garment of snapshot.garments) {
    const record = snapshot.images.get(garment.id);
    if (record) {
      imageGarmentIds.push(garment.id);
      files[backupImagePath(garment.id, 'thumb')] = new Uint8Array(
        await record.thumb.arrayBuffer(),
      );
      files[backupImagePath(garment.id, 'full')] = new Uint8Array(await record.full.arrayBuffer());
    }
  }
  const data: BackupData = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: nowIso(),
    garments: snapshot.garments,
    imageGarmentIds,
    wearEntries: snapshot.wearEntries,
    occasions: snapshot.occasions,
  };
  // Ein gemerkter Anlass, den es nicht mehr gibt, würde das Backup unlesbar machen.
  const last = snapshot.lastOccasionId;
  if (last !== undefined && snapshot.occasions.some((occasion) => occasion.id === last)) {
    data.lastOccasionId = last;
  }
  files[BACKUP_DATA_FILE] = strToU8(JSON.stringify(data));
  return new Blob([new Uint8Array(zipFiles(files))], { type: 'application/zip' });
}

function parseDataFile(bytes: Uint8Array): BackupData {
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch (error) {
    throw new StorageError(
      'invalid-data',
      `${NOT_A_BACKUP}Die Datei „data.json“ ist nicht lesbar.`,
      {
        cause: error,
      },
    );
  }
  return orInvalid(validateBackupData(json), NOT_A_BACKUP);
}

/**
 * Liest ein Backup und prüft es vollständig – Größe, ZIP-Grenzen, jedes Feld, jede Bilddatei.
 * Es wird nichts gespeichert; bei einem Fehler bleibt alles, wie es war.
 */
export async function readBackup(file: Blob): Promise<ParsedBackup> {
  if (file.size > BACKUP_MAX_ZIP_BYTES) {
    throw new StorageError('invalid-data', 'Die Backup-Datei ist zu groß.');
  }
  const files = unzipLimited(new Uint8Array(await file.arrayBuffer()), {
    maxFiles: BACKUP_MAX_FILES,
    maxTotalBytes: BACKUP_MAX_UNPACKED_BYTES,
    limitFor: backupFileLimit,
  });
  const dataFile = files.get(BACKUP_DATA_FILE);
  if (!dataFile) {
    throw new StorageError('invalid-data', `${NOT_A_BACKUP}Die Datei „data.json“ fehlt.`);
  }
  const data = parseDataFile(dataFile);

  const images = new Map<string, GarmentImages>();
  const expected = new Set<string>([BACKUP_DATA_FILE]);
  for (const garmentId of data.imageGarmentIds) {
    const thumbPath = backupImagePath(garmentId, 'thumb');
    const fullPath = backupImagePath(garmentId, 'full');
    expected.add(thumbPath).add(fullPath);
    const thumb = files.get(thumbPath);
    const full = files.get(fullPath);
    if (!thumb || !full) {
      throw new StorageError('invalid-data', `${NOT_A_BACKUP}Es fehlt ein Bild.`);
    }
    if (!looksLikeJpeg(thumb) || !looksLikeJpeg(full)) {
      throw new StorageError('invalid-data', `${NOT_A_BACKUP}Eine Bilddatei ist kein JPEG.`);
    }
    images.set(garmentId, {
      thumb: new Blob([new Uint8Array(thumb)], { type: 'image/jpeg' }),
      full: new Blob([new Uint8Array(full)], { type: 'image/jpeg' }),
    });
  }
  for (const path of files.keys()) {
    if (!expected.has(path)) {
      throw new StorageError(
        'invalid-data',
        `${NOT_A_BACKUP}Es gibt ein Bild, das zu keinem Teil gehört.`,
      );
    }
  }
  return { data, images };
}

/**
 * Ersetzt alle Daten durch das Backup, in einer einzigen Transaktion: Gelingt etwas nicht, bleibt
 * der alte Stand vollständig erhalten. Das Datum des letzten Backups bleibt, es steht nur lokal.
 */
export function restoreBackup({ data, images }: ParsedBackup): Promise<void> {
  return guarded(async () => {
    const lastBackupAt = await getLastBackupAt();
    await db.transaction(
      'rw',
      db.garments,
      db.images,
      db.wearEntries,
      db.occasions,
      db.settings,
      async () => {
        await Promise.all([
          db.garments.clear(),
          db.images.clear(),
          db.wearEntries.clear(),
          db.occasions.clear(),
          db.settings.delete(LAST_OCCASION_KEY),
        ]);
        await db.garments.bulkAdd(data.garments);
        await db.images.bulkAdd(
          [...images].map(([garmentId, pair]) => ({
            garmentId,
            thumb: pair.thumb,
            full: pair.full,
          })),
        );
        await db.wearEntries.bulkAdd(data.wearEntries);
        await db.occasions.bulkAdd(data.occasions);
        if (data.lastOccasionId !== undefined) {
          await db.settings.put({ key: LAST_OCCASION_KEY, value: data.lastOccasionId });
        }
      },
    );
    // Der eingespielte Stand ist so frisch wie das Backup selbst.
    if (lastBackupAt === undefined || data.exportedAt > lastBackupAt) {
      await setLastBackupAt(data.exportedAt);
    }
  });
}
