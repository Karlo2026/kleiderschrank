# ADR 0006: Backup und Datenpflege

**Status:** angenommen (Phase 6)

## Entscheidungen

- **Format:** Ein ZIP mit `data.json` und den Bildern als eigene Dateien
  (`images/<Teil-Kennung>.thumb.jpg` und `.full.jpg`). `data.json` enthält `schemaVersion` (1), den
  Zeitpunkt des Exports, Teile, Trage-Einträge, Anlässe, die Liste der Teile mit Bildern und den
  zuletzt gewählten Anlass. Das Datum des letzten Backups steht **nicht** darin; es liegt nur lokal
  in der Tabelle `settings`. Dateinamen, Pfad-Regeln und Größengrenzen je Datei stehen in
  `domain/backup.ts`.
- **Export** (`storage/backup.ts`, `exportBackup`): Alle Tabellen werden in einer
  Lese-Transaktion gesammelt, damit der Stand zusammenpasst; die Bilder werden erst danach in Bytes
  umgewandelt (siehe „Bekannte Punkte“). Bilder werden nicht noch einmal komprimiert. Ein
  gemerkter Anlass, den es nicht mehr gibt, wird weggelassen, sonst wäre das Backup unlesbar.
- **Ausgabe:** „Backup erstellen“ baut das ZIP, danach erscheint „Sichern oder teilen“. Das ist
  absichtlich ein zweiter Fingertipp: Safari erlaubt das Teilen-Menü nur direkt nach einem Tipp, und
  das Erstellen dauert. Ohne Teilen-Menü (`navigator.canShare`) gibt es einen Download. Das Datum des
  letzten Backups wird gesetzt, sobald das Teilen oder der Download durch ist (nicht bei Abbruch).
- **Import in zwei Schritten:** `readBackup` liest und prüft alles, ohne etwas zu verändern;
  danach fragt die App mit Zahlen („Das Backup enthält 201 Teile … Dein jetziger Stand (51 Teile …)
  wird vollständig ersetzt. Das lässt sich nicht rückgängig machen.“); erst nach „Alles ersetzen“
  ruft sie `restoreBackup` auf.
- **Prüfungen** (`domain/validate.ts`, `validateBackupData`): Schema-Version (eine neuere Version
  bekommt eine eigene Meldung), jedes Feld über dieselben Prüfungen wie sonst, unbekannte Felder
  werden abgelehnt, Kennungen sind eindeutig, Bilder gehören zu Teilen im Backup, mindestens ein
  Anlass, der gemerkte Anlass steht im Backup. Im ZIP gilt: Es darf nur `data.json` und genau die
  Bilder geben, die `data.json` nennt, jedes Bild muss mit einem JPEG-Kopf beginnen. Fehler nennen,
  der wievielte Datensatz falsch ist.
- **Grenzen gegen ZIP-Bomben** (`config.ts`): Datei höchstens 300 MB, entpackt höchstens 500 MB, höchstens
  4001 Dateien (zwei je Teil bei höchstens 2000 Teilen, dazu `data.json`), je Bild 4 MB, `data.json`
  20 MB, höchstens 100 000 Einträge und 100 Anlässe. Gezählt wird, was beim Entpacken wirklich
  herauskommt (`storage/zip.ts`, streamend, Abbruch beim ersten Überschreiten), nicht was die Datei
  über sich behauptet. Getestet mit einem ZIP, dessen 50-MB-„Bild“ als ZIP unter 100 KB bleibt, und
  mit gefälschten Größenangaben.
- **Einspielen ganz oder gar nicht:** `restoreBackup` leert und füllt alle Tabellen in **einer**
  Transaktion. Scheitert irgendein Schritt (getestet für jede Tabelle, auch „Speicher voll“), bleibt
  der alte Stand unverändert. Das Datum des letzten Backups bleibt lokal erhalten und wird auf das
  Datum des Backups angehoben, falls dieses neuer ist.
- **Rundlauf-Test:** Export → Datenbank löschen und neu öffnen → Import ergibt exakt denselben
  Stand: Teile, Bytes und Typ beider Bildgrößen, Einträge (auch mit inzwischen gelöschten Teilen),
  Anlässe, gemerkter Anlass.
- **Speicherstatus** (Einstellungen): dauerhaft gesichert oder nicht (aus Phase 2) und belegter
  Platz laut `navigator.storage.estimate()`, als Schätzung gekennzeichnet.
- **Erinnerung** (`domain/backup.ts`, `backupReminder`): Gibt es Teile und ist das letzte Backup
  länger als 30 Tage her (ohne Backup: das älteste Teil), steht oben auf „Heute“ ein Hinweis mit
  „Zum Backup“. Die Einstellungen zeigen, wie alt das letzte Backup ist.

## Abhängigkeiten und ihre Begründung

| Paket    | Warum                                                                                                                                                                                                                             |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fflate` | Der Browser kann ZIP nicht selbst lesen oder schreiben. Klein (rund 30 KB), ohne eigene Abhängigkeiten, rein in JavaScript, läuft lokal, hat einen streamenden Leser, mit dem sich die Grenzen beim Entpacken durchsetzen lassen. |

## Geprüft

- `npm run check` grün (267 Tests): Prüfungen (gültig und ungültig, jedes Feld), Pfad-Regeln,
  Erinnerung (Grenzfälle 30/31 Tage), ZIP lesen und schreiben (inkl. Grenzen, Bombe, gefälschte
  Größen, Müll, abgeschnitten, 4000 Dateien), Export/Import mit `fake-indexeddb` (Rundlauf, Ersetzen,
  leerer Schrank, Rückfall bei Fehlern je Tabelle, volle Platte, jeder Ablehnungsgrund).
- Im Browser (375 × 812, echtes IndexedDB): Backup eines Schranks mit 201 Teilen und Fotos
  (3,4 MB) erstellt und ausgegeben, 150 Teile gelöscht, Backup eingespielt: Rückfrage mit
  Zahlen, danach wieder 201 Teile mit Bildern und die geänderten Anlässe. Eine Textdatei als
  „Backup“ ergibt eine klare Meldung und ändert nichts. Der Hinweis „Dein letztes Backup ist 64 Tage
  alt“ erscheint auf „Heute“. Im Produktions-Build laufen Erstellen und Einlesen ohne
  CSP-Verstöße.

**Nicht geprüft** (nur auf dem echten iPhone möglich): das Teilen-Menü mit „In Dateien sichern“, die
Dateiauswahl für „Backup einspielen“ in Safari, Backups mit mehreren hundert MB (Speicherbedarf
beim Erstellen und Einlesen), und was `storage.estimate()` auf dem iPhone meldet.

## Bekannte Punkte

- **Ein Fehler, den die Tests nicht fanden:** In einer IndexedDB-Transaktion darf man nicht auf
  anderes als IndexedDB warten (`blob.arrayBuffer()`), sonst endet sie vorzeitig
  („Transaction committed too early“). `fake-indexeddb` verhält sich dabei großzügiger als echte
  Browser; aufgefallen ist es erst im Browser. Der Export liest deshalb zuerst alles und wandelt
  danach um.
- Der ZIP-Leser überlief bei rund 3300 sehr kleinen Dateien in einem Rutsch den Aufrufstapel; er
  bekommt die Daten deshalb in Stücken zu 16 KB (Test mit 4000 Dateien).
- Das ganze Backup liegt beim Erstellen und Einlesen im Speicher. Bei einem sehr großen Schrank
  (viele hundert Teile mit Fotos) kann das auf einem älteren iPhone knapp werden; die Grenzen oben
  bremsen es nach oben.
- Ein Backup lässt sich nur auf dieser oder einer neueren App-Version einspielen; ältere
  Schema-Versionen gibt es noch nicht (bisher nur Version 1).
- „Alles löschen“ ist nicht Teil des Auftrags und gibt es deshalb nicht; ein Backup einspielen ersetzt
  den Stand dagegen vollständig.
