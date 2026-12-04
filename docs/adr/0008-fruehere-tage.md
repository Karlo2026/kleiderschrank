# ADR 0008: Eintragen früherer Tage

**Status:** angenommen (Erweiterung nach Phase 7, auf Wunsch)

## Entscheidungen

- **Datumsfeld bei „Selbst wählen“:** Über den Teilen steht „Für welchen Tag?“ mit einem
  Datumsfeld (`<input type="date">`, vorbelegt mit heute, `max` = heute). Der Eintrag bekommt dieses
  Datum; die Quelle bleibt `manual`. Der Knopf heißt jetzt „Eintragen (n)“.
- **Keine Einträge in der Zukunft:** `isAfterToday` (`domain/dates.ts`, getestet) sperrt den Knopf und
  zeigt „Wähle heute oder einen früheren Tag.“; ein leeres oder ungültiges Datum sperrt ihn ebenfalls.
  Der Speicher prüft weiter nur, dass es das Datum im Kalender gibt (Phase 2).
- **Vorschläge bleiben bei heute.** „Das ziehe ich an“ trägt weiter den heutigen Tag ein, weil ein
  Vorschlag für heute gemacht ist; frühere Tage trägt man über „Selbst wählen“ ein.
- **Hinweis nach dem Eintragen:** „Für heute eingetragen: n Teile.“ bzw. „Für Di., 1. Dezember 2026
  eingetragen: n Teile.“, jeweils mit „Rückgängig“.
- **Folgen für die Berechnung:** Keine. Statistik, Vergessenheit und Wiederholungs-Malus rechnen
  aus den Daten der Einträge, nicht aus der Reihenfolge des Anlegens. Ein nachgetragener Tag zählt
  also wie ein damals gemachter Eintrag; der Verlauf sortiert nach Datum.

## Abhängigkeiten und ihre Begründung

Keine neuen.

## Geprüft

- `npm run check` grün (Test für `isAfterToday`).
- Im Browser (375 × 812): Zwei Teile für drei Tage zuvor eingetragen; das Zukunftsdatum sperrt den
  Knopf mit Meldung; der Hinweis nennt den Tag; der Verlauf zeigt den Eintrag mit diesem Datum; die
  Statistik zeigt die beiden Teile mit „Seit 3 Tagen nicht getragen“ und Anzahl 1.

**Nicht geprüft:** die iPhone-Datumsauswahl (Safari zeigt ein eigenes Rad); dass sie sich an `max`
hält, ist Sache von Safari, die App sperrt zusätzlich selbst.

## Bekannte Punkte

- Ein nachgetragener Eintrag erscheint in den Vorschlägen erst nach „Neue Vorschläge“ oder einem
  Wechsel von Anlass oder Temperatur, damit sich die Seite nicht unter den Fingern umordnet.
- Ein Eintrag lässt sich für einen Tag vor dem Anlegen eines Teils machen; das ist erlaubt.
