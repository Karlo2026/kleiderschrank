// Liest die Pixel eines Bildes in kleiner Größe, für Farberkennung und Transparenz-Prüfung.
import { COLOR_SAMPLE_SIZE } from '../domain/config.ts';
import type { Pixels } from '../domain/model.ts';
import { decodeImage, ImageError } from './decode.ts';
import { fitWithin } from './dimensions.ts';

/**
 * Verkleinert ein Bild auf höchstens `COLOR_SAMPLE_SIZE` Pixel an der längeren Kante und gibt die
 * RGBA-Werte zurück. Durchsichtige Stellen bleiben durchsichtig (kein Hintergrund wird eingefüllt).
 */
export async function readPixels(file: Blob): Promise<Pixels> {
  const { image, dispose } = await decodeImage(file);
  try {
    const { width, height } = fitWithin(image.naturalWidth, image.naturalHeight, COLOR_SAMPLE_SIZE);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      throw new ImageError('Das Bild konnte nicht verarbeitet werden.');
    }
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    canvas.width = 0;
    canvas.height = 0;
    return { data, width, height };
  } finally {
    dispose();
  }
}
