import { useCallback, useEffect, useState } from 'react';
import type { Garment } from '../domain/model.ts';
import { listGarments } from '../storage/garments.ts';
import { errorMessage } from './errorMessage.ts';

interface GarmentsState {
  garments: Garment[] | undefined;
  error: string | undefined;
  /** Lädt die Liste neu, z. B. nach Anlegen, Ändern oder Löschen. */
  reload: () => Promise<void>;
}

/** Alle Teile (ohne Bilder), solange die Seite sichtbar ist. */
export function useGarments(): GarmentsState {
  const [garments, setGarments] = useState<Garment[]>();
  const [error, setError] = useState<string>();

  const reload = useCallback(async () => {
    try {
      setGarments(await listGarments());
      setError(undefined);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { garments, error, reload };
}
