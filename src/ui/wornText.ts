import type { WearSummary } from '../domain/model.ts';

/** Kurzer Satz dazu, wie lange ein Teil ungetragen ist. */
export function wornText(summary: WearSummary): string {
  if (summary.neverWorn) {
    return 'Noch nie getragen';
  }
  if (summary.daysUnworn === 0) {
    return 'Heute schon getragen';
  }
  if (summary.daysUnworn === 1) {
    return 'Gestern getragen';
  }
  return `Seit ${String(summary.daysUnworn)} Tagen nicht getragen`;
}
