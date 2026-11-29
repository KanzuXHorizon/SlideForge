import js from '@eslint/js';
import ts from 'typescript-eslint';

export default [
  { ignores: ['**/dist/**', '**/artifacts/**', '**/*.d.ts'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['**/*.mjs'],
    languageOptions: { globals: { Buffer: 'readonly', console: 'readonly', fetch: 'readonly', process: 'readonly', URL: 'readonly', AbortSignal: 'readonly', setTimeout: 'readonly', structuredClone: 'readonly' } },
  },
  {
    files: ['tests/e2e/*.spec.mjs'],
    languageOptions: { globals: { document: 'readonly', Image: 'readonly', performance: 'readonly' } },
  },
];
