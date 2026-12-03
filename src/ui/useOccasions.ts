import { useCallback, useEffect, useState } from 'react';
import type { Occasion } from '../domain/model.ts';
import { listOccasions } from '../storage/occasions.ts';
import { errorMessage } from './errorMessage.ts';

interface OccasionsState {
  occasions: Occasion[] | undefined;
  error: string | undefined;
  reload: () => Promise<void>;
}

/** Alle Anlässe, von leger bis festlich. */
export function useOccasions(): OccasionsState {
  const [occasions, setOccasions] = useState<Occasion[]>();
  const [error, setError] = useState<string>();

  const reload = useCallback(async () => {
    try {
      setOccasions(await listOccasions());
      setError(undefined);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { occasions, error, reload };
}
