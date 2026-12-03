import { useCallback, useEffect, useState } from 'react';
import type { WearEntry } from '../domain/model.ts';
import { listWearEntries } from '../storage/wearEntries.ts';
import { errorMessage } from './errorMessage.ts';

interface WearEntriesState {
  entries: WearEntry[] | undefined;
  error: string | undefined;
  reload: () => Promise<void>;
}

/** Alle Trage-Einträge, ältester zuerst. */
export function useWearEntries(): WearEntriesState {
  const [entries, setEntries] = useState<WearEntry[]>();
  const [error, setError] = useState<string>();

  const reload = useCallback(async () => {
    try {
      setEntries(await listWearEntries());
      setError(undefined);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { entries, error, reload };
}
