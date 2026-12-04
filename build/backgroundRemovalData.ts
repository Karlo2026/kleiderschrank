// Stellt die Modell- und WASM-Dateien des automatischen Freistellens von der eigenen Adresse bereit.
// Quelle ist das Datenpaket `@imgly/background-removal-data` (aus npm, nicht von einem fremden
// Server). Davon kommt nur, was die App braucht: das kleine Modell und die WASM-Dateien ohne
// Mehrfädigkeit (GitHub Pages kann die dafür nötigen Kopfzeilen nicht setzen).
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';
import {
  BACKGROUND_REMOVAL_FOLDER,
  BACKGROUND_REMOVAL_MODEL,
  BACKGROUND_REMOVAL_WASM,
} from '../src/domain/config.ts';

/** Diese Ressourcen aus `resources.json` des Datenpakets werden ausgeliefert. */
const RESOURCES = [BACKGROUND_REMOVAL_MODEL, ...BACKGROUND_REMOVAL_WASM];

interface Chunk {
  hash: string;
  offsets: [number, number];
}
interface Resource {
  size: number;
  mime: string;
  chunks: Chunk[];
}

function dataFolder(): string {
  const require = createRequire(import.meta.url);
  return join(dirname(require.resolve('@imgly/background-removal-data/package.json')), 'dist');
}

/** `resources.json` mit nur den ausgelieferten Ressourcen. */
function readResources(folder: string): Record<string, Resource> {
  const all = JSON.parse(readFileSync(join(folder, 'resources.json'), 'utf8')) as Record<
    string,
    Resource
  >;
  const selected: Record<string, Resource> = {};
  for (const key of RESOURCES) {
    const entry = all[key];
    if (!entry) {
      throw new Error(`Ressource ${key} fehlt im Datenpaket des Freistellens.`);
    }
    selected[key] = entry;
  }
  return selected;
}

/**
 * Anpassungen an den Abhängigkeiten der Freistell-Bibliothek beim Bauen.
 * Zwei von ihnen führen Text als Code aus (`new Function`, `eval`) und würden die Content Security
 * Policy verletzen; sie werden ersetzt:
 * - `ndarray` durch `ndarrayShim.ts`,
 * - in onnxruntime-web ruft ein eingebauter protobufjs-Helfer (`inquire`) `eval("quire"…)` auf, um
 *   optional ein Modul nachzuladen, und fängt jeden Fehler ab. Der Aufruf wird durch einen
 *   Fehlerwurf ersetzt, das Ergebnis (kein Modul) bleibt gleich, die Konsole bleibt frei von
 *   CSP-Meldungen.
 * Außerdem nutzt die Bibliothek die Schnittstelle von zod 3, dessen Version 3.x eine Schwachstelle
 * mit hoher Stufe meldet; sie bekommt zod 4 (Override in `package.json`) und dort `zod/v3`.
 */
export function backgroundRemovalDependencies(): Plugin {
  const shim = fileURLToPath(new URL('./ndarrayShim.ts', import.meta.url));
  const evalCall = /eval\((["'`])quire\1\.replace\(\/\^\/,(["'`])re\2\)\)/g;
  return {
    name: 'kleiderschrank:background-removal-dependencies',
    enforce: 'pre',
    config: () => ({
      resolve: {
        alias: [
          { find: /^ndarray$/, replacement: shim },
          // Die Bibliothek nutzt die Schnittstelle von zod 3. zod 4 liefert sie unter `zod/v3` mit.
          { find: /^zod$/, replacement: 'zod/v3' },
        ],
      },
    }),
    transform(code, id) {
      if (!/[\\/]onnxruntime-web[\\/]/.test(id) || !code.includes('quire')) {
        return undefined;
      }
      const replaced = code.replace(evalCall, '(function(){throw new Error("inquire")})');
      return replaced === code ? undefined : { code: replaced, map: null };
    },
  };
}

export function backgroundRemovalData(): Plugin {
  const folder = dataFolder();
  const resources = readResources(folder);
  const chunkHashes = new Set(
    Object.values(resources).flatMap((resource) => resource.chunks.map((chunk) => chunk.hash)),
  );
  const prefix = `/${BACKGROUND_REMOVAL_FOLDER}/`;

  return {
    name: 'kleiderschrank:background-removal-data',
    // Entwicklungsserver: dieselben Dateien unter derselben Adresse.
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = (request.url ?? '').split('?')[0] ?? '';
        const base = server.config.base.replace(/^\.\//, '/');
        const relative = path.startsWith(base + BACKGROUND_REMOVAL_FOLDER + '/')
          ? path.slice((base + BACKGROUND_REMOVAL_FOLDER + '/').length)
          : path.startsWith(prefix)
            ? path.slice(prefix.length)
            : undefined;
        if (relative === 'resources.json') {
          response.setHeader('Content-Type', 'application/json');
          response.end(JSON.stringify(resources));
        } else if (relative !== undefined && chunkHashes.has(relative)) {
          response.setHeader('Content-Type', 'application/octet-stream');
          response.end(readFileSync(join(folder, relative)));
        } else {
          next();
        }
      });
    },
    // Produktions-Build: in `dist/background-removal/` kopieren.
    closeBundle() {
      const outDir = join(process.cwd(), 'dist', BACKGROUND_REMOVAL_FOLDER);
      if (!existsSync(join(process.cwd(), 'dist'))) {
        return;
      }
      mkdirSync(outDir, { recursive: true });
      writeFileSync(join(outDir, 'resources.json'), JSON.stringify(resources));
      for (const hash of chunkHashes) {
        cpSync(join(folder, hash), join(outDir, hash));
      }
    },
  };
}
