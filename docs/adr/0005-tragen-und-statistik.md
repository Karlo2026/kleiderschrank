# ADR 0005: Tragen und Statistik

**Status:** angenommen (Phase 5)

## Entscheidungen

- **„Das ziehe ich an“** unter jedem Vorschlag legt einen Trage-Eintrag mit Quelle `suggestion`
  und dem heutigen Datum an. Danach zeigt die Karte „Eingetragen“, die Vorschläge bleiben stehen
  (sie ordnen sich nicht sofort um), und oben erscheint „Für heute eingetragen.“ mit **Rückgängig**.
  Rückgängig löscht genau diesen Eintrag. Erst „Neue Vorschläge“ oder ein Wechsel von Anlass oder
  Temperatur lädt die Einträge neu, sodass die Engine das Getragene kennt (Wiederholungs-Malus,
  Vergessenheit).
- **„Selbst wählen“** (Seite `ManualOutfit`): Teile im Raster antippen (höchstens 10, Filter nach
  Kategorie), „Für heute eintragen (n)“ speichert einen Eintrag mit Quelle `manual`. Auch hier
  kommt oben „Rückgängig“. Eingetragen wird zunächst immer für heute (frühere Tage: siehe [ADR 0008](0008-fruehere-tage.md)).
- **Statistik** (`domain/stats.ts`, `garmentStats`): alle Teile, auf Wunsch einer Kategorie, nie
  getragene zuerst (die am längsten angelegten ganz oben), danach nach „Tage ungetragen“
  absteigend. Alles kommt aus `summarizeWear` (siehe ADR 0004); gespeichert wird nichts. Dasselbe
  Typ-Paar `GarmentStat` (Teil + Zusammenfassung) dient der Statistik und den Teilen eines Vorschlags,
  der frühere Typ `OutfitPart` entfiel.
- **Anzeige:** je Teil Vorschaubild, Titel, „Noch nie getragen“ / „Seit n Tagen nicht getragen“
  und die Anzahl getragen. Der Satz dazu steht in `ui/wornText.ts` und wird auch auf „Heute“
  benutzt.
- **Verlauf** (Statistik → „Verlauf“): alle Einträge, neueste zuerst, mit Datum, Quelle und den
  Teilen. Gelöschte Teile erscheinen als „Gelöscht“. **Löschen** fragt nach und nennt, was passiert:
  Der Eintrag verschwindet, die Teile bleiben, zählen aber nicht mehr als getragen.
- **Gelöschte Teile:** Die Statistik ignoriert Einträge mit fehlenden Teilen; die Einträge selbst
  bleiben gültig (Phase 2).
- **Aufräumen:** Die Platzhalterseite `EmptyPage` ist weg, alle vier Bereiche haben Inhalt. Die
  Bezeichnung der Quellen („Vorschlag“, „Selbst zusammengestellt“) steht in `config.ts`.

## Abhängigkeiten und ihre Begründung

Keine neuen.

## Geprüft

- `npm run check` grün (197 Tests): `garmentStats` mit Reihenfolge, Zählung, Filter, gelöschten
  Teilen und Gleichstand; ein Test mit echten gespeicherten Daten (`fake-indexeddb`) legt Teile und
  Einträge an und prüft, dass Anzahl, letztes Tragen und Tage ungetragen mit den Einträgen
  übereinstimmen – auch nach dem Löschen eines Eintrags und eines Teils.
- Im Browser (375 × 812): „Das ziehe ich an“ → „Eingetragen“ und Hinweis mit „Rückgängig“;
  „Selbst wählen“ mit zwei Teilen → Eintrag; Statistik zeigt nie getragene Teile oben, die
  getragenen unten mit „Heute schon getragen“, die Summe der Anzahlen ist gleich der Summe der
  Teile in den Einträgen (6); Verlauf zeigt beide Einträge; Löschen fragt nach und nennt die Folgen,
  danach stimmt die Summe (4).

**Nicht geprüft:** Bedienung auf dem echten iPhone; ein Eintrag für einen früheren Tag war in Phase 5 nicht
vorgesehen (nachgerüstet in ADR 0008).

## Bekannte Punkte

- „Rückgängig“ gilt nur für den letzten Eintrag dieser Sitzung auf „Heute“; ältere Einträge löscht
  man im Verlauf.
- Wer nach Mitternacht trägt, was er davor angezogen hat, trägt es als neuen Tag ein; das Datum ist
  das beim Öffnen der Seite.
- Mehrere Tipps auf „Das ziehe ich an“ für verschiedene Vorschläge erzeugen mehrere Einträge am
  selben Tag (erlaubt); „Rückgängig“ nimmt dann nur den letzten zurück.
