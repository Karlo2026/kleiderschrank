# ADR 0010: Automatisch freistellen und Farben erkennen

**Status:** angenommen (Phase 8)

## Entscheidungen

### Ablauf beim Erfassen

- `ui/analyzePhoto.ts` führt ein neues Foto durch die Schritte: (1) schon freigestellt? (2) auf die
  `full`-Größe verkleinern (die vorhandene `processImageFile`), (3) Freistellen, (4) Farben erkennen.
  Erst danach zeigt das Formular etwas. `GarmentForm` ruft die Analyse auf und hält nur Zustand.
- **Schon freigestellt:** Ein Bild, das auch Transparenz tragen kann (also nicht JPEG und nicht HEIC),
  wird auf 100 Pixel verkleinert gelesen; sind mindestens 2 % der Pixel durchsichtig
  (`domain/transparency.ts`), überspringt die App das Modell. Das gilt für Motive aus der Fotos-App.
  Farben kommen dann aus den nicht durchsichtigen Pixeln.
- **Vorschau** (`CutoutReview`) nur, wenn das Modell etwas freigestellt hat: Umschalten
  „Freigestellt“ / „Original“ auf dem hellen Hintergrund der App, dazu „Passt“ und „Original
  behalten“. „Passt“ schickt das freigestellte PNG durch die vorhandene Bildverarbeitung (heller
  Hintergrund, neu kodiert, `thumb` und `full`); „Original behalten“ nimmt die schon erzeugten
  Bilder. Gespeichert wird nur das Gewählte; Erkennung und Original bleiben im Speicher der Seite.
  Das Datenmodell ändert sich nicht.
- **Formular:** `ColorChips` zeigt die gewählten Farben als Chips mit Anteil („Navy 70 %“). Antippen
  wählt ab, „+“ öffnet die Palette zum Hinzufügen; solange nichts gewählt ist, steht die Palette
  offen (der manuelle Weg bleibt schnell). Beim Ändern eines vorhandenen Teils bleiben dessen Farben,
  ein neues Foto ersetzt sie nicht. Im Formular steht „Tipp: bei Tageslicht auf ruhigem Untergrund
  fotografieren.“
- **Fehlerfälle gehen immer mit dem Original weiter**, mit kurzer Meldung und ohne das Speichern zu
  sperren: Fehler des Modells, Zeitüberschreitung (60 s, `BACKGROUND_REMOVAL_TIMEOUT_SECONDS`), zu
  wenig Speicher, ein Ergebnis ohne sichtbare Pixel („kein Kleidungsstück erkannt“).
- **Schalter** „Automatisch freistellen“ in den Einstellungen (Vorgabe an, Tabelle `settings`). Aus
  heißt: kein Modell, kein Download, nicht einmal die Prüfung des Caches; die Farben kommen dann aus
  der Bildmitte des Originals. Antwortet man auf die Download-Rückfrage mit „Ohne Freistellen“, wird
  der Schalter ausgeschaltet; eine Meldung nennt, wo man ihn wieder anschaltet.

### Freistellen (`images/segment.ts`)

- **Bibliothek:** `@imgly/background-removal` mit dem kleinen, quantisierten Modell (`small`,
  44,3 MB). Lizenz **AGPL-3.0** (siehe unten).
- **Version 1.4.5, nicht 1.7.0.** Das Datenpaket mit Modell und WASM (`@imgly/background-removal-data`)
  gibt es auf npm nur bis 1.4.5; für spätere Versionen liegen die Daten nur auf dem CDN des
  Herstellers (`staticimgly.com/.../package.tgz`). Ein Download beim Bauen von dort wäre eine
  ungeprüfte Abhängigkeit außerhalb der Sperrdatei. Mit 1.4.5/1.4.5 kommt beides aus npm, mit
  Prüfsumme in `package-lock.json`. Beide Pakete stehen deshalb ohne `^` fest auf 1.4.5.
  `onnxruntime-web` ist dort eine normale Abhängigkeit (`~1.17.0`, installiert 1.17.3).
- **Eigene Adresse:** `build/backgroundRemovalData.ts` ist ein kleines Vite-Plugin. Es schreibt eine
  gekürzte `resources.json` und kopiert nur die Teile von Modell und WASM in
  `dist/background-removal/`; der Entwicklungsserver liefert dieselben Dateien unter derselben
  Adresse aus. Ausgeliefert werden das Modell (11 Teile), die WASM-Datei mit SIMD (10,5 MB) und die
  ohne SIMD für alte Geräte (9,7 MB, wird nur dort geladen). Mehrfädige Varianten fehlen, weil
  GitHub Pages die nötigen Kopfzeilen (COOP/COEP) nicht setzen kann. `publicPath` ist die absolute
  Adresse `<Seite>/background-removal/`, abgeleitet aus `document.baseURI`, damit der Unterpfad
  `/kleiderschrank/` funktioniert.
- **Nicht im Precache:** `globIgnores: background-removal/**`. Die Bibliothek selbst (684 kB, 174 kB
  komprimiert) ist ein eigener Teil des Builds, der erst beim ersten Freistellen geladen wird und im
  Precache liegt, damit das Freistellen offline klappt. Modell und WASM kommen über eine
  Workbox-Laufzeitregel (`CacheFirst`, Cache `background-removal`, nur Antworten mit Status 200) in
  den Cache. Für Laufzeit-Caches gibt es in Workbox keine Größengrenze pro Datei.
- **Rückfrage und Download:** `isBackgroundModelCached()` prüft anhand der gespeicherten
  `resources.json`, ob alle Teile des Modells und eine WASM-Variante im Cache liegen. Wenn nicht,
  fragt die App einmalig: „Für das automatische Freistellen werden einmalig ca. **55 MB** geladen.
  Jetzt laden?“ (Modell 44,3 MB plus WASM 10,5 MB; der Auftrag nannte ca. 40 MB, das war nur das
  Modell). Während des Downloads zeigt die App Fortschritt in Prozent, danach „Der Hintergrund wird
  entfernt …“. Der Anteil rechnet gegen die 55 MB, nicht gegen die Teile, die gerade geladen werden.
- **Nicht blockierend:** Die Bibliothek lässt die Berechnung in einem Worker laufen
  (`proxyToWorker`, Vorgabe). WebGPU nutzt Version 1.4.5 nicht; es läuft WASM.
- **Fortschritt:** Die Bibliothek behält den Rückruf der ersten Benutzung; `segment.ts` gibt ihr
  einen festen Rückruf und leitet an den jeweils aktuellen Zuhörer weiter.

### CSP

`script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' blob:; worker-src 'self' blob:`. Im Test
gescheitert, was „nur `'self'`“ gewesen wäre:

| Direktive     | Grund                                                                                                                                                                  |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `script-src`  | `'wasm-unsafe-eval'` für WebAssembly, wie vorgesehen.                                                                                                                  |
| `worker-src`  | `blob:`: ONNX Runtime startet seinen Hilfsprozess aus einer `blob:`-Adresse. Ohne das: „worker-src … blob“ verletzt.                                                   |
| `connect-src` | `blob:`: Die Bibliothek baut aus den geladenen Teilen eine `blob:`-Adresse für die WASM-Datei und lädt sie per `fetch`. Ohne das: „Failed to fetch“. Kein Netzverkehr. |

`'unsafe-eval'` bleibt verboten. Dafür ersetzt das Plugin (`backgroundRemovalDependencies`) beim Bauen:

- `ndarray` durch `build/ndarrayShim.ts`: das Original baut Klassen mit `new Function`. Der Ersatz
  kann, was die Bibliothek braucht (Daten, Form, `get`, `set`), ohne Code aus Text; `get`/`set` sind
  für 1 bis 4 Achsen fest gebaut, weil die Bibliothek sie millionenfach aufruft (ein allgemeiner
  Weg war um ein Vielfaches langsamer). `tests/ndarrayShim.test.ts` prüft ihn.
- In `onnxruntime-web` den Aufruf `eval("quire"…)` eines eingebauten protobufjs-Helfers durch einen
  Fehlerwurf; der Helfer fängt jeden Fehler ab und liefert dann „kein Modul“, wie zuvor. Ohne das
  meldet die Konsole bei jedem Start einen CSP-Verstoß.
- `zod` auf `zod/v3` (siehe Abhängigkeiten).

### Farben erkennen (`domain/color-detection.ts`)

- **Eingabe/Ausgabe wie im Auftrag:** `detectColors(pixels, 'cutout' | 'whole')` liefert bis zu drei
  `{ colorId, share }`, absteigend. Pixel mit Alpha < 128 zählen nicht; bei `whole` (ohne
  Freistellen) nur die Bildmitte, 60 % von Breite und Höhe (`COLOR_CENTER_SHARE`).
- **Lab und k-Means:** sRGB → Lab (D65). k-Means mit k = 4 (`COLOR_CLUSTERS`), Startpunkte per
  k-Means++ aus dem vorhandenen Zufallsgenerator `createRandom` mit festem Seed
  (`COLOR_DETECTION_SEED`); derselbe Seed ergibt immer dasselbe.
- **Zuordnung mit CIEDE2000 (ΔE00)** statt ΔE76 (einfacher Abstand in Lab). Dunkle Töne wie Navy,
  Schwarz und Dunkelbraun liegen in Lab eng beieinander; ΔE00 gewichtet Helligkeit, Sättigung und
  Farbton so, wie das Auge es tut, und trennt sie besser. Umgesetzt nach Sharma, Wu und Dalal (2005)
  und gegen deren Prüfwerte getestet. Der Aufwand ist klein: je Hauptfarbe 17 Abstände.
- **Zusammenfassen und Schwelle:** Mehrere Hauptfarben derselben Palettenfarbe werden zusammengezählt.
  Anteile unter 15 % (`COLOR_MIN_SHARE`) fallen weg; liegt keine darüber, kommt die größte allein
  (`selectSuggestions`). Mit k = 4 hat die größte Hauptfarbe immer mindestens 25 %, der Rückfall
  greift also nur bei geänderter Konfiguration; er ist trotzdem getestet.
- **Palette:** Es gibt **keinen zusätzlichen Referenzwert**. Die vorhandenen Farbwerte (`hex`) in
  `config.ts` sind schon RGB-Referenzwerte; die Erkennung rechnet sie einmal nach Lab um. Eine
  zweite Liste hätte dieselben 17 Farben doppelt geführt. Die Werte mussten nicht geändert werden;
  Tests prüfen, dass jede Palettenfarbe sich selbst trifft und dass typische Kleidungsfarben richtig
  landen (u. a. ausgewaschene und dunkle Jeans → Jeansblau, Navy, Schwarz im Foto, Weiß im Schatten,
  zwei Beige-Töne, Braun, Bordeaux, Oliv).
- **Pixel holen** (`images/pixels.ts`): auf höchstens 100 Pixel an der längeren Kante verkleinern,
  dann `getImageData`. Durchsichtige Stellen bleiben durchsichtig.
- `images/process.ts` und `clipboard.ts` teilen sich jetzt `images/decode.ts` (Bild laden,
  `ImageError`).

## Abhängigkeiten und ihre Begründung

| Paket                                          | Warum                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@imgly/background-removal` 1.4.5 (Laufzeit)   | Freistellen auf dem Gerät, wie im Auftrag. Lizenz AGPL-3.0. Fest auf 1.4.5, weil nur dazu das Datenpaket auf npm liegt.                                                                                                                                                                                                                                                                                   |
| `@imgly/background-removal-data` 1.4.5 (Entw.) | Modell und WASM als Eingabe fürs Bauen (211 MB, nur ein kleiner Teil landet in `dist/`). Kommt aus npm statt von einem fremden CDN. Fest auf 1.4.5. Verlängert `npm ci` in CI um einige Sekunden.                                                                                                                                                                                                         |
| `onnxruntime-web` 1.17.3 (über die Bibliothek) | Rechnet das Modell. Die Bibliothek verlangt `~1.17.0`; nicht von uns direkt eingebunden.                                                                                                                                                                                                                                                                                                                  |
| `zod` 4.6.7 (Override für die Bibliothek)      | Die Bibliothek verlangt zod `~3.21` und `npm audit` meldet dafür (und für zod 3.25) eine Schwachstelle mit hoher Stufe (Speicherverbrauch bei übergroßen Listen); der CI-Workflow bricht bei so etwas ab. Der Override liefert zod 4.6.7, das Plugin leitet `zod` auf `zod/v3` um, die mitgelieferte Schnittstelle von zod 3. Die Bibliothek prüft damit nur ihre eigene Konfiguration aus festen Werten. |
| `lodash` 4.18.1 (Override für die Bibliothek)  | Die Bibliothek verlangt `~4.17.0`, dort meldet `npm audit` eine Schwachstelle mit hoher Stufe (betrifft `_.template` und `_.unset`, die nicht benutzt werden). Der Override nimmt die behobene Version.                                                                                                                                                                                                   |

`npm audit --omit=dev --audit-level=high`: keine Treffer.

## Lizenz

`@imgly/background-removal` und das Datenpaket (Modell) stehen unter der **AGPL-3.0**. Das Repository
ist öffentlich und der Quelltext der veröffentlichten App für jeden einsehbar, was die Anforderung
erfüllt. Wer die App weitergibt oder betreibt, muss die AGPL für das Ganze beachten. Eine
Lizenzdatei im Repository gibt es noch nicht (siehe „Bekannte Punkte“).

## Geprüft

- `npm run check` grün. Neue Tests: Farberkennung (39: Prüfwerte von Sharma für ΔE00, Umrechnung
  nach Lab, jede Palettenfarbe trifft sich selbst, 15 typische Kleidungsfarben, einfarbig Navy →
  Navy 100 %, 70/30 Navy/Weiß mit 0,7/0,3, transparenter Hintergrund ohne Einfluss, Alpha 127/128,
  Bildmitte ohne Freistellung, Schwelle, höchstens drei, Zusammenfassen, 1 und 2 Pixel, gleiche
  Eingabe gleiches Ergebnis, 100 × 100 Pixel unter 50 ms), Transparenz-Erkennung, `ndarray`-Ersatz,
  Schalter in den Einstellungen.
- Im Vorschau-Build im Browser (Chromium, 375 × 812):
  - Erstes Freistellen fragt, lädt 15 Dateien (ca. 54 MB) mit Fortschritt, zeigt die Vorschau; die
    Dateien liegen danach im Cache `background-removal`. Die Konsole meldet keine CSP-Verstöße.
  - Netzwerk: Alle Anfragen gehen an die eigene Adresse oder `blob:`; keine an einen fremden Host.
  - Mit gestopptem Server (offline) neu geladen: das Freistellen läuft ohne Rückfrage und ohne Netz
    durch, auch das Speichern.
  - „Passt“ speichert das freigestellte Bild auf dem hellen Hintergrund (Ecke `#ece8de`, Mitte rot) als
    JPEG; Teil und Bilder haben dieselben Felder wie vorher.
  - Farben: Navy-Hemd → „Navy 91 %“ (der weiße Streifen unter der Schwelle), Jeansblau-Hemd →
    „Jeansblau 97 %“, rot → „Rot 100 %“. „+“ fügt Weiß hinzu, Antippen wählt ab, Hinzufügen und Speichern
    funktionieren.
  - Eingefügtes PNG mit Transparenz: keine Rückfrage, kein Modell, kein Laden der Bibliothek, Farbe
    „Oliv 100 %“.
  - Schalter aus: keine Rückfrage, kein Modell, keine Anfrage an `background-removal`; Farben aus der Mitte.
  - Fehlerfall (Cache leer, Server aus): „Das Freistellen hat nicht geklappt. Es geht mit dem Original
    weiter.“, die Farben kommen aus dem Original, Speichern bleibt möglich.
  - 48-Megapixel-Foto (8064 × 6048) läuft ohne Absturz bis zur Vorschau.
  - Zeiten auf diesem Mac: etwa 7 s vom Auswählen bis zur Vorschau bei 1500 × 2000, im ersten Lauf
    nach dem Laden der Seite und bei 48 MP etwa 15 s; die Schwankung ist groß.

**Nicht geprüft** (nur auf dem echten iPhone möglich): die tatsächliche Geschwindigkeit des Freistellens
und die Zeit bis zur Vorschau (das Ziel „unter 20 Sekunden pro Teil“ ist hier nicht belegt); der
Speicherbedarf der Berechnung auf einem iPhone mit wenig Arbeitsspeicher (Modell und 1024 × 1024
Fließkommabild; bei zu wenig Speicher soll der Fehlerweg greifen, das ist ungetestet); dass Safari
den Hilfsprozess aus `blob:` und die WASM-Datei unter der CSP wie Chromium behandelt; dass Safari die
rund 54 MB im Cache des Service Workers behält (iOS räumt Caches von selten genutzten Seiten ab);
das Verhalten der Rückfrage und der Fortschrittsanzeige bei schlechtem Netz; die Qualität der
Freistellung bei echter Kleidung (getestet wurde mit gezeichneten Formen); Farbvorschläge bei
Kunstlicht.

## Bekannte Punkte

- Das Modell (kleine Variante) „zeigt manchmal Artefakte“ (Herstellerangabe): Deshalb gibt es die
  Vorschau mit „Original behalten“. Bei gemusterten oder dunklen Teilen auf dunklem Untergrund ist
  die Kante ungenau; ein Pinsel zum Nachbessern ist ausdrücklich nicht Teil dieser Änderung.
- Die drei Anpassungen an Abhängigkeiten (`ndarray`, `inquire`, `zod`) sind Pflegeaufwand: Beim
  Aktualisieren der Bibliothek ist zu prüfen, ob sie noch greifen. Ein Test (`ndarrayShim`) und der
  Browser-Test unter der CSP zeigen es.
- Die Bibliothek bleibt auf 1.4.5; eine neuere Version bräuchte das Datenpaket aus dem CDN des
  Herstellers (siehe oben) und ein passendes `onnxruntime-web` 1.21.
- Die erste Installation lädt nur die App (rund 1 MB komprimiert mehr wegen der Bibliothek). Das
  GitHub-Pages-Artefakt wächst um 64 MB; der Cache des Geräts erst, wenn man das Freistellen
  benutzt.
- Wird die Rückfrage beim ersten Freistellen abgelehnt, ist der Schalter aus; wer ihn später
  anschaltet, wird beim nächsten Foto wieder gefragt.
- Ist die Seite beim allerersten Besuch noch nicht vom Service Worker gesteuert (nur in den ersten
  Sekunden), landet der Download nicht im Cache. `isBackgroundModelCached()` bemerkt das und fragt
  beim nächsten Mal erneut.
- Eine Lizenzdatei (AGPL) fehlt im Repository. Das Ganze ist durch die Bibliothek AGPL-pflichtig;
  ob das Repo eine solche Datei bekommt, ist Sache des Eigentümers.
- Die Bibliothek behält ihre Sitzung (Modell im Speicher) bis die Seite neu geladen wird; das Modell
  belegt dann dauerhaft einige hundert MB Arbeitsspeicher.
