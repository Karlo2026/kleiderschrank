import { useEffect, useState } from 'react';
import { dismissInstallHint, isInstallHintDismissed } from '../storage/settings.ts';

/** Läuft die Seite in einem iPhone-Browser statt als App vom Home-Bildschirm? */
function isIphoneBrowserTab(): boolean {
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;
  return /iPhone|iPod/.test(navigator.userAgent) && !standalone;
}

/**
 * Beim ersten Start im Safari-Browser: erklärt, wie die App auf den Home-Bildschirm kommt, und dass
 * die App dort einen eigenen Speicher hat. In der installierten App und anderswo erscheint nichts.
 */
export function InstallHint() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isIphoneBrowserTab()) {
      return;
    }
    isInstallHintDismissed()
      .then((dismissed) => {
        setVisible(!dismissed);
      })
      .catch(() => {
        // Ohne Speicher lieber keinen Hinweis als einen kaputten.
      });
  }, []);

  if (!visible) {
    return null;
  }
  return (
    <aside className="hint" aria-label="Zum Home-Bildschirm hinzufügen">
      <h2 className="hint__title">Lege die App auf den Home-Bildschirm</h2>
      <ol className="hint__steps">
        <li>Tippe unten in Safari auf das Teilen-Symbol.</li>
        <li>Wähle „Zum Home-Bildschirm“.</li>
        <li>Starte die App künftig von dort.</li>
      </ol>
      <p className="hint__note">
        Wichtig: Die App auf dem Home-Bildschirm hat einen eigenen Speicher. Was du hier im Browser
        anlegst, siehst du dort nicht. Fange deshalb erst dort an.
      </p>
      <button
        type="button"
        className="button"
        onClick={() => {
          setVisible(false);
          void dismissInstallHint();
        }}
      >
        Verstanden
      </button>
    </aside>
  );
}
