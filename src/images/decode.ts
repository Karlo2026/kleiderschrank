// Bilddateien als Bild-Element laden. Gemeinsame Grundlage für Verkleinern und Pixel lesen.

/** Ein Bild konnte nicht verarbeitet werden. Die Meldung ist für Menschen gedacht. */
export class ImageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ImageError';
  }
}

const UNREADABLE =
  'Dieses Bild kann nicht gelesen werden. Das Format wird vom Browser nicht unterstützt (z. B. manche HEIC-Dateien). Wähle ein anderes Foto oder kopiere das Motiv aus der Fotos-App.';

/** Ein geladenes Bild und die Aufräumfunktion, die danach aufzurufen ist. */
export interface DecodedImage {
  image: HTMLImageElement;
  dispose: () => void;
}

/**
 * Lädt eine Bilddatei in ein `<img>`. `onload` statt `decode()`, weil das auch dann zuverlässig
 * ist, wenn die Seite gerade im Hintergrund liegt. Nach der Benutzung `dispose()` aufrufen.
 */
export function decodeImage(file: Blob): Promise<DecodedImage> {
  const url = URL.createObjectURL(file);
  const dispose = () => {
    URL.revokeObjectURL(url);
  };
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      if (image.naturalWidth === 0 || image.naturalHeight === 0) {
        dispose();
        reject(new ImageError(UNREADABLE));
      } else {
        resolve({ image, dispose });
      }
    };
    image.onerror = () => {
      dispose();
      reject(new ImageError(UNREADABLE));
    };
    image.src = url;
  });
}
