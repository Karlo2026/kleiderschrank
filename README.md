# Kleiderschrank

Web-App (PWA) fürs iPhone: Kleidung fotografieren, Outfit-Vorschläge bekommen und sehen, was ich
lange nicht getragen habe. Alles bleibt lokal auf dem Gerät – kein Server, kein Konto, kein Foto
verlässt das Handy.

Regeln und Phasenplan: [Auftrag](docs/auftrag.md).

## Stand

- **Phase 6 „Backup und Datenpflege“ fertig** ([ADR 0006](docs/adr/0006-backup-und-datenpflege.md)):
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
- Als Nächstes: Phase 7 „Feinschliff fürs iPhone“.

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
`.github/workflows/pages.yml`).

1. Die Adresse in **Safari** öffnen.
2. Teilen-Symbol antippen, **„Zum Home-Bildschirm“** wählen.
3. Die App vom Home-Bildschirm aus starten. Nach dem ersten Laden funktioniert sie auch ohne Netz.

Die Home-Bildschirm-App hat einen **eigenen Speicher**, getrennt von Safari: Teile, die du im
Browser-Tab anlegst, erscheinen dort nicht. Lege deshalb alles erst in der Home-Bildschirm-App an.
