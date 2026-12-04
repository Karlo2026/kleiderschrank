// Bittet den Browser, die Daten dauerhaft zu behalten (nicht bei Platzmangel zu löschen).

export type PersistenceState = 'persistent' | 'not-persistent' | 'unsupported';

/** Fragt beim Start nach dauerhaftem Speicher und meldet, was der Browser entschieden hat. */
export async function requestPersistentStorage(): Promise<PersistenceState> {
  if (typeof navigator === 'undefined' || !('storage' in navigator)) {
    return 'unsupported';
  }
  try {
    if (await navigator.storage.persisted()) {
      return 'persistent';
    }
    return (await navigator.storage.persist()) ? 'persistent' : 'not-persistent';
  } catch {
    return 'not-persistent';
  }
}

export interface StorageUsage {
  /** Belegte Bytes (Schätzung des Browsers). */
  usage: number;
  /** Verfügbare Bytes insgesamt (Schätzung). */
  quota: number;
}

/** Wie viel Platz die App belegt, soweit der Browser das schätzen kann. */
export async function getStorageUsage(): Promise<StorageUsage | undefined> {
  if (typeof navigator === 'undefined' || !('storage' in navigator)) {
    return undefined;
  }
  try {
    const { usage, quota } = await navigator.storage.estimate();
    return usage === undefined || quota === undefined ? undefined : { usage, quota };
  } catch {
    return undefined;
  }
}
