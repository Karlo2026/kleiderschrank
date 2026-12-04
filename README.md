# Kleiderschrank

Web-App (PWA) fürs iPhone: Kleidung fotografieren, Outfit-Vorschläge bekommen und sehen, was ich
lange nicht getragen habe. Alles bleibt lokal auf dem Gerät – kein Server, kein Konto, kein Foto
verlässt das Handy.

Regeln und Phasenplan: [Auftrag](docs/auftrag.md).

## Stand

- **Phase 8 „Automatisch freistellen und Farben erkennen“ fertig**
  ([ADR 0010](docs/adr/0010-freistellen-und-farben.md)): Beim Erfassen entfernt die App den
  Hintergrund des Fotos auf dem Gerät und schlägt die Farben vor (mit Anteil, änderbar). Vorschau
  mit „Freigestellt“/„Original“ und „Passt“/„Original behalten“; schon freigestellte, eingefügte
  Motive überspringen das Modell. Der Schalter „Automatisch freistellen“ in den Einstellungen kann
  alles abschalten. Das Modell (ca. 55 MB) wird erst beim ersten Freistellen geladen und bleibt dann
  im Cache, sodass es auch offline klappt. Lizenz der Freistell-Bibliothek: AGPL (siehe unten).
- Notizfeld ([ADR 0009](docs/adr/0009-notizfeld.md)): Jedes Teil kann eine freiwillige Notiz
  haben, im Formular erfassbar und in der Detailansicht sichtbar.
- Frühere Tage eintragen ([ADR 0008](docs/adr/0008-fruehere-tage.md)): Bei „Selbst wählen“
  gibt es ein Datumsfeld; eingetragen werden kann heute oder ein früherer Tag.
- Phase 7 „Feinschliff fürs iPhone“ fertig ([ADR 0007](docs/adr/0007-feinschliff-iphone.md)):
  Im Safari-Browser erklärt ein Hinweis, wie die App auf den Home-Bildschirm kommt und dass sie dort
  einen eigenen Speicher hat. Ein leerer Schrank zeigt eine kurze Anleitung. Kleine iPhones
  (667 pt Höhe), Tippflächen und „Bewegung reduzieren“ sind geprüft, der Produktions-Build läuft
  vollständig offline. **Alle sieben Phasen sind abgeschlossen.**
- Phase 6 „Backup und Datenpflege“ fertig ([ADR 0006](docs/adr/0006-backup-und-datenpflege.md)):
  In den Einstellungen erstellst du ein Backup als ZIP (Daten und Fotos) und gibst es über das
  Teilen-Menü aus; „Backup einspielen“ prüft die Datei streng, fragt nach und ersetzt den Stand
  ganz oder gar nicht. Die Einstellungen zeigen den belegten Platz, „Heute“ erinnert nach 30 Tagen
  ohne Backup.
- Phase 5 „Tragen und Statistik“ fertig ([ADR 0005](docs/adr/0005-tragen-und-statistik.md)):
  Ein Vorschlag lässt sich mit „Das ziehe ich an“ eintragen, eigene Outfits mit „Selbst wählen“;
  „Rückgängig“ nimmt den letzten Eintrag zurück. Die Statistik zeigt alle Teile nach Tagen
  ungetragen (nie getragene zuerst) mit Anzahl und Kategorie-Filter, der Verlauf listet die
  Einträge und lässt sie löschen.
- Phase 4 „Vorschläge“ fertig ([ADR 0004](docs/adr/0004-vorschlaege.md)): Die Seite „Heute“
  zeigt drei Outfit-Vorschläge für den gewählten Anlass und die Temperatur (nach Monat
  vorgewählt); lange nicht getragene Teile werden bevorzugt, kürzlich getragene Kombinationen
  vermieden. Anlässe lassen sich in den Einstellungen bearbeiten. Die Datenbank ist auf
  Version 2 migriert.
- Phase 3 „Erfassen und Schrank“ fertig
  ([ADR 0003](docs/adr/0003-erfassen-und-schrank.md)): Teile mit Foto anlegen (Kamera, Mediathek
  oder Einfügen aus der Zwischenablage), im Schrank als Raster mit Kategorie-Filter ansehen,
  ändern, als Lieblingsteil markieren und mit Rückfrage löschen. Fotos werden verkleinert und
  neu kodiert, dabei fallen EXIF-Daten weg.
- Phase 2 „Datenmodell und Speicher“ fertig
  ([ADR 0002](docs/adr/0002-datenmodell-und-speicher.md)): Typen, Konstanten und Prüfungen in
  `domain/`, die Dexie-Datenbank `kleiderschrank` (Version 1) und die Zugriffsfunktionen für Teile,
  Bilder und Trage-Einträge in `storage/`, alles mit `fake-indexeddb` getestet. Die Einstellungen
  zeigen, ob der Browser den Speicher dauerhaft sichert.
- Phase 1 „Grundgerüst“ fertig ([ADR 0001](docs/adr/0001-grundgeruest.md)): Die App startet,
  zeigt die vier leeren Bereiche (Heute, Schrank, Statistik, Einstellungen) und läuft nach dem
  ersten Laden offline. Schichtregeln, Content Security Policy und der Veröffentlichungs-Workflow
  stehen.

## Befehle

| Befehl                 | Wirkung                                                                      |
| ---------------------- | ---------------------------------------------------------------------------- |
| `npm install`          | Abhängigkeiten installieren (Node ≥ 24)                                      |
| `npm run dev`          | Entwicklungsserver (ohne CSP, ohne Service Worker)                           |
| `npm run build`        | Typprüfung und Produktions-Build nach `dist/`                                |
| `npm run preview`      | Produktions-Build lokal ausliefern (mit CSP und Service Worker)              |
| `npm test`             | Tests (Vitest)                                                               |
| `npm run typecheck`    | TypeScript im Strict-Modus                                                   |
| `npm run lint`         | ESLint mit `strictTypeChecked` und den Schichtregeln                         |
| `npm run format`       | Prettier schreibt die Formatierung                                           |
| `npm run format:check` | Prettier prüft nur                                                           |
| `npm run knip`         | findet ungenutzte Dateien, Exporte und Abhängigkeiten                        |
| `npm run check`        | typecheck, lint, format:check, test und knip nacheinander (Ende jeder Phase) |

## Aufbau

```
src/
  domain/    reine Logik ohne Browser-APIs (Typen, Prüfungen, Outfit-Engine, Statistik, Konstanten)
  storage/   einzige Stelle mit IndexedDB (Dexie)
  images/    Fotos einlesen, verkleinern, Metadaten entfernen
  ui/        React-Seiten und -Komponenten
tests/       Tests für das Werkzeug selbst (Schichtregeln)
```

Die Abhängigkeiten zwischen den Ordnern erzwingt ESLint (`eslint.layers.ts`), ein Test prüft die
Regeln.

## App aufs iPhone

Die App liegt nach einem Push auf `main` unter
`https://karlo2026.github.io/kleiderschrank/` (GitHub Pages, Workflow
`.github/workflows/pages.yml`: erst `npm audit` und Tests, dann Build und Veröffentlichung).

**Installieren**

1. Die Adresse in **Safari** öffnen (nicht in einer anderen App).
2. Unten auf das Teilen-Symbol tippen, **„Zum Home-Bildschirm“** wählen und bestätigen.
3. Die App ab jetzt **vom Home-Bildschirm** starten. Beim ersten Öffnen lädt sie sich komplett
   ins Gerät; danach funktioniert sie auch ohne Netz.

**Wichtig zum Speicher**

- Alles bleibt auf dem Gerät. Es gibt keinen Server und kein Konto, kein Foto verlässt das Handy.
- Die Home-Bildschirm-App hat einen **eigenen Speicher**, getrennt von Safari. Was du im
  Browser-Tab anlegst, erscheint dort nicht. Lege deshalb alles erst in der Home-Bildschirm-App an.
  Wer doch zuerst im Browser angefangen hat, nimmt ein Backup im Browser (Einstellungen → Backup
  erstellen) und spielt es in der Home-Bildschirm-App ein (Backup einspielen).
- Wird die App vom Home-Bildschirm gelöscht, sind die Daten weg. Mach regelmäßig ein **Backup**
  (Einstellungen → Backup erstellen → „Sichern oder teilen“ → „In Dateien sichern“, z. B. in iCloud
  Drive). Nach 30 Tagen ohne Backup erinnert die App auf „Heute“.

**Neue Version**

Beim Öffnen holt die App eine neue Version im Hintergrund. Sie ist beim nächsten Start aktiv;
schließe die App dazu einmal vollständig (im App-Wechsler nach oben wischen) und öffne sie neu.

**Foto freistellen und Farben**

Die App entfernt den Hintergrund selbst und schlägt die Farben vor; beides lässt sich vor dem
Speichern ändern („Original behalten“, Farb-Chips antippen). Beim ersten Mal fragt sie, ob sie das
Modell laden darf (einmalig ca. 55 MB, am besten im WLAN, vor dem ersten Gebrauch unterwegs). Danach
klappt das Freistellen auch ohne Netz. Wer es nicht will, schaltet „Automatisch freistellen“ in den
Einstellungen aus; dann wird nichts geladen. Fotos mit Kunstlicht und Schatten verfälschen die
Farbvorschläge: am besten bei Tageslicht auf ruhigem Untergrund fotografieren.

Ein in der Fotos-App freigestelltes Motiv geht weiterhin: Foto öffnen, Motiv gedrückt halten,
„Kopieren“, beim neuen Teil auf „Einfügen“ tippen. Das braucht kein Modell.

## Lizenz

Das automatische Freistellen nutzt `@imgly/background-removal` samt Modell. Beide stehen unter der
**GNU AGPL v3**. Das Repository ist öffentlich, der Quelltext der veröffentlichten App ist für jeden
einsehbar. Wer die App weitergibt oder als Dienst anbietet, muss die AGPL für das Ganze beachten
(Einzelheiten und Versionswahl: [ADR 0010](docs/adr/0010-freistellen-und-farben.md)).
