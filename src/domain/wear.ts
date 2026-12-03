// Was sich aus den Trage-Einträgen über jedes Teil ergibt. Nichts davon wird gespeichert.
import { daysBetween, localDateOf } from './dates.ts';
import type { Garment, WearEntry, WearSummary } from './model.ts';

/**
 * Letztes Tragen, Anzahl und Tage ungetragen je Teil. Einträge mit Teilen, die es nicht mehr gibt,
 * werden dafür ignoriert. Für nie getragene Teile zählen die Tage seit dem Anlegen.
 */
export function summarizeWear(
  garments: readonly Garment[],
  entries: readonly WearEntry[],
  today: string,
): Map<string, WearSummary> {
  const lastWorn = new Map<string, string>();
  const counts = new Map<string, number>();
  for (const entry of entries) {
    for (const id of entry.garmentIds) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
      const last = lastWorn.get(id);
      if (last === undefined || entry.date > last) {
        lastWorn.set(id, entry.date);
      }
    }
  }
  const summaries = new Map<string, WearSummary>();
  for (const garment of garments) {
    const last = lastWorn.get(garment.id);
    const since = last ?? localDateOf(new Date(garment.createdAt));
    summaries.set(garment.id, {
      lastWorn: last,
      count: counts.get(garment.id) ?? 0,
      daysUnworn: Math.max(0, daysBetween(since, today)),
      neverWorn: last === undefined,
    });
  }
  return summaries;
}
