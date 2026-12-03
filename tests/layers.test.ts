// Prüft, dass die ESLint-Schichtregeln Verstöße wirklich melden (und Erlaubtes durchlassen).
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import { layerRules } from '../eslint.layers.ts';

const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [
    { files: ['**/*.ts'], languageOptions: { parser: tseslint.parser } },
    ...layerRules,
  ],
});

async function messages(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((message) => message.message);
}

describe('Schichtregeln', () => {
  it('domain darf nichts aus storage, images oder ui importieren', async () => {
    for (const layer of ['storage', 'images', 'ui']) {
      const found = await messages('src/domain/a.ts', `import { x } from '../${layer}/x.ts';`);
      expect(found, layer).toHaveLength(1);
    }
  });

  it('domain darf weder React noch Dexie importieren', async () => {
    expect(await messages('src/domain/a.ts', `import 'react';`)).toHaveLength(1);
    expect(await messages('src/domain/a.ts', `import Dexie from 'dexie';`)).toHaveLength(1);
  });

  it('domain darf keine Browser-APIs, kein Date.now und kein Math.random nutzen', async () => {
    expect(await messages('src/domain/a.ts', `const a = window;`)).toHaveLength(1);
    expect(await messages('src/domain/a.ts', `const a = Date.now();`)).toHaveLength(1);
    expect(await messages('src/domain/a.ts', `const a = Math.random();`)).toHaveLength(1);
  });

  it('storage und images dürfen aus domain importieren, aber nicht aus ui', async () => {
    for (const folder of ['storage', 'images']) {
      const file = `src/${folder}/a.ts`;
      expect(await messages(file, `import { x } from '../domain/model.ts';`)).toHaveLength(0);
      expect(await messages(file, `import { x } from '../ui/App.tsx';`)).toHaveLength(1);
    }
  });

  it('storage und images importieren nicht voneinander', async () => {
    expect(await messages('src/storage/a.ts', `import { x } from '../images/a.ts';`)).toHaveLength(
      1,
    );
    expect(await messages('src/images/a.ts', `import { x } from '../storage/a.ts';`)).toHaveLength(
      1,
    );
  });

  it('ui greift nicht direkt auf Dexie oder IndexedDB zu', async () => {
    expect(await messages('src/ui/a.tsx', `import Dexie from 'dexie';`)).toHaveLength(1);
    expect(await messages('src/ui/a.tsx', `const a = indexedDB;`)).toHaveLength(1);
    expect(await messages('src/ui/a.tsx', `import { x } from '../storage/db.ts';`)).toHaveLength(0);
  });
});
