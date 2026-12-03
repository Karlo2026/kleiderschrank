// Liest ein Foto ein, verkleinert es und kodiert es neu als JPEG.
// Weil nur das neu gezeichnete Bild gespeichert wird, fallen EXIF-Daten (z. B. der GPS-Ort) weg.
import { FULL_MAX_EDGE, IMAGE_BACKGROUND, JPEG_QUALITY, THUMB_MAX_EDGE } from '../domain/config.ts';
import type { GarmentImages } from '../domain/model.ts';
import { validateImageFile } from '../domain/validate.ts';
import { fitWithin } from './dimensions.ts';

/** Ein Bild konnte nicht verarbeitet werden. Die Meldung ist für Menschen gedacht. */
export class ImageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ImageError';
  }
}

const UNREADABLE =
  'Dieses Bild kann nicht gelesen werden. Das Format wird vom Browser nicht unterstützt (z. B. manche HEIC-Dateien). Wähle ein anderes Foto oder kopiere das Motiv aus der Fotos-App.';

/** Zeichnet die Quelle auf einen hellen Hintergrund (Transparenz wird dadurch aufgefüllt). */
function draw(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new ImageError('Das Bild konnte nicht verarbeitet werden.');
  }
  context.fillStyle = IMAGE_BACKGROUND;
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

function encode(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new ImageError('Das Bild konnte nicht gespeichert werden.'));
        }
      },
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
}

/** Gibt den Speicher einer Zeichenfläche frei (wichtig auf dem iPhone bei großen Bildern). */
function release(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

function load(url: string): Promise<HTMLImageElement> {
  // `onload` statt `decode()`: zuverlässiger, auch wenn die Seite gerade im Hintergrund ist.
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      if (image.naturalWidth === 0 || image.naturalHeight === 0) {
        reject(new ImageError(UNREADABLE));
      } else {
        resolve(image);
      }
    };
    image.onerror = () => {
      reject(new ImageError(UNREADABLE));
    };
    image.src = url;
  });
}

/**
 * Macht aus einer Bilddatei Vorschau (ca. 400 px) und große Ansicht (ca. 1200 px), beide JPEG.
 * Das Original wird nie gespeichert. Das große Foto wird direkt auf die Zielgröße gezeichnet und
 * nie in voller Auflösung auf eine Zeichenfläche gelegt, damit auch 48-Megapixel-Fotos Safari nicht
 * an die Speichergrenze bringen.
 */
export async function processImageFile(file: Blob): Promise<GarmentImages> {
  const check = validateImageFile(file);
  if (!check.ok) {
    throw new ImageError(check.error);
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await load(url);
    const fullSize = fitWithin(image.naturalWidth, image.naturalHeight, FULL_MAX_EDGE);
    const fullCanvas = draw(image, fullSize.width, fullSize.height);
    const full = await encode(fullCanvas);
    const thumbSize = fitWithin(fullSize.width, fullSize.height, THUMB_MAX_EDGE);
    const thumbCanvas = draw(fullCanvas, thumbSize.width, thumbSize.height);
    const thumb = await encode(thumbCanvas);
    release(fullCanvas);
    release(thumbCanvas);
    return { thumb, full };
  } finally {
    URL.revokeObjectURL(url);
  }
}
