// Fehler des Speichers mit deutscher Meldung, die die Oberfläche direkt anzeigen kann.
import type { Result } from '../domain/validate.ts';

export type StorageErrorKind = 'invalid-data' | 'not-found' | 'quota' | 'unavailable';

export class StorageError extends Error {
  readonly kind: StorageErrorKind;

  constructor(kind: StorageErrorKind, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'StorageError';
    this.kind = kind;
  }
}

/** Liefert den Wert einer bestandenen Prüfung oder wirft einen `StorageError` mit der Meldung. */
export function orInvalid<T>(result: Result<T>, context: string): T {
  if (!result.ok) {
    throw new StorageError('invalid-data', `${context} ${result.error}`);
  }
  return result.value;
}

/** Führt einen Datenbankzugriff aus und macht aus Browser-Fehlern verständliche `StorageError`. */
export async function guarded<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof StorageError) {
      throw error;
    }
    const name = error instanceof Error ? error.name : '';
    if (name === 'QuotaExceededError') {
      throw new StorageError(
        'quota',
        'Der Speicher auf diesem Gerät ist voll. Es wurde nichts geändert. Schaffe Platz und versuche es noch einmal.',
        { cause: error },
      );
    }
    if (name === 'OpenFailedError' || name === 'DatabaseClosedError' || name === 'SecurityError') {
      throw new StorageError(
        'unavailable',
        'Der Speicher der App ist gerade nicht erreichbar. Starte die App neu.',
        { cause: error },
      );
    }
    throw error;
  }
}
