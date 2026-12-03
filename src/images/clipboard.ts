// Liest ein Bild aus der Zwischenablage, z. B. ein in der Fotos-App freigestelltes Motiv.
import { ImageError } from './process.ts';

const EMPTY =
  'In der Zwischenablage ist kein Bild. Halte in der Fotos-App ein Motiv gedrückt, wähle „Kopieren“ und tippe hier dann auf „Einfügen“.';

export async function readClipboardImage(): Promise<Blob> {
  let items: ClipboardItems;
  try {
    items = await navigator.clipboard.read();
  } catch (error) {
    throw new ImageError(
      'Der Zugriff auf die Zwischenablage hat nicht geklappt. Tippe noch einmal auf „Einfügen“ und erlaube das Einfügen.',
      { cause: error },
    );
  }
  for (const item of items) {
    const type = item.types.find((candidate) => candidate.startsWith('image/'));
    if (type !== undefined) {
      return item.getType(type);
    }
  }
  throw new ImageError(EMPTY);
}
