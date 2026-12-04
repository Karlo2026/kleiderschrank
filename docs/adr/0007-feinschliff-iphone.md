# ADR 0007: Feinschliff fürs iPhone

**Status:** angenommen (Phase 7)

## Entscheidungen

- **Hinweis „Zum Home-Bildschirm hinzufügen“** (`InstallHint`) oben auf „Heute“, nur wenn die Seite
  in einem iPhone-Browser läuft (Nutzerkennung enthält iPhone oder iPod, und weder `navigator.standalone`
  noch `display-mode: standalone` treffen zu). Er nennt die drei Schritte und erklärt, dass die
  Home-Bildschirm-App einen eigenen Speicher hat und man deshalb erst dort anfangen soll.
  „Verstanden“ blendet ihn aus; das merkt sich die Tabelle `settings` – des Browser-Speichers, in dem
  man ihn weggetippt hat. In der installierten App und auf anderen Geräten erscheint nichts.
- **Leere Zustände mit kurzer Anleitung:**
  - „Heute“ ohne Teile zeigt statt dreier „Noch keine …“-Meldungen eine Willkommens-Karte mit drei
    Schritten und „Erstes Teil erfassen“ (wechselt in den Schrank). Anlass- und Temperatur-Auswahl
    erscheinen erst, wenn es Teile gibt.
  - Der leere Schrank erklärt zusätzlich das Freistellen über die Fotos-App und „Einfügen“.
  - Statistik und Verlauf hatten schon eigene Sätze („Noch nichts eingetragen …“).
- **Navigation:** `TodayPage` bekommt `onNavigate('wardrobe' | 'settings')`; die Erinnerung ans Backup
  und die Willkommens-Karte nutzen es.
- **Kleine iPhones:** Alle Bereiche sind in 375 × 667 benutzbar; die Leiste unten und die feste
  Speichern-Zeile lassen genug Platz. Fester Kopf- und Fußbereich beachten die Sicherheitsabstände
  (`env(safe-area-inset-*)`).
- **Tippflächen:** Alle Knöpfe, Links, Auswahlfelder und Eingaben sind mindestens 44 × 44 pt. Ein
  automatischer Durchlauf über alle Bereiche (Heute, Schrank, Formular, Statistik, Verlauf,
  Einstellungen) fand nur das 24-pt-Kästchen bei „Lieblingsteil“; die ganze Zeile (Kästchen und Text)
  ist als Beschriftung antippbar und 44 pt hoch.
- **Bewegung reduzieren:** Die App animiert fast nichts. Die einzige Animation (Farbwechsel der
  Leiste) steht in `@media (prefers-reduced-motion: no-preference)`; es gibt keine anderen
  Übergänge, Keyframes oder weiches Scrollen.
- **Offline-Test des Produktions-Builds** wie in Blanko: frisch laden, Service Worker aktiv, Server
  stoppen, neu laden – siehe „Geprüft“.
- **README „App aufs iPhone“:** Installieren, eigener Speicher, Backup vom Browser in die
  Home-Bildschirm-App, Backup in Dateien sichern, neue Version, Freistellen.

## Abhängigkeiten und ihre Begründung

Keine neuen.

## Geprüft

- `npm run check` grün (268 Tests), `npm audit --omit=dev --audit-level=high` ohne Treffer.
- Im Browser bei 375 × 667 und 375 × 812: leere App (Willkommens-Karte, leerer Schrank, leere
  Statistik und Verlauf), Hinweis für iPhone-Nutzerkennung (eingeschleust) erscheint, „Verstanden“
  blendet ihn aus und er bleibt nach dem Neuöffnen der Seite weg; Formular, Heute mit Vorschlägen
  und Einstellungen sind auf 667 pt Höhe bedienbar.
- Tippflächen aller Bereiche automatisch gemessen (siehe oben).
- Offline: Produktions-Build ausgeliefert, Service Worker aktiv und die Seite von ihm gesteuert,
  dann den Server gestoppt (ein Abruf einer nicht zwischengespeicherten Adresse scheiterte mit
  Netzfehler) und neu geladen. Die App startete vollständig; Schrank, Teil anlegen und speichern,
  Statistik und Einstellungen funktionierten.
- Keine CSP-Verstöße der App im Produktions-Build.

**Nicht geprüft** (nur auf dem echten iPhone möglich): „Zum Home-Bildschirm“ selbst, Symbol, Name und
Statusleiste der installierten App, Sicherheitsbereiche (Notch, Home-Indikator) auf echten Geräten,
die Erkennung der Nutzerkennung in echtem Safari (hier nur eingeschleust), „Bewegung reduzieren“
als echte Systemeinstellung (nur der Quelltext geprüft: es gibt keine Bewegung außer dem
Farbwechsel unter `no-preference`), Offline-Start der installierten App, und ob sich eine neue
Version auf dem iPhone von selbst ersetzt.

## Bekannte Punkte

- Der Hinweis erkennt nur iPhones (iPad bleibt außen vor, der Auftrag nennt nur das iPhone). Wer die
  Seite in einem anderen iPhone-Browser (z. B. Chrome) öffnet, sieht ihn auch; „Zum Home-Bildschirm“
  gibt es dort aber unter Umständen nicht. Die Schritte nennen Safari.
- Hinweis und Willkommens-Karte stehen bei einer ganz neuen Installation im Browser beide oben und
  schieben die Vorschläge nach unten, bis „Verstanden“ getippt oder das erste Teil erfasst ist.
- Das 24-pt-Kästchen bei „Lieblingsteil“ ist kleiner als 44 pt; die tippbare Fläche (die ganze
  Zeile) ist es nicht.
