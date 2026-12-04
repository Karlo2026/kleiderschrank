// Rechnen mit lokalen Kalendertagen (`YYYY-MM-DD`). Das heutige Datum kommt immer als Parameter.

const MILLIS_PER_DAY = 86_400_000;

function toUtcDay(date: string): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/** Tage von `from` bis `to`; negativ, wenn `to` früher liegt. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcDay(to) - toUtcDay(from)) / MILLIS_PER_DAY);
}

/** Der Kalendertag eines Zeitpunkts in der Zeitzone des Geräts, als `YYYY-MM-DD`. */
export function localDateOf(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Liegt `date` nach `today`? Einträge fürs Tragen gibt es nur für heute und früher. */
export function isAfterToday(date: string, today: string): boolean {
  return daysBetween(today, date) > 0;
}
