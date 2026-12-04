import { useEffect, useState } from 'react';
import { BACKGROUND_REMOVAL_DOWNLOAD_MB } from '../domain/config.ts';
import { isAutoCutoutEnabled, setAutoCutoutEnabled } from '../storage/settings.ts';
import { errorMessage } from './errorMessage.ts';

/** Schalter „Automatisch freistellen“. Ist er aus, wird das Modell nie geladen. */
export function CutoutSwitch() {
  const [enabled, setEnabled] = useState<boolean>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    isAutoCutoutEnabled()
      .then(setEnabled)
      .catch((caught: unknown) => {
        setError(errorMessage(caught));
      });
  }, []);

  return (
    <div>
      <label className="check">
        <input
          type="checkbox"
          checked={enabled ?? true}
          disabled={enabled === undefined}
          onChange={(event) => {
            const next = event.target.checked;
            setEnabled(next);
            setAutoCutoutEnabled(next).catch((caught: unknown) => {
              setEnabled(!next);
              setError(errorMessage(caught));
            });
          }}
        />
        <span>Automatisch freistellen</span>
      </label>
      <p className="note">
        Entfernt beim Erfassen den Hintergrund des Fotos, ganz auf dem Gerät. Beim ersten Mal werden
        einmalig ca. {String(BACKGROUND_REMOVAL_DOWNLOAD_MB)} MB geladen; danach klappt es auch ohne
        Netz. Ist der Schalter aus, wird nichts geladen.
      </p>
      {error !== undefined && (
        <p className="note note--error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
