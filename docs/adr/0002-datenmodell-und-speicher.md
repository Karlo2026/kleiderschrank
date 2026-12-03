# ADR 0002: Datenmodell und Speicher

**Status:** angenommen (Phase 2)

## Entscheidungen

- **Typen und Listen je einmal.** Alle fachlichen Typen stehen in `domain/model.ts`; Kategorien,
  Farbpalette, Wärmestufen, Formalitätsstufen, Quellen und Grenzwerte in `domain/config.ts`. Die
  Typen `Category`, `ColorId`, `Warmth`, `Formality` und `WearSource` werden aus diesen Listen
  abgeleitet, damit keine Liste ein zweites Mal im Code steht. Die Farben tragen ein Kennzeichen
  `neutral` und einen Farbwert für die spätere Anzeige.
- **Zeitpunkte als Text.** `createdAt` ist ein ISO-8601-Text in UTC, `date` ein lokales Datum
  `JJJJ-MM-TT`. Beides lässt sich ohne Umwandlung ins Backup schreiben und prüfen.
- **Nur, was Phase 2 braucht.** `Occasion` und seine Prüfung kommen in Phase 4, wo Anlässe zum
  ersten Mal vorkommen. Das ist zugleich der erste echte Fall für eine Dexie-Migration (Version 2
  mit neuer Tabelle).
- **Prüfungen in `domain/validate.ts`**, handgeschrieben: Jede Funktion liefert `Result<T>`
  (`ok` mit Wert oder `error` mit deutscher Meldung, die das Feld nennt). Jedes Feld wird geprüft,
  unbekannte Felder werden abgelehnt, auch bei Kennungen (UUID), Zeitpunkten und Kalenderdaten
  (kein 30. Februar). Dieselben Prüfungen gelten für Eingaben und für alles, was aus der
  Datenbank gelesen wird; Phase 6 nutzt sie für den Backup-Import.
- **Datenbank `kleiderschrank`, Version 1** (`storage/db.ts`) mit den Tabellen `garments`,
  `images` (Schlüssel `garmentId`) und `wearEntries`. Es gibt bewusst keine Indizes außer dem
  Schlüssel: Es sind wenige hundert Datensätze, Sortieren und Filtern geschieht im Speicher, und
  so fällt ein beschädigter Datensatz auf (ein Index würde ihn stillschweigend auslassen). Spätere
  Änderungen kommen als neue `db.version(n)` mit `upgrade`.
- **Zugriffsfunktionen** (`storage/garments.ts`, `images.ts`, `wearEntries.ts`):
  - Teil anlegen (auf Wunsch mit Bildern in einer Transaktion – ganz oder gar nicht), ändern
    (ersetzt alle Angaben, Kennung und Erstellzeitpunkt bleiben), löschen (samt Bildern, in einer
    Transaktion), laden einzeln und als Liste (ohne Bilder).
  - Bilder speichern (ersetzt vorhandene) und laden; nur JPEG, nicht leer.
  - Trage-Einträge anlegen (alle Teile müssen es geben), löschen, laden (nach Datum sortiert).
  - Gelöschte Teile lassen Trage-Einträge unberührt.
  - Kennung mit `crypto.randomUUID()`, Zeitpunkt beim Anlegen (`storage/stamps.ts`).
- **Fehler mit deutscher Meldung** (`storage/errors.ts`): `StorageError` mit Art
  `invalid-data`, `not-found`, `quota` oder `unavailable`. Ein `QuotaExceededError` führt zu
  „Der Speicher auf diesem Gerät ist voll. Es wurde nichts geändert …“; die Transaktion wurde
  zurückgerollt, der alte Stand bleibt. Beschädigte Daten führen zu einer klaren Meldung statt
  zu einem Absturz.
- **Bilder in einer eigenen Tabelle** wie im Auftrag. Listen laden nur `garments`. Browser lesen
  Blobs aus IndexedDB beim Laden eines Datensatzes nur als Verweis; ob das Raster mit 200 Teilen
  trotzdem flüssig bleibt, wird in Phase 3 gemessen.
- **Dauerhafter Speicher:** `requestPersistentStorage()` fragt beim Start `navigator.storage.persist()`
  an; die Einstellungen zeigen das Ergebnis (gesichert, nicht gesichert, nicht unterstützt).
- **knip:** `ignoreExportsUsedInFile`, damit Typen, die nur innerhalb von `model.ts` gebraucht
  werden, nicht als „ungenutzt“ gelten. `storage/testData.ts` ist nur für Tests und gelangt nicht
  in den Build.

## Abhängigkeiten und ihre Begründung

| Paket                    | Warum                                                                           |
| ------------------------ | ------------------------------------------------------------------------------- |
| `dexie` (Laufzeit)       | IndexedDB mit Transaktionen und Versions-Migrationen, wie im Auftrag vorgesehen |
| `fake-indexeddb` (Entw.) | IndexedDB in Node für die Tests von `storage/`                                  |

## Geprüft

- `npm run check` grün: 114 Tests. `domain`: alle Prüfungen mit gültigen und ungültigen Daten
  (falsche Typen, fehlende, unbekannte und doppelte Felder, Grenzwerte, erfundene Daten);
  `storage` mit `fake-indexeddb`: Anlegen, Ändern, Löschen, Laden, Bilder, Trage-Einträge,
  Zurückrollen bei Fehlern (Bilder scheitern, Speicher voll), beschädigte Daten, Daten bleiben nach
  dem Neuöffnen erhalten, Datenbankname und Version.
- Produktions-Build im Browser (375 × 812): Einstellungen zeigen den Speicherstatus, die Konsole
  ist leer. Der Browser des Tests meldet „Nicht gesichert“.
- `npm audit --omit=dev --audit-level=high`: keine Treffer.

**Nicht geprüft:** das Verhalten von `navigator.storage.persist()` auf dem iPhone (Safari
entscheidet selbst; in der Home-Bildschirm-App ist es meist erfolgreich), ein echter
Speicher-voll-Fall (nur simuliert), das Verhalten echter Blobs in Safari-IndexedDB, und dass ein
neuer Service Worker sich auf dem iPhone von selbst ersetzt (im Test musste ich die wartende
Version einmal von Hand aktivieren).

## Bekannte Punkte

- Die Prüfung von `createdAt` kennt nur das ISO-Format mit `Z`; andere Schreibweisen werden
  abgelehnt.
- Die 4 mittleren `npm audit`-Hinweise aus ADR 0001 betreffen weiter nur den Build.
- Ein Teil mit beschädigtem Datensatz lässt `listGarments()` mit einer Meldung scheitern, statt es
  zu überspringen. Das ist bewusst, damit nichts unbemerkt fehlt; eine Reparatur-Ansicht gibt es
  im MVP nicht.
