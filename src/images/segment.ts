// Freistellen mit @imgly/background-removal: läuft ganz auf dem Gerät, in einem Worker, mit dem
// kleinen Modell. Modell und WASM kommen von der eigenen Adresse (siehe build/) und bleiben nach dem
// ersten Laden im Cache des Service Workers, sodass es auch offline klappt.
import {
  BACKGROUND_REMOVAL_CACHE,
  BACKGROUND_REMOVAL_DOWNLOAD_MB,
  BACKGROUND_REMOVAL_FOLDER,
  BACKGROUND_REMOVAL_MODEL,
  BACKGROUND_REMOVAL_TIMEOUT_SECONDS,
  BACKGROUND_REMOVAL_WASM,
} from '../domain/config.ts';
import { ImageError } from './decode.ts';

interface ResourceList {
  [key: string]: { chunks: { hash: string }[] } | undefined;
}

function publicPath(): string {
  // Absolut, weil die Bibliothek daraus Adressen baut; relativ zur Seite, damit der Unterpfad
  // /kleiderschrank/ funktioniert.
  return new URL(`${BACKGROUND_REMOVAL_FOLDER}/`, document.baseURI).href;
}

/**
 * Liegen Modell und WASM schon im Cache (und damit auch offline bereit)? Prüft anhand der
 * Dateiliste, ob alle Teile des Modells und mindestens eine WASM-Variante da sind.
 */
export async function isBackgroundModelCached(): Promise<boolean> {
  if (typeof caches === 'undefined') {
    return false;
  }
  try {
    const cache = await caches.open(BACKGROUND_REMOVAL_CACHE);
    const listing = await cache.match(new URL('resources.json', publicPath()));
    if (!listing) {
      return false;
    }
    const resources = (await listing.json()) as ResourceList;
    const complete = async (key: string): Promise<boolean> => {
      const chunks = resources[key]?.chunks;
      if (!chunks || chunks.length === 0) {
        return false;
      }
      const found = await Promise.all(
        chunks.map((chunk) => cache.match(new URL(chunk.hash, publicPath()))),
      );
      return found.every((response) => response !== undefined);
    };
    const wasm = await Promise.all(BACKGROUND_REMOVAL_WASM.map(complete));
    return (await complete(BACKGROUND_REMOVAL_MODEL)) && wasm.some(Boolean);
  } catch {
    return false;
  }
}

/** Wer bei einer Freistellung zuhört: Fortschritt des Downloads und Beginn der Berechnung. */
export interface RemovalListener {
  /** Anteil des Downloads (0 bis 1), nur beim ersten Laden. */
  onDownload?: (fraction: number) => void;
  /** Die Dateien sind da, jetzt wird gerechnet. */
  onCompute?: () => void;
}

/** Wer gerade zuhört. Die Bibliothek behält den Rückruf der ersten Benutzung, daher dieser Umweg. */
let listener: RemovalListener | undefined;
const downloaded = new Map<string, number>();
const EXPECTED_DOWNLOAD_BYTES = BACKGROUND_REMOVAL_DOWNLOAD_MB * 1024 * 1024;

function report(key: string, current: number): void {
  if (key === 'compute:inference') {
    if (current === 0) {
      listener?.onCompute?.();
    }
    return;
  }
  if (key.startsWith('fetch:')) {
    downloaded.set(key, current);
    let sum = 0;
    for (const bytes of downloaded.values()) {
      sum += bytes;
    }
    listener?.onDownload?.(Math.min(1, sum / EXPECTED_DOWNLOAD_BYTES));
  }
}

function timeout(): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => {
      reject(new ImageError('Das Freistellen dauert zu lange.'));
    }, BACKGROUND_REMOVAL_TIMEOUT_SECONDS * 1000);
  });
}

/**
 * Entfernt den Hintergrund und liefert ein PNG mit Transparenz (gleiche Größe wie die Eingabe).
 * `listener` meldet beim ersten Mal den Fortschritt des Downloads und den Beginn der Berechnung. Bei einem Fehler
 * oder einer Zeitüberschreitung wirft es einen `ImageError`; der Aufrufer macht mit dem Original weiter.
 */
export async function removeImageBackground(
  image: Blob,
  newListener?: RemovalListener,
): Promise<Blob> {
  listener = newListener;
  downloaded.clear();
  const run = (async () => {
    // Erst jetzt laden: Bibliothek und onnxruntime-web stehen in einem eigenen Teil des Builds.
    const { default: removeBackground } = await import('@imgly/background-removal');
    return removeBackground(image, {
      publicPath: publicPath(),
      model: 'small',
      output: { format: 'image/png' },
      progress: report,
    });
  })();
  run.catch(() => {
    // Der Fehler wird unten gemeldet; hier nur verhindern, dass er nach einer Zeitüberschreitung
    // als „unbehandelt“ auftaucht.
  });
  try {
    return await Promise.race([run, timeout()]);
  } catch (error) {
    if (error instanceof ImageError) {
      throw error;
    }
    throw new ImageError('Das Freistellen hat nicht geklappt.', {
      cause: error,
    });
  } finally {
    listener = undefined;
  }
}
