# ADR 0004: Vorschläge

**Status:** angenommen (Phase 4)

## Entscheidungen

- **Engine in `domain/outfits.ts`:** `suggestOutfits(request)` bekommt Teile, Trage-Einträge, Anlass,
  Temperatur, das heutige Datum und einen Seed und liefert bis zu drei bewertete Vorschläge sowie
  `problems` (was fehlt). Kein `Date.now()`, kein `Math.random()`; Zufall kommt aus
  `domain/random.ts` (mulberry32, fester Startwert).
- **Kandidaten und Filter:** Oberteil + Unterteil + Schuhe, bei „Mild“ und „Kalt“ zusätzlich ein
  Überzieher. Gibt es mindestens einen passenden Überzieher, bekommt jedes Outfit einen; „wenn
  einer passt“ heißt also: er besteht die Filter. Hart gefiltert wird nach Formalität
  (Bereich des Anlasses) und Wärme (bei „Warm“ keine warmen Teile, bei „Kalt“ keine leichten).
  Bei „Warm“ gibt es nie einen Überzieher.
- **Bewertung** (alle Gewichte in `config.ts` unter `OUTFIT_WEIGHTS`):
  - Farbharmonie: Neutrale Farben zählen nicht; bis zu zwei verschiedene bunte Farben im Outfit
    geben +1, jede weitere −2.
  - Stimmigkeit: +1, wenn die Formalitäten höchstens 1 auseinander liegen.
  - Lieblingsteil: +0,4 je Teil.
  - Vergessenheit: je Teil `log(1 + Tage seit zuletzt getragen)`, für nie getragene seit dem Anlegen.
  - Wiederholung: −10 für dieselbe Kombination aus Oberteil, Unterteil und Schuhen in den letzten
    14 Tagen (heute und der 14. Tag davor zählen noch dazu); −0,8 je Teil, das gestern oder
    vorgestern getragen wurde.
  - Zufallsanteil: bis zu 0,35 je Teil aus dem Seed.
- **Auswahl:** Das beste Outfit kommt zuerst; jedes weitere teilt höchstens ein Teil (auch den
  Überzieher) mit den schon gewählten. Gibt es weniger als drei, steht in `problems`, wie viele es
  sind. Fehlt eine Kategorie ganz, ist die Liste leer und die Meldung nennt den Grund
  („Noch keine Schuhe im Schrank.“, „Keine Schuhe für Arbeit.“,
  „Keine Schuhe für Arbeit bei warmem Wetter.“).
- **Seed und „Neue Vorschläge“:** Der Zufallsanteil je Teil entscheidet bei Gleichstand und sorgt
  dafür, dass ein neuer Seed eine andere Auswahl liefert, ohne die Reihenfolge der Gründe
  umzuwerfen (Vergessenheit wiegt weit mehr). Die Teile werden vor dem Würfeln nach Kennung
  sortiert, damit die Reihenfolge der Eingabe nichts ändert. Die UI zieht den Seed mit
  `Math.random()` und merkt ihn nicht.
- **Geschwindigkeit:** Alle Kombinationen (bei 50/30/15/10 Teilen rund 225 000) werden in einer
  Schleife über Zahlenfelder bewertet: Farben als Bits, Formalität als Min/Max, Teilwerte vorab
  summiert, wiederholte Kombinationen in einer Menge. Die Auswahl sind drei lineare Durchläufe,
  kein Sortieren. Ergebnis: etwa 15 bis 20 ms je Aufruf; ein Test fordert unter 100 ms.
- **Berechnet statt gespeichert:** `domain/wear.ts` (`summarizeWear`) liefert letztes Tragen,
  Anzahl und Tage ungetragen je Teil aus den Trage-Einträgen. Die Engine nutzt es; Phase 5 nutzt
  dasselbe für die Statistik. `domain/dates.ts` rechnet mit Kalendertagen und kennt das heutige
  Datum nur als Parameter.
- **Temperatur:** `Temperature` ist `warm` | `mild` | `cold` (Bezeichner englisch, Anzeige
  „Warm“, „Mild“, „Kalt“). Die Vorgabe richtet sich nach dem Monat (`TEMPERATURE_BY_MONTH`:
  Nov bis Feb kalt, Mär bis Mai und Sep/Okt mild, Jun bis Aug warm) und wird nicht gemerkt.
- **Datenbank Version 2:** neue Tabellen `occasions` und `settings`. Eine bestehende
  Version-1-Datenbank wird migriert (`upgrade` legt die drei Vorgabe-Anlässe an, alles andere
  bleibt); eine ganz neue Datenbank bekommt sie über `populate`. Das ist die erste echte Migration;
  der Test legt eine Version-1-Datenbank mit Teil, Bildern und Eintrag an und öffnet sie mit dem
  neuen Code.
- **Anlässe:** `Occasion` (Name, Bereich `min` bis `max`) und seine Prüfung. Anlegen, ändern,
  löschen und laden in `storage/occasions.ts`; der letzte Anlass kann nicht gelöscht werden, weil die
  Vorschläge immer einen brauchen. Die Liste ist nach Formalität sortiert. Bearbeiten in den
  Einstellungen (`OccasionsEditor`): Name und zwei Auswahlfelder „Von“/„Bis“, die sich gegenseitig
  in Ordnung halten.
- **Letzter Anlass** liegt in der Tabelle `settings` (`storage/settings.ts`), nicht im
  `localStorage`, damit später auch das Backup alles an einer Stelle hat.
- **Heute-Seite:** Anlass- und Temperatur-Auswahl, drei Vorschläge als Reihen von Vorschaubildern
  mit Kategorie und einem Satz dazu, warum das Teil dran ist („Noch nie getragen“, „Seit 45 Tagen
  nicht getragen“), und „Neue Vorschläge“. Gründe und fehlende Teile stehen als kurze Sätze darüber.

## Abhängigkeiten und ihre Begründung

Keine neuen.

## Geprüft

- `npm run check` grün (190 Tests). Engine-Tests: drei Vorschläge mit richtigen Kategorien,
  Sortierung, höchstens ein gemeinsames Teil (30 Seeds), gleicher Seed gleiches Ergebnis (auch bei
  umgedrehter Eingabe), anderer Seed andere Auswahl, Filter nach Formalität und Wärme,
  Überzieher nur bei mild/kalt, Meldungen für fehlende Teile und zu wenige Vorschläge, jeder
  Teilwert der Bewertung einzeln gegen die Gewichte nachgerechnet (Farben, Stimmigkeit, Lieblingsteil,
  Vergessenheit, Wiederholung inklusive Tag 14/15, gestern/vorgestern), ein lange ungetragenes
  Oberteil steht in 40 von 40 Seeds im ersten Vorschlag, ein gerade getragenes in weniger als 5, und
  der Zeittest mit 50/30/15/10 Teilen.
- Im Browser (375 × 812): Eine echte Version-1-Datenbank aus Phase 3 mit rund 200 Teilen wurde beim
  Öffnen auf Version 2 gehoben; Teile und Fotos blieben, die drei Anlässe waren da. Heute zeigt im
  Dezember „Kalt“ vorgewählt, drei Vorschläge mit je vier Teilen; „Neue Vorschläge“ ändert sie;
  „Warm“ lässt den Überzieher weg; „Feiern“ ohne passende Teile nennt je Kategorie, was fehlt; der
  zuletzt gewählte Anlass ist nach dem Neuladen wieder gewählt; ein Anlass lässt sich in den
  Einstellungen umbenennen und sein Bereich ändern.

**Nicht geprüft:** das Aussehen und die Bedienung auf dem echten iPhone, und ob die Vorschläge für
deinen echten Schrank „gut“ wirken – die Gewichte sind Annahmen und lassen sich in `config.ts`
nachschärfen.

## Bekannte Punkte

- Der Zufallsanteil (0,35 je Teil) kann bei sehr ähnlichen Teilen die Reihenfolge ändern; bei klaren
  Unterschieden in der Vergessenheit nicht.
- Der heutige Tag wird beim Öffnen der Seite festgelegt; über Mitternacht hinweg offene Seiten
  rechnen bis zum nächsten Öffnen mit dem alten Datum.
- Das Erstellungsdatum nie getragener Teile wird in die Ortszeit des Geräts umgerechnet; eine
  Reise über Zeitzonen kann den Tag um 1 verschieben.
- Die Engine prüft nur Kombinationen nach den Regeln aus dem Auftrag; Muster, Stoffe oder Anlässe
  über die Formalität hinaus kennt sie nicht.
