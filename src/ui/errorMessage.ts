import { ImageError } from '../images/process.ts';
import { StorageError } from '../storage/errors.ts';

/** Eine Meldung, die der Mensch versteht – bekannte Fehler bringen ihre eigene mit. */
export function errorMessage(error: unknown): string {
  if (error instanceof StorageError || error instanceof ImageError) {
    return error.message;
  }
  return 'Das hat nicht geklappt. Versuche es noch einmal.';
}
