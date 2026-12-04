// Der Weg eines neuen Fotos bis zur Vorschau: verkleinern, freistellen, Farben erkennen.
// Jeder Schritt, der schiefgehen kann (Modell, Speicher, Zeit), fällt auf das Original zurück.
import { detectColors } from '../domain/color-detection.ts';
import type { ColorShare, GarmentImages } from '../domain/model.ts';
import { hasTransparentBackground } from '../domain/transparency.ts';
import { ImageError } from '../images/decode.ts';
import { readPixels } from '../images/pixels.ts';
import { processImageFile } from '../images/process.ts';
import { isBackgroundModelCached, removeImageBackground } from '../images/segment.ts';

/** Was die Analyse eines Fotos ergeben hat. Noch ist nichts gespeichert. */
export interface PhotoAnalysis {
  /** Das Foto in `thumb` und `full`, ohne Freistellen (das Original, neu kodiert). */
  original: GarmentImages;
  /** Das freigestellte Bild (PNG mit Transparenz), wenn das Modell den Hintergrund entfernt hat. */
  cutout: Blob | undefined;
  /** Farbvorschläge für das Original (nur die Bildmitte) bzw. für das Freigestellte. */
  colors: { original: ColorShare[]; cutout: ColorShare[] };
  /** Kurze Meldung, wenn etwas übersprungen wurde (Modell nicht geladen, Fehler …). */
  notice: string | undefined;
}

/** Was die Analyse von der Oberfläche braucht. */
export interface AnalysisHooks {
  /** Ist „Automatisch freistellen“ in den Einstellungen an? */
  cutoutEnabled: boolean;
  /** Fragt einmalig, ob das Modell geladen werden darf. `false` schaltet das Freistellen aus. */
  askDownload: () => Promise<boolean>;
  /** Schaltet „Automatisch freistellen“ aus (nach einem Nein bei der Rückfrage). */
  disableCutout: () => Promise<void>;
  onStage: (text: string) => void;
  /** Fortschritt des Downloads (0 bis 1), nur beim ersten Laden. */
  onDownloadProgress: (fraction: number) => void;
}

/** Bilder, die auch Transparenz tragen können. JPEG und HEIC können es nicht, die muss man nicht prüfen. */
function mayHaveAlpha(file: Blob): boolean {
  return file.type !== 'image/jpeg' && file.type !== 'image/heic' && file.type !== 'image/heif';
}

const CUTOUT_OFF =
  'Automatisches Freistellen ist aus. Du kannst es in den Einstellungen wieder einschalten.';

export async function analyzePhoto(file: Blob, hooks: AnalysisHooks): Promise<PhotoAnalysis> {
  // Ein schon freigestelltes Bild (z. B. aus der Fotos-App eingefügt) braucht das Modell nicht.
  if (mayHaveAlpha(file)) {
    const raw = await readPixels(file);
    if (hasTransparentBackground(raw)) {
      hooks.onStage('Das Foto wird verarbeitet …');
      const original = await processImageFile(file);
      const colors = detectColors(raw, 'cutout');
      return {
        original,
        cutout: undefined,
        colors: { original: colors, cutout: [] },
        notice: undefined,
      };
    }
  }

  hooks.onStage('Das Foto wird verarbeitet …');
  // Erst auf die `full`-Größe verkleinern; das Modell bekommt dieses kleinere Bild.
  const original = await processImageFile(file);
  const originalColors = detectColors(await readPixels(original.full), 'whole');
  const plain: PhotoAnalysis = {
    original,
    cutout: undefined,
    colors: { original: originalColors, cutout: [] },
    notice: undefined,
  };
  if (!hooks.cutoutEnabled) {
    return plain;
  }

  try {
    let downloading = false;
    if (!(await isBackgroundModelCached())) {
      if (!(await hooks.askDownload())) {
        await hooks.disableCutout();
        return { ...plain, notice: CUTOUT_OFF };
      }
      downloading = true;
    }
    hooks.onStage(downloading ? 'Das Modell wird geladen …' : 'Der Hintergrund wird entfernt …');
    const cutout = await removeImageBackground(original.full, {
      // Beim ersten Laden zeigt die Oberfläche den Fortschritt; aus dem Cache geht es zu schnell dafür.
      onDownload: downloading ? hooks.onDownloadProgress : undefined,
      onCompute: () => {
        hooks.onStage('Der Hintergrund wird entfernt …');
      },
    });
    const cutoutColors = detectColors(await readPixels(cutout), 'cutout');
    if (cutoutColors.length === 0) {
      return {
        ...plain,
        notice: 'Auf dem Foto wurde kein Kleidungsstück erkannt. Das Original wird verwendet.',
      };
    }
    return { ...plain, cutout, colors: { original: originalColors, cutout: cutoutColors } };
  } catch (error) {
    const reason =
      error instanceof ImageError ? error.message : 'Das Freistellen hat nicht geklappt.';
    return { ...plain, notice: `${reason} Es geht mit dem Original weiter.` };
  }
}

/** Nimmt das freigestellte Bild: auf den hellen Hintergrund setzen und neu kodieren. */
export async function cutoutImages(analysis: PhotoAnalysis): Promise<GarmentImages> {
  if (!analysis.cutout) {
    return analysis.original;
  }
  return processImageFile(analysis.cutout);
}
