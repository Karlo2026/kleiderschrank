import { useState } from 'react';
import { IMAGE_BACKGROUND } from '../domain/config.ts';
import type { PhotoAnalysis } from './analyzePhoto.ts';
import { useObjectUrl } from './useObjectUrl.ts';

interface CutoutReviewProps {
  analysis: PhotoAnalysis;
  busy: boolean;
  onKeepCutout: () => void;
  onKeepOriginal: () => void;
}

/** Vorschau nach dem Freistellen: umschalten zwischen „Freigestellt“ und „Original“, dann wählen. */
export function CutoutReview({ analysis, busy, onKeepCutout, onKeepOriginal }: CutoutReviewProps) {
  const [showCutout, setShowCutout] = useState(true);
  const cutoutUrl = useObjectUrl(analysis.cutout);
  const originalUrl = useObjectUrl(analysis.original.full);

  return (
    <div className="review">
      <div className="chips" role="group" aria-label="Ansicht">
        <button
          type="button"
          className="chip"
          aria-pressed={showCutout}
          onClick={() => {
            setShowCutout(true);
          }}
        >
          Freigestellt
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={!showCutout}
          onClick={() => {
            setShowCutout(false);
          }}
        >
          Original
        </button>
      </div>
      <div className="photo review__photo" style={{ backgroundColor: IMAGE_BACKGROUND }}>
        {showCutout
          ? cutoutUrl && (
              <img className="photo__image" src={cutoutUrl} alt="Freigestelltes Kleidungsstück" />
            )
          : originalUrl && <img className="photo__image" src={originalUrl} alt="Originalfoto" />}
      </div>
      <div className="review__actions">
        <button
          type="button"
          className="button button--primary"
          disabled={busy}
          onClick={onKeepCutout}
        >
          Passt
        </button>
        <button type="button" className="button" disabled={busy} onClick={onKeepOriginal}>
          Original behalten
        </button>
      </div>
    </div>
  );
}
