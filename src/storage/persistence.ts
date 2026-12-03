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
