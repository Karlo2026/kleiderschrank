# ADR 0001: Grundgerüst

**Status:** angenommen (Phase 1)

## Entscheidungen

- **Ein einziges Paket, keine Workspaces.** Anders als bei Blanko teilen sich Node und Browser hier
  keinen Code: Es gibt weder Labor noch Server, nur die App im Browser. Workspaces brächten nur
  Verwaltung ohne Nutzen.
- **Werkzeuge wie in Blanko:** TypeScript im Strict-Modus (mit `noUnusedLocals`, `noUnusedParameters`,
  `noUncheckedIndexedAccess`, `erasableSyntaxOnly`, `verbatimModuleSyntax`), ESLint
  `strictTypeChecked`, Prettier (`singleQuote`, `printWidth: 100`), Vitest, knip. `npm run check`
  führt sie nacheinander aus.
- **Schichten per ESLint erzwungen** (`eslint.layers.ts`, `no-restricted-imports` je Ordner):
  `domain` importiert nichts aus den anderen Schichten, nicht React und nicht Dexie und nutzt keine
  Browser-Globals, kein `Date.now()` und kein `Math.random()`; `storage` und `images` importieren
  nur aus `domain` und nicht voneinander; `ui` greift nicht auf Dexie oder IndexedDB zu. Die
  Regeln liegen in einer eigenen Datei, damit `tests/layers.test.ts` sie mit der ESLint-API prüfen
  kann – ein versehentlich gelockerter Verstoß-Schutz fällt so im Check auf. ESLint lädt die
  `.ts`-Datei über das Typ-Entfernen von Node 24.
- **Weitere Sperren in `src/`:** `dangerouslySetInnerHTML`, `innerHTML`/`outerHTML`-Zuweisungen und
  `eval` brechen den Lint.
- **Content Security Policy** als `<meta>`-Tag, eingefügt von einem kleinen Vite-Plugin
  (`vite.config.ts`) nur beim Produktions-Build; der Dev-Server braucht Inline-Skripte. Die Regeln
  sind die aus dem Auftrag. Es gibt keine Inline-Skripte.
- **Service-Worker-Registrierung aus eigener Datei** (`src/register-sw.ts`,
  `injectRegister: false`), damit kein Inline-Skript nötig ist. `registerType: 'autoUpdate'`:
  eine neue Version ersetzt die alte beim nächsten Start.
- **Offline per Precache:** Workbox legt Code, Stile und `index.html` im Cache ab, die Icons über
  das Manifest. `base: './'` für den Unterpfad `/kleiderschrank/`.
- **Systemschriften** statt `@fontsource`: weniger Abhängigkeiten, nichts zu laden, passt auf dem
  iPhone zum Rest. Überschriften nutzen die System-Serife (`ui-serif`).
- **Navigation ohne Router:** Die vier Bereiche sind Zustand in `App.tsx`; eine Router-Bibliothek
  wäre eine Abhängigkeit ohne Gewinn, solange es keine Adressen pro Seite braucht.
- **Icons:** Kleiderbügel in Papierton auf dunklem Grün, einmalig mit einem Wegwerf-Skript
  erzeugt (nicht im Repo). Die Leistenzeichen sind eigene SVG-Pfade in `ui/icons.tsx`, keine
  Emojis und keine Icon-Bibliothek.
- **Stil:** Papierton (`#f4f1ea`), Tinte, ein dunkles Grün als Akzent; Tippflächen der Leiste 63 pt
  hoch. „Bewegung reduzieren“ wird beachtet (Übergänge nur, wenn erlaubt).
- **Workflow** `.github/workflows/pages.yml`: minimale `permissions`, `npm audit --omit=dev
--audit-level=high`, dann Tests, Build und Veröffentlichung. Das Repository
  `karlo2026/kleiderschrank` und GitHub Pages sind noch nicht eingerichtet.
- **Commits** laufen wie bei Blanko unter der anonymen Identität „Karlo2026“ (repo-lokale
  Git-Konfiguration).

## Abhängigkeiten und ihre Begründung

| Paket                                            | Warum                                                                        |
| ------------------------------------------------ | ---------------------------------------------------------------------------- |
| `react`, `react-dom`                             | Oberfläche                                                                   |
| `vite`, `@vitejs/plugin-react`                   | Build und Entwicklungsserver                                                 |
| `vite-plugin-pwa`, `workbox-window`              | Manifest und Service Worker mit Precache; `workbox-window` für die Anmeldung |
| `typescript`, `@types/react`, `@types/react-dom` | Typen                                                                        |
| `@types/node`                                    | Typen für Vite-Konfiguration und die Werkzeug-Tests (Node 24)                |
| `eslint`, `@eslint/js`, `typescript-eslint`      | Lint mit `strictTypeChecked` und Schichtregeln                               |
| `prettier`                                       | Formatierung                                                                 |
| `vitest`                                         | Tests                                                                        |
| `knip`                                           | findet toten Code                                                            |

Laufzeit-Abhängigkeiten sind nur `react` und `react-dom`. Dexie und `fake-indexeddb` kommen in
Phase 2.

## Geprüft

- `npm run check` grün; sechs Tests für die Schichtregeln (Verstöße werden gemeldet, Erlaubtes
  nicht).
- Produktions-Build im Browser mit iPhone-Größe (375 × 812) ausgeliefert: vier Bereiche in der
  Leiste, Wechsel zwischen den Bereichen, Leistenfelder 94 × 63 pt. Die Konsole ist leer, also
  keine CSP-Verstöße. CSP-Tag ist im Build, nicht im Dev-Server.
- Service Worker aktiv, alle 9 Precache-Einträge im Cache. Danach den Server gestoppt und neu
  geladen: Die App kam vollständig aus dem Cache.
- `npm audit --omit=dev --audit-level=high`: keine Treffer.

**Nicht geprüft:** alles, was nur auf dem echten iPhone geht – „Zum Home-Bildschirm“, Symbol und
Name auf dem Home-Bildschirm, Statusleiste, Sicherheitsbereiche (Notch, Home-Indikator), Offline-
Start der installierten App.

## Bekannte Punkte

- `npm audit` (mit Entwicklungswerkzeugen) meldet 4 Hinweise mittlerer Stufe zu `minimatch`
  (Dienstverweigerung) in der Build-Kette von `vite-plugin-pwa`/Workbox. Sie treffen nur den Build
  auf dem eigenen Rechner bzw. in CI, nicht die ausgelieferte App. Der Vorschlag `npm audit fix
--force` würde `vite-plugin-pwa` zurückstufen und wird nicht angewendet.
- Das Repository auf GitHub und die Pages-Einstellung (Quelle: GitHub Actions) fehlen noch; bis
  dahin gibt es die App nur lokal.
