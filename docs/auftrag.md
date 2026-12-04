# Auftrag: Kleiderschrank-App (Web-App fürs iPhone)

Du baust eine Web-App (PWA), mit der ich meine Kleidung fotografiere, Outfit-Vorschläge bekomme und sehe, was ich lange nicht getragen habe. Ziel: vergessene Teile wieder ins Outfit bringen.

Die App ist nur für mich, läuft auf meinem iPhone vom Home-Bildschirm aus und speichert alles lokal auf dem Gerät. Es gibt keinen Server und kein Konto, und kein Foto verlässt das Handy.

Lies dieses Dokument vollständig, bevor du anfängst. Wenn etwas unklar ist oder sich widerspricht, frag mich vor Phase 1 – nicht mittendrin.

## 1. Rahmen: wie in meinem Projekt Blanko

Übernimm Werkzeuge und Arbeitsweise aus Blanko (github.com/karlo2026/blanko):

- Sprache: Bezeichner im Code englisch, Kommentare, Doku, Commit-Nachrichten und Oberfläche deutsch.
- Stack: TypeScript, React, Vite, `vite-plugin-pwa`, Node ≥ 24. Nimm die jeweils aktuellen stabilen Versionen.
- Strenge: `tsconfig` im Strict-Modus plus `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`, `erasableSyntaxOnly` und `verbatimModuleSyntax`; ESLint mit `strictTypeChecked`; Prettier (`singleQuote`, `printWidth: 100`); `.editorconfig`.
- Tests: Vitest.
- Toter Code: knip findet ungenutzte Dateien, Exporte und Abhängigkeiten.
- Prüfbefehl: `npm run check` führt nacheinander typecheck, lint, format:check, test und knip aus. Jede Phase endet mit einem grünen `npm run check`.
- Veröffentlichung: GitHub Pages über einen Workflow in `.github/workflows/pages.yml`, mit minimalen `permissions`. Vor dem Build laufen die Tests. `base: './'`, damit der Unterpfad `/kleiderschrank/` funktioniert.
- Doku:
  - `README.md` mit einem Abschnitt „Stand“, den Befehlen als Tabelle und dem Weg „App aufs iPhone“.
  - Je Phase eine ADR in `docs/adr/` (`0001-…md`) mit Status, Entscheidungen, einer Tabelle „Abhängigkeiten und ihre Begründung“, einem Abschnitt „Geprüft“ und „Bekannte Punkte“.
- Ein einziges Paket, keine Workspaces. Anders als bei Blanko teilen sich hier Node und Browser keinen Code. Halte das in ADR 0001 fest.

Lege als Erstes eine `CLAUDE.md` an, die diese Datei einbindet (`@docs/auftrag.md`). Dann gelten die Regeln in jeder Sitzung, ohne dass sie doppelt im Repo stehen.

## 2. Arbeitsweise

1. Arbeite Phase für Phase (Abschnitt 8). Fang keine Phase an, bevor die vorige fertig ist.
2. Am Ende jeder Phase:
   - `npm run check` ist grün.
   - README („Stand“) und die ADR der Phase sind aktuell.
   - Es gibt einen Commit mit einer aussagekräftigen deutschen Nachricht.
3. Prüfe jede Phase mit Oberfläche im Browser in iPhone-Größe (375 × 812), soweit du ein Browser-Werkzeug hast. Schreib in die ADR unter „Geprüft“, was du geprüft hast, und unter „Nicht geprüft“, was nur auf dem echten iPhone geht.
4. Fass danach in wenigen Sätzen zusammen, was neu ist und was ich auf dem iPhone testen soll. Warte dann auf mein „weiter“.
5. Baue nur, was im Auftrag steht. Ideen darüber hinaus schlägst du vor, du baust sie nicht.

## 3. Struktur und Ordnung – keine Dopplungen

### Schichten

```
src/
  domain/    reine Logik ohne Browser-APIs: Typen, Prüfungen, Outfit-Engine, Statistik, Konstanten
  storage/   einzige Stelle mit IndexedDB (Dexie): Datenbank, Zugriffsfunktionen, Backup
  images/    Fotos einlesen, verkleinern, Metadaten entfernen (Canvas/Blob)
  ui/        React-Seiten und -Komponenten
  main.tsx
```

Regeln für die Abhängigkeiten zwischen den Ordnern. Setze sie mit ESLint `no-restricted-imports` je Ordner durch, damit ein Verstoß den Check bricht:

- `domain` importiert nichts aus `storage`, `images` oder `ui`, auch nicht React oder Dexie.
- `storage` und `images` importieren nur aus `domain`.
- `ui` greift nie direkt auf IndexedDB oder Dexie zu, sondern nur über `storage`.

### Eine Quelle für alles

- Jeder fachliche Typ (`Garment`, `WearEntry`, `Occasion` …) ist genau einmal definiert, in `domain/model.ts`.
- Kategorien, Farbpalette, Grenzwerte und Gewichte der Outfit-Bewertung stehen jeweils an genau einer Stelle (`domain/config.ts`). Nirgends steht dieselbe Zahl oder Liste ein zweites Mal.
- Abgeleitetes wird berechnet, nicht gespeichert. „Zuletzt getragen“, „Anzahl getragen“ und „Tage ungetragen“ entstehen aus den Trage-Einträgen.
- Bevor du eine Funktion, Komponente oder Konstante neu schreibst, suchst du, ob es sie schon gibt. Gibt es sie, erweiterst du sie, statt sie zu kopieren.
- Kein auskommentierter Code, keine Sammel-Datei `utils.ts`, keine TODO-Reste. Jede Datei hat eine erkennbare Aufgabe.
- Was eine Änderung veraltet macht (README, ADR, Tests, Typen), änderst du im selben Commit mit.

### Testbarkeit

- `domain` ist rein: Funktionen bekommen alles, was sie brauchen, als Parameter, auch das heutige Datum. Kein `Date.now()` und kein `Math.random()` in `domain`. Wo Zufall nötig ist, übergib einen Zufallsgenerator mit festem Startwert (Seed).
- `domain` ist vollständig mit Unit-Tests abgedeckt. `storage` testest du mit `fake-indexeddb`.

## 4. Sicherheit und Datenschutz

- Kein Netzverkehr. Die App lädt nichts von fremden Servern: keine CDNs, keine Online-Schriften, keine Analyse-Werkzeuge. Schriften liegen lokal im Build (wie in Blanko über `@fontsource`) oder es sind Systemschriften. Auch das Modell fürs automatische Freistellen (Phase 8) kommt von der eigenen Adresse.
- Content Security Policy als `<meta>`-Tag, nur im Produktions-Build, weil der Vite-Dev-Server Inline-Skripte braucht. Ungefähr so: `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self' blob:; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`. `'wasm-unsafe-eval'` braucht WebAssembly; `blob:` bei `connect-src` und `worker-src` braucht die Freistell-Bibliothek, die ihre WASM-Datei und ihren Hilfsprozess als lokale `blob:`-Adressen lädt (kein Netzverkehr). `'unsafe-eval'` bleibt verboten: Abhängigkeiten, die Text als Code ausführen, werden beim Bauen ersetzt. Keine Inline-Skripte, auch die Service-Worker-Registrierung kommt aus einer eigenen Datei. Prüfe im Vorschau-Build, dass die Konsole keine CSP-Verstöße meldet.
- Kein `dangerouslySetInnerHTML`, kein `innerHTML`, kein `eval`. Eigene Texte (Namen, Notizen) zeigt React nur als Text an.
- Fotos ohne Metadaten: Jedes Bild wird über ein Canvas neu kodiert. Dabei fallen EXIF-Daten wie der GPS-Ort weg. Gespeichert wird nur das neu kodierte Bild, nie das Original.
- Alles, was von außen kommt, wird geprüft:
  - Dateien: nur Bild-MIME-Typen, Größengrenze, verständliche Fehlermeldung, wenn ein Bild nicht dekodiert werden kann (z. B. HEIC).
  - Backup-Import: Schema-Version, jedes Feld geprüft, unbekannte Felder abgelehnt.
  - Daten aus IndexedDB: Was nicht zum Schema passt, führt zu einer klaren Meldung, nicht zum Absturz.
  - Die Prüffunktionen liegen in `domain/validate.ts`, sind handgeschrieben wie in Blanko und getestet.
- Backup-Import ist alles oder nichts:
  - Er läuft in einer einzigen Transaktion. Bei einem Fehler bleibt der alte Stand erhalten.
  - Vor dem Überschreiben fragt die App nach.
  - Es gibt Grenzen gegen ZIP-Bomben: Gesamtgröße entpackt, Anzahl der Dateien, Größe je Bild. Die Werte stehen als Konstanten in `config.ts`.
- Löschen fragt immer nach und nennt, was gelöscht wird.
- IDs werden mit `crypto.randomUUID()` erzeugt, nicht hochgezählt.
- Abhängigkeiten:
  - Möglichst wenige. Jede neue steht mit Begründung in der ADR-Tabelle.
  - Der CI-Workflow führt `npm audit --omit=dev --audit-level=high` aus und bricht bei Treffern ab.
  - Bekannte Meldungen, die nur Entwicklungswerkzeuge betreffen, stehen unter „Bekannte Punkte“.
- Speicher:
  - Beim Start `navigator.storage.persist()` anfragen und das Ergebnis in den Einstellungen anzeigen.
  - Ein `QuotaExceededError` führt zu einer klaren Meldung, nicht zum Datenverlust.
- Eigener Datenbankname (`kleiderschrank`), weil alle meine GitHub-Pages-Projekte unter derselben Adresse laufen.

## 5. Datenmodell (in `domain/model.ts`)

- Garment (Kleidungsstück)
  - `id`, `category`
  - `colors`: 1–3 Werte aus der Palette
  - `formality`: 1–5, Vorgabe 2
  - `warmth`: `light` | `medium` | `warm`
  - `favorite`: boolean
  - `name?`, `notes?`
  - `createdAt`
- Kategorien: Oberteil, Unterteil, Schuhe, Überzieher (Jacke, Pullover darüber; im Outfit optional).
- Farbpalette: feste Liste mit Kennzeichen „neutral“. Neutral sind Schwarz, Weiß, Grau, Navy, Beige, Braun und Jeansblau. Bunt sind z. B. Rot, Bordeaux, Orange, Gelb, Grün, Oliv, Blau, Hellblau, Lila und Rosa.
- GarmentImage: `garmentId`, `thumb` (ca. 400 px, JPEG), `full` (ca. 1200 px, JPEG), in einer eigenen Tabelle. So lädt eine Liste der Teile nie Bilddaten mit.
- WearEntry (Trage-Eintrag)
  - `id`
  - `date`: lokales Datum `YYYY-MM-DD`
  - `garmentIds`
  - `source`: `suggestion` | `manual`
  - `createdAt`
  - Mehrere Einträge pro Tag sind erlaubt.
- Occasion (Anlass): `id`, `name`, Formalitätsbereich `min`–`max`. Vorgabe: Freizeit 1–3, Arbeit 2–4, Feiern 3–5. In den Einstellungen bearbeitbar.
- Gelöschte Teile: Wird ein Teil gelöscht, bleiben vorhandene Trage-Einträge gültig. Die Statistik ignoriert fehlende Teile.
- Migrationen: Die Datenbank hat ab Anfang eine Versionsnummer. Spätere Schemaänderungen laufen über Dexie-Migrationen, die vorhandene Daten erhalten und getestet sind.

## 6. Fachregeln der Outfit-Engine (`domain/outfits.ts`)

Eingabe: Teile, Trage-Einträge, Anlass, Temperatur (`warm` | `mild` | `kalt`), heutiges Datum, Seed.
Ausgabe: 3 bewertete Outfits.

### Kandidaten

Jeder Kandidat besteht aus Oberteil, Unterteil und Schuhen. Bei `mild` oder `kalt` kommt ein Überzieher dazu, wenn einer passt.

### Harte Filter

- Die Formalität jedes Teils liegt im Bereich des Anlasses.
- Die Wärme passt zur Temperatur: bei `warm` keine `warm`-Teile, bei `kalt` keine `light`-Teile.

### Bewertung

Summe gewichteter Teilwerte, alle Gewichte in `config.ts`:

- Farbharmonie:
  - Neutrale Farben passen zu allem.
  - Höchstens zwei verschiedene bunte Farben im Outfit, sonst gibt es Abzug.
  - Die Regeln sind bewusst locker.
- Stimmigkeit: Die Formalitäten der Teile liegen höchstens 1 auseinander.
- Lieblingsteil: kleiner Bonus.
- Vergessenheits-Bonus: je Teil `log(1 + Tage seit zuletzt getragen)`. Für nie getragene Teile zählen die Tage seit `createdAt`.
- Wiederholungs-Malus:
  - Dieselbe Kombination aus Oberteil, Unterteil und Schuhen in den letzten 14 Tagen gibt starken Abzug.
  - Ein Teil, das gestern oder vorgestern getragen wurde, gibt leichten Abzug.

### Auswahl

- Das beste Outfit kommt zuerst.
- Jedes weitere teilt höchstens ein Teil mit den bereits gewählten.
- Bei Gleichstand entscheidet der Seed.
- „Neue Vorschläge“ liefert mit neuem Seed eine andere Auswahl.
- Gibt es keine 3 gültigen Outfits, erklärt die App, was fehlt, z. B. „Keine Schuhe für Arbeit“.

### Tests

Die Engine muss auch bei 50 Oberteilen, 30 Unterteilen, 15 Schuhen und 10 Überziehern deutlich unter 100 ms bleiben. Es gibt einen Test, der das prüft.

## 7. Oberfläche

- Vier Bereiche in einer Leiste unten:
  - Heute: Vorschläge
  - Schrank: Raster aller Teile, Filter nach Kategorie
  - Statistik
  - Einstellungen: Anlässe, Backup, Speicherstatus, Schalter „Automatisch freistellen“
- Für eine Hand im Hochformat: Tippflächen mindestens 44 pt, gut lesbar auf iPhone-Größe, „Bewegung reduzieren“ wird beachtet.
- Eigener, ruhiger Stil, der nicht nach KI-Vorlage aussieht: keine lila Verläufe, keine Glas-Effekte, keine Emojis als Icons. Die Fotos der Kleidung sind der Blickfang, die Oberfläche tritt zurück.
- Sprache: alle Texte deutsch, kurz und freundlich, ohne Fachbegriffe.

## 8. Phasen

### Phase 1 – Grundgerüst

- Repo-Struktur nach Abschnitt 3.
- Werkzeuge und `npm run check` wie in Abschnitt 1.
- ESLint-Schichtregeln.
- Vite, React und PWA: Manifest auf Deutsch, `display: standalone`, Hochformat, Icons, Offline per Precache.
- CSP, GitHub-Pages-Workflow mit `npm audit`.
- `CLAUDE.md`, README, ADR 0001.

Fertig, wenn: Die App startet, zeigt die vier leeren Bereiche und läuft nach dem ersten Laden offline.

### Phase 2 – Datenmodell und Speicher

- `model.ts`, `config.ts`, `validate.ts`.
- Dexie-Datenbank mit Version 1.
- Zugriffsfunktionen in `storage/`: Teile anlegen, ändern, löschen, laden; Bilder speichern und laden; Trage-Einträge anlegen, löschen, laden.
- Anfrage nach dauerhaftem Speicher.

Fertig, wenn: Alles ist mit `fake-indexeddb` getestet, die Prüffunktionen sind mit gültigen und ungültigen Daten getestet und ADR 0002 steht.

### Phase 3 – Erfassen und Schrank

- Teil anlegen:
  - Kamera, Mediathek oder Einfügen aus der Zwischenablage. So kann ich auch ein in der iOS-Fotos-App freigestelltes Motiv kopieren und hier einfügen. Das App-eigene Freistellen und die Farberkennung kommen in Phase 8.
  - Bilder mit Transparenz werden auf einen hellen, ruhigen Hintergrund gesetzt.
- Bilder verarbeiten in `images/`:
  - verkleinern auf `thumb` und `full`
  - neu kodieren, damit Metadaten wegfallen
  - auch sehr große Fotos (48 MP) dürfen Safari nicht zum Absturz bringen
- Formular in dieser Reihenfolge (ab Phase 8 mit vorgeschlagenen Farben): Kategorie, Farben, dann optional Formalität, Wärme, Name und Lieblingsteil. Pflicht sind nur Kategorie und eine Farbe. Ziel: ein Teil in unter 20 Sekunden erfassen.
- Schrank: Raster mit Vorschaubildern und Filter nach Kategorie. Detailansicht mit Bearbeiten, Löschen (mit Rückfrage) und Lieblings-Stern.

Fertig, wenn: Ich kann Teile anlegen, ansehen, ändern und löschen, und das Raster bleibt mit 200 Teilen flüssig. ADR 0003.

### Phase 4 – Vorschläge

- Outfit-Engine nach Abschnitt 6, vollständig getestet.
- Anlässe in den Einstellungen bearbeitbar.
- Heute-Seite:
  - Anlass-Auswahl; der letzte Anlass wird gemerkt.
  - Temperatur-Schalter `warm`/`mild`/`kalt`, voreingestellt nach Monat. Die Zuordnung der Monate steht in `config.ts`.
  - 3 Vorschläge als Bildkarten und ein Knopf „Neue Vorschläge“.

Fertig, wenn: Die Vorschläge sind nachvollziehbar und lange nicht getragene Teile tauchen spürbar öfter auf. ADR 0004.

### Phase 5 – Tragen und Statistik

- „Das ziehe ich an“ auf einem Vorschlag speichert einen Trage-Eintrag (`suggestion`).
- „Selbst zusammengestellt“: Teile antippen und speichern (`manual`). Damit erfasse ich auch Outfits, die ich ohne Vorschlag anziehe.
- „Rückgängig“ für den letzten Eintrag und ein Verlauf mit Löschen.
- Statistik:
  - alle Teile sortiert nach „Tage ungetragen“, mit „nie getragen“ ganz oben
  - Anzahl getragen je Teil
  - Filter nach Kategorie

Fertig, wenn: Die Statistik stimmt mit den Einträgen überein, was getestet ist. ADR 0005.

### Phase 6 – Backup und Datenpflege

- Export als ZIP: `data.json` mit Schema-Version plus Bilder, über das Teilen-Menü bzw. als Download.
- Import nach Abschnitt 4: geprüft, alles oder nichts, mit Rückfrage und Grenzwerten.
- Speicherstatus in den Einstellungen: belegter Platz und ob der Speicher dauerhaft ist.
- Erinnerung, wenn das letzte Backup älter als 30 Tage ist. Das Datum steht nur lokal.

Fertig, wenn: Export → alles löschen → Import ergibt exakt denselben Stand (getestet). ADR 0006.

### Phase 7 – Feinschliff fürs iPhone

- Hinweis beim ersten Start in Safari: „Zum Home-Bildschirm hinzufügen“. Erklärung, dass die Home-Bildschirm-App einen eigenen Speicher hat.
- Leere Zustände mit kurzer Anleitung.
- Kleine iPhones (667 pt Höhe) und „Bewegung reduzieren“ prüfen.
- Offline-Test des Produktions-Builds wie in Blanko.
- README „App aufs iPhone“ vervollständigen.

Fertig, wenn: Alles aus Abschnitt 7 ist erfüllt und „Geprüft“ und „Nicht geprüft“ sind ehrlich dokumentiert.

### Phase 8 – Automatisch freistellen und Farben erkennen

Alles läuft weiterhin nur auf dem iPhone, kein Foto verlässt das Gerät.

Ablauf beim Erfassen:

1. Foto aus Kamera oder Mediathek, oder ein eingefügtes Bild.
2. Verkleinern auf die `full`-Größe (Phase 3), bevor das Modell läuft. Das spart Zeit und Speicher und hilft bei 48-MP-Fotos.
3. Freistellen. Eingefügte Bilder mit Transparenz, etwa aus der iOS-Fotos-App, sind schon freigestellt und überspringen diesen Schritt.
4. Farben erkennen auf den freigestellten Pixeln.
5. Vorschau:
   - Umschalten zwischen „Freigestellt“ und „Original“.
   - Zwei Knöpfe: „Passt“ und „Original behalten“.
6. Formular:
   - Die erkannten Farben sind als Chips vorausgewählt, mit Anteil, z. B. „Navy 70 %“.
   - Antippen wählt ab, „+“ fügt eine Farbe aus der Palette hinzu.
   - Danach kommt der Rest wie in Phase 3.
7. Speichern über die vorhandene Bildverarbeitung: auf hellen Hintergrund setzen, neu kodieren (Metadaten fallen weg), `thumb` und `full` erzeugen.

Regeln für den Ablauf:

- Gespeichert wird nur, was ich bestätige: das gewählte Bild und die gewählten Farben. Erkennungsvorschläge und das Original werden nicht gespeichert. Das Datenmodell ändert sich dadurch nicht.
- Bestehende Teile bleiben unverändert. Sie werden nicht automatisch neu verarbeitet.
- Ein Teil zu erfassen dauert weiterhin unter 20 Sekunden (Abschnitt 10).

Freistellen (`images/`):

- Bibliothek: `@imgly/background-removal` mit dem kleinsten, quantisierten Modell. Die Lizenz ist AGPL; das Repo ist öffentlich, das passt. Sie steht in der ADR und im README.
- Eigene Adresse statt fremdem Server:
  - Standardmäßig lädt die Bibliothek Modell und WASM von einem fremden Server. Das ist abgestellt.
  - Die Dateien stammen aus dem Datenpaket der Bibliothek, kommen in den Build und werden über `publicPath` von der eigenen Adresse geladen.
  - Im Vorschau-Build zeigen die Netzwerk-Anfragen keine einzige Anfrage an eine fremde Adresse.
- Erst bei Bedarf laden:
  - Das Modell kommt nicht in den Precache, sonst dauert die erste Installation lange.
  - Beim ersten Freistellen fragt die App einmalig: „Für das automatische Freistellen werden einmalig ca. 55 MB geladen. Jetzt laden?“ Während des Downloads zeigt sie den Fortschritt.
  - Danach liegt das Modell im Cache (Workbox-Laufzeitregel mit CacheFirst). Das Freistellen funktioniert nach dem ersten Laden auch offline.
- Das Freistellen blockiert die Oberfläche nicht (Worker, wie die Bibliothek es vorsieht).
- Fehler und Abschalten:
  - Bei Fehler, Zeitüberschreitung (Grenzwert in `config.ts`) oder zu wenig Speicher geht es mit dem Original weiter, mit einer kurzen Meldung. Speichern wird nie blockiert.
  - In den Einstellungen gibt es den Schalter „Automatisch freistellen“ (Vorgabe: an). Ist er aus, wird das Modell nie geladen.
- Abhängigkeiten: Jede neue steht mit Begründung in der ADR-Tabelle, auch die fest vorgegebene Version von `onnxruntime-web`.

Farben erkennen:

- Eine reine Funktion in `domain/`.
  - Eingabe: RGBA-Pixel (`Uint8ClampedArray`, Breite, Höhe) und die Palette.
  - Ausgabe: bis zu 3 Einträge `{ colorId, share }`, absteigend nach Anteil.
- Pixel auswählen: Pixel mit Alpha < 128 werden ignoriert, also der entfernte Hintergrund. Ohne Freistellung zählt nur der mittlere Bildbereich; sein Anteil steht in `config.ts`.
- Hauptfarben finden und zuordnen:
  - Die Pixel werden nach Lab umgerechnet (sRGB, D65).
  - k-Means mit k = 4 findet die Hauptfarben. Die Startpunkte kommen aus dem Zufallsgenerator mit Seed (Abschnitt 3), damit das Ergebnis immer gleich ist.
  - Jede Hauptfarbe wird der nächsten Palettenfarbe nach Farbabstand (ΔE) zugeordnet. Die ADR begründet die gewählte ΔE-Formel. Gleiche Palettenfarben werden zusammengefasst.
- Vorschläge: Anteile unter einer Schwelle (ca. 15 %, Wert in `config.ts`) fallen weg. Liegt keine Farbe über der Schwelle, wird die mit dem größten Anteil vorgeschlagen.
- Palette: Die Farbwerte der Palette in `config.ts` sind zugleich die Referenzwerte für die Erkennung und so abgestimmt, dass typische Kleidungsfarben richtig landen (Jeansblau, Navy, Schwarz, Weiß, Beige). Es gibt keine zweite Liste.
- Die Pixel holt `images/`: auf ca. 100 × 100 Pixel verkleinern, dann `getImageData`.
- Tests: einfarbig Navy ergibt Navy mit ca. 100 %; 70 % Navy und 30 % Weiß ergibt beide Farben mit den richtigen Anteilen; ein transparenter Hintergrund hat keinen Einfluss; gleiche Eingabe ergibt gleiches Ergebnis; bei 100 × 100 Pixeln dauert die Erkennung deutlich unter 50 ms.
- Grenze: Warmes Kunstlicht und Schatten verfälschen Farben. Deshalb sind die Chips nur Vorschläge, und der Erfassen-Dialog gibt den Hinweis „Tipp: bei Tageslicht auf ruhigem Untergrund fotografieren“.

Fertig, wenn: Ein neues Teil wird automatisch freigestellt, die Farben sind vorgeschlagen, und ich kann beides vor dem Speichern ändern. Nach dem ersten Laden des Modells funktioniert das Erfassen samt Freistellen offline. Es gibt keine Anfrage an fremde Adressen und keinen CSP-Verstoß im Vorschau-Build. Bei abgeschaltetem Schalter, bei einem Fehler und bei eingefügten freigestellten Bildern funktioniert alles ohne Modell. Ein 48-MP-Foto bringt Safari nicht zum Absturz. Die echte Geschwindigkeit auf dem iPhone steht in der ADR unter „Nicht geprüft“. ADR 0010.

## 9. Ausdrücklich nicht im MVP

Diese Punkte nicht bauen und auch nicht vorbereiten (keine leeren Schnittstellen dafür):

- KI-Tagging, auch die Kategorie automatisch erkennen
- Antippen zum Auswählen beim Freistellen (Interactive Segmenter)
- Pinsel zum Nachbessern der Kante
- vorhandene Teile nachträglich freistellen
- Wetter-API
- Swipe-Onboarding und lernendes Stilprofil
- Wildcard-Outfit
- Aussortier-Hinweise
- Kosten pro Tragen
- Cloud-Sync
- Teilen mit Freunden

Wichtig für später: Ein API-Schlüssel (z. B. fürs KI-Tagging) gehört nie in den Code der App. Er kommt auf einen eigenen Server.

## 10. Getroffene Annahmen (ich kann sie ändern)

- Die App heißt vorerst „Kleiderschrank“ und liegt unter `karlo2026.github.io/kleiderschrank/`.
- Erfassen soll pro Teil unter 20 Sekunden dauern, deshalb sind nur Kategorie und Farbe Pflicht. Der einmalige Download des Freistell-Modells zählt dabei nicht mit.
- Die Farbregeln sind locker (Abschnitt 6) und lassen sich über die Gewichte in `config.ts` nachschärfen.
- Die erkannten Farben sind nur Vorschläge, weil Kunstlicht und Schatten sie verfälschen. Das Freistellen ist ein Vorschlag, den ich mit „Original behalten“ übergehen kann.
- Ein Stilprofil gibt es im MVP nur als Lieblingsteile, Formalität und Anlässe.
- Nur iPhone bzw. Safari ist Pflicht. Andere Browser sollen funktionieren, werden aber nicht gezielt getestet.
