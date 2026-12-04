// ZIP lesen und schreiben (mit der Bibliothek fflate). Beim Lesen gelten harte Grenzen, damit eine
// präparierte Datei (ZIP-Bombe) den Speicher nicht füllt: Gezählt wird, was wirklich entpackt wird,
// nicht, was die Datei über sich behauptet.
import { Unzip, UnzipInflate, UnzipPassThrough, zipSync, type ZippableFile } from 'fflate';
import { StorageError } from './errors.ts';

export interface UnzipRules {
  maxFiles: number;
  /** Alle entpackten Dateien zusammen. */
  maxTotalBytes: number;
  /** Höchste Größe einer Datei mit diesem Namen, `undefined` für „darf nicht vorkommen“. */
  limitFor: (path: string) => number | undefined;
}

/**
 * Der Leser arbeitet sich bei vielen kleinen Dateien in einem Rutsch rekursiv durch und läuft ab
 * etwa 3000 Einträgen über. In kleinen Stücken gefüttert bleibt die Tiefe klein.
 */
const CHUNK_BYTES = 16 * 1024;

const INVALID_ZIP =
  'Das ist kein gültiges Backup. Die Datei lässt sich nicht als ZIP lesen oder ist beschädigt.';

function invalid(message: string): StorageError {
  return new StorageError('invalid-data', message);
}

/** Packt Dateien zu einem ZIP. Endet der Name auf `.jpg`, wird nicht noch einmal komprimiert. */
export function zipFiles(files: Readonly<Record<string, Uint8Array>>): Uint8Array {
  const entries: Record<string, ZippableFile> = {};
  for (const [path, bytes] of Object.entries(files)) {
    entries[path] = path.endsWith('.jpg') ? [bytes, { level: 0 }] : bytes;
  }
  return zipSync(entries);
}

function join(chunks: Uint8Array[], size: number): Uint8Array {
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

/** Entpackt ein ZIP vollständig in den Speicher oder wirft einen `StorageError`, wenn es gegen die Regeln verstößt. */
export function unzipLimited(data: Uint8Array, rules: UnzipRules): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>();
  let failure: StorageError | undefined;
  let count = 0;
  let total = 0;
  let started = 0;

  const unzipper = new Unzip();
  unzipper.register(UnzipInflate);
  unzipper.register(UnzipPassThrough);

  unzipper.onfile = (file) => {
    if (failure) {
      return;
    }
    count += 1;
    const limit = rules.limitFor(file.name);
    if (count > rules.maxFiles) {
      failure = invalid('Das Backup enthält zu viele Dateien.');
    } else if (limit === undefined) {
      failure = invalid('Das Backup enthält eine Datei, die dort nicht hingehört.');
    } else if (files.has(file.name)) {
      failure = invalid('Das Backup enthält eine Datei doppelt.');
    }
    if (failure) {
      return;
    }
    started += 1;
    const maxBytes = limit ?? 0;
    const chunks: Uint8Array[] = [];
    let size = 0;
    file.ondata = (error, chunk, final) => {
      if (failure) {
        return;
      }
      if (error) {
        failure = invalid(INVALID_ZIP);
        return;
      }
      size += chunk.length;
      total += chunk.length;
      if (size > maxBytes) {
        failure = invalid('Das Backup enthält eine zu große Datei.');
      } else if (total > rules.maxTotalBytes) {
        failure = invalid('Das Backup ist entpackt zu groß.');
      }
      if (failure) {
        file.terminate();
        return;
      }
      chunks.push(chunk);
      if (final) {
        files.set(file.name, join(chunks, size));
      }
    };
    file.start();
  };

  // Jedes ZIP beginnt mit „PK“; alles andere würde der Leser sonst stillschweigend überspringen.
  if (data[0] !== 0x50 || data[1] !== 0x4b) {
    throw new StorageError('invalid-data', INVALID_ZIP);
  }
  try {
    for (let offset = 0; offset < data.length && !failure; offset += CHUNK_BYTES) {
      const end = Math.min(offset + CHUNK_BYTES, data.length);
      unzipper.push(data.subarray(offset, end), end === data.length);
    }
  } catch (error) {
    failure ??= new StorageError('invalid-data', INVALID_ZIP, { cause: error });
  }
  // Eine Datei, die begonnen, aber nie fertig wurde, bedeutet ein abgeschnittenes ZIP.
  if (!failure && started !== files.size) {
    failure = invalid(INVALID_ZIP);
  }
  if (failure) {
    throw failure;
  }
  return files;
}
