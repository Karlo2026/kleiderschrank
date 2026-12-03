# ADR 0003: Erfassen und Schrank

**Status:** angenommen (Phase 3)

## Entscheidungen

- **Fotos in `images/`** (`process.ts`): Die Datei wird geprüft (`validateImageFile` in `domain`:
  Bildtyp, nicht leer, höchstens 40 MB), als `<img>` geladen und direkt auf die Zielgröße
  gezeichnet – nie in voller Auflösung auf eine Zeichenfläche. So belastet auch ein 48-Megapixel-Foto
  den Speicher kaum. Daraus entstehen `full` (längere Kante 1200 px) und `thumb` (400 px) als JPEG
  (Qualität 0,82). Weil nur das neu gezeichnete Bild gespeichert wird, fallen EXIF-Daten samt
  GPS-Ort weg; das Original wird nie gespeichert. Zeichenflächen werden danach auf 0 × 0 gesetzt,
  damit Safari den Speicher freigibt.
- **Transparenz:** Vor dem Zeichnen wird die Fläche mit einem hellen, ruhigen Ton (`#ece8de`)
  gefüllt. Ein freigestelltes PNG aus der Zwischenablage landet so auf diesem Hintergrund.
- **Laden mit `onload` statt `decode()`:** `decode()` blieb im Test hängen, wenn die Seite nicht im
  Vordergrund war; `onload` ist zuverlässig. Nicht lesbare Bilder (z. B. manche HEIC-Dateien) führen
  zu einer verständlichen Meldung.
- **Drei Wege zum Foto** (`PhotoPicker`): „Foto aufnehmen“ (Kamera, `capture`), „Mediathek“ und
  „Einfügen“ (`navigator.clipboard.read()`, für das in der Fotos-App kopierte Motiv). Das Foto ist
  freiwillig. Solange eines verarbeitet wird, ist „Speichern“ gesperrt.
- **Formular in der Reihenfolge des Auftrags:** Foto (klein, oben), Kategorie, Farben (bis zu 3,
  weitere sind gesperrt), dann freiwillig Formalität, Wärme, Name, Lieblingsteil. Pflicht sind nur
  Kategorie und eine Farbe; Vorgaben sind Formalität „Leger“ (2) und Wärme „Mittel“. Die
  Beschreibungen der Formalitätsstufen stehen in `config.ts`. Das Feld `notes` hat noch keine
  Oberfläche; beim Ändern bleibt eine vorhandene Notiz erhalten.
- **Schrank:** Raster mit 3 Spalten, neueste zuerst, Filter nach Kategorie, Lieblings-Stern auf der
  Kachel. Eine Kachel lädt ihr Vorschaubild erst, wenn sie fast im Bild ist (`IntersectionObserver`,
  600 px Vorlauf) und gibt es wieder frei, wenn sie weit weg scrollt; außerdem
  `content-visibility: auto`. Ohne Foto zeigt sie die erste Farbe des Teils.
- **Detail:** großes Foto, Angaben, Lieblings-Stern (speichert sofort), „Ändern“ und „Löschen“. Die
  Rückfrage nennt, was gelöscht wird (Teil und Foto) und was bleibt (Trage-Einträge).
- **Ändern mit Foto in einem Schritt:** `updateGarment(id, input, images?)` ersetzt Angaben und
  Bilder in einer Transaktion.
- **Aufteilung der Oberfläche:** `WardrobePage` hält nur, welche Ansicht offen ist (Liste, Detail,
  Formular); Hooks `useGarments` und `useObjectUrl` kapseln Laden und Aufräumen. `ui` greift nur über
  `storage` auf Daten zu. Reine Hilfen (`garmentToInput`, `garmentTitle`) liegen in
  `domain/garment.ts`, Nachschlagetabellen (`COLOR_BY_ID` usw.) in `config.ts`.

## Abhängigkeiten und ihre Begründung

Keine neuen.

## Geprüft

- `npm run check` grün (128 Tests, u. a. Größenberechnung, Bilddatei-Prüfung, Anzeigename,
  Ändern mit Bildern und Zurückrollen).
- Im Browser (375 × 812, Vorschau-Build und Dev-Server):
  - Teil mit Foto anlegen, ansehen, Stern setzen, ändern (Foto bleibt), Rückfrage beim Löschen.
  - Ein 8064 × 6048-Bild (48 Megapixel, mit eingebautem EXIF-Block samt GPS-Text) wurde in
    ca. 0,4 s zu 1200 × 900 und 400 × 300 verarbeitet; im Ergebnis fehlt der EXIF-Block.
  - Ein transparentes PNG bekommt den hellen Hintergrund (Ecke `#ece8de`).
  - PDF, leere Datei und ein kaputtes „HEIC“ ergeben je eine klare Meldung.
  - 200 Teile mit Fotos: Liste steht nach ca. 0,1 s, Durchscrollen ohne Ruckler über 27 ms, nach
    dem Scrollen sind nur etwa 12 Vorschaubilder geladen.
  - Im Produktions-Build keine CSP-Verstöße und keine Konsolenmeldungen; Farbfläche und Bilder
    (`blob:`) werden angezeigt.

**Nicht geprüft** (nur auf dem echten iPhone möglich): Kamera und Fotomediathek, „Einfügen“ eines in
der Fotos-App kopierten Motivs (Berechtigungsabfrage von Safari), echte 48-Megapixel-Fotos und
HEIC in Safari, Flüssigkeit des Rasters auf dem Gerät (gemessen wurde ein Chromium-Browser),
Eingabe-Tastatur und Zoomverhalten.

## Bekannte Punkte

- Das Foto wird beim Verkleinern in einem Schritt von bis zu 8000 px auf 1200 px gezeichnet; bei
  feinen Mustern kann das etwas kantig wirken. Falls es auf dem iPhone auffällt, wird in
  Zwischenschritten verkleinert.
- Der Stern in der Detailansicht und das Formular sind getrennte Wege, `favorite` zu ändern; beide
  laufen über `updateGarment`.
