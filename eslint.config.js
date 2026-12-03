// ESLint-Konfiguration: strikte Typprüfung plus Schichtregeln für src/.
// Formatierung übernimmt Prettier, daher hier nur inhaltliche Regeln.
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import { layerRules } from './eslint.layers.ts';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**'] },
  eslint.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'dangerouslySetInnerHTML ist verboten: Texte zeigt React nur als Text an.',
        },
        {
          selector: 'AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]',
          message: 'innerHTML ist verboten.',
        },
      ],
      'no-eval': 'error',
      'no-implied-eval': 'error',
    },
  },
  ...layerRules,
);
