import js from '@eslint/js';
import ts from 'typescript-eslint';

export default [
  { ignores: ['**/dist/**', '**/artifacts/**', '**/*.d.ts'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['**/*.mjs'],
    languageOptions: { globals: { Buffer: 'readonly', console: 'readonly', fetch: 'readonly', process: 'readonly', URL: 'readonly', AbortSignal: 'readonly', setTimeout: 'readonly', structuredClone: 'readonly', performance: 'readonly' } },
  },
  {
    files: ['tests/e2e/*.spec.mjs', 'tests/performance/bench.mjs'],
    languageOptions: { globals: { document: 'readonly', Image: 'readonly', performance: 'readonly' } },
  },
];
