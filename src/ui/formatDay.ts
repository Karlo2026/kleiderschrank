/** Ein lokales Datum `JJJJ-MM-TT` als lesbarer Text, z. B. „Do., 3. Dezember 2026“. */
export function formatDay(date: string): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('de-DE', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
