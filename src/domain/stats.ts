// Statistik: welche Teile lange nicht getragen wurden. Alles wird aus den Trage-Einträgen berechnet.
import type { Category, Garment, GarmentStat, WearEntry } from './model.ts';
import { summarizeWear } from './wear.ts';

/**
 * Alle Teile (auf Wunsch nur einer Kategorie), nie getragene zuerst, danach nach „Tage ungetragen“
 * absteigend. Bei Gleichstand kommt das ältere Teil zuerst.
 */
export function garmentStats(
  garments: readonly Garment[],
  entries: readonly WearEntry[],
  today: string,
  category?: Category,
): GarmentStat[] {
  const summaries = summarizeWear(garments, entries, today);
  const stats: GarmentStat[] = [];
  for (const garment of garments) {
    const summary = summaries.get(garment.id);
    if (summary && (category === undefined || garment.category === category)) {
      stats.push({ garment, summary });
    }
  }
  return stats.sort(
    (a, b) =>
      Number(b.summary.neverWorn) - Number(a.summary.neverWorn) ||
      b.summary.daysUnworn - a.summary.daysUnworn ||
      a.garment.createdAt.localeCompare(b.garment.createdAt) ||
      a.garment.id.localeCompare(b.garment.id),
  );
}
