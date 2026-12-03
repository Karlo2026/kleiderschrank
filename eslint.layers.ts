// Schichtregeln für src/: Wer darf was importieren. Eigene Datei, damit ein Test sie prüfen kann.
import type { Linter } from 'eslint';

interface Forbidden {
  layers?: string[];
  packages?: string[];
}

/** Baut eine Regel, die Importe aus den genannten Schichten und Paketen verbietet. */
function forbid(message: string, { layers = [], packages = [] }: Forbidden): Linter.RulesRecord {
  return {
    'no-restricted-imports': [
      'error',
      {
        paths: packages.map((name) => ({ name, message })),
        patterns: [
          ...layers.map((layer) => ({ group: [`**/${layer}`, `**/${layer}/**`], message })),
          ...packages.map((name) => ({ group: [`${name}/**`], message })),
        ],
      },
    ],
  };
}

export const layerRules: Linter.Config[] = [
  // domain: rein, ohne Browser, React, Dexie und andere Schichten.
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      ...forbid('domain ist rein und importiert aus keiner anderen Schicht.', {
        layers: ['storage', 'images', 'ui'],
        packages: ['react', 'react-dom', 'dexie'],
      }),
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'Keine Browser-APIs in domain.' },
        { name: 'document', message: 'Keine Browser-APIs in domain.' },
        { name: 'localStorage', message: 'Keine Browser-APIs in domain.' },
        { name: 'indexedDB', message: 'Keine Browser-APIs in domain.' },
      ],
    },
  },
  {
    files: ['src/domain/**/*.ts'],
    ignores: ['src/domain/**/*.test.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'Date',
          property: 'now',
          message: 'Das Datum kommt als Parameter in domain.',
        },
        { object: 'Math', property: 'random', message: 'Zufall nur über einen Seed-Generator.' },
      ],
    },
  },
  // storage und images: nur aus domain.
  {
    files: ['src/storage/**/*.ts'],
    rules: forbid('storage importiert nur aus domain (und images nicht).', {
      layers: ['ui', 'images'],
      packages: ['react', 'react-dom'],
    }),
  },
  {
    files: ['src/images/**/*.ts'],
    rules: forbid('images importiert nur aus domain.', {
      layers: ['ui', 'storage'],
      packages: ['react', 'react-dom', 'dexie'],
    }),
  },
  // ui: nie direkt auf IndexedDB oder Dexie.
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: {
      ...forbid('ui greift nie direkt auf Dexie zu, sondern nur über storage.', {
        packages: ['dexie', 'fake-indexeddb'],
      }),
      'no-restricted-globals': [
        'error',
        { name: 'indexedDB', message: 'IndexedDB nur über storage.' },
      ],
    },
  },
];
