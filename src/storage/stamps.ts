// Kennzeichen für neue Datensätze: zufällige Kennung und Erstellzeitpunkt.

/** Neue Kennung, nie hochgezählt. */
export function newId(): string {
  return crypto.randomUUID();
}

/** Aktueller Zeitpunkt als ISO-8601-Text in UTC. */
export function nowIso(): string {
  return new Date().toISOString();
}
