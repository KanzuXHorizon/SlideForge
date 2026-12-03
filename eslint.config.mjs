import js from '@eslint/js';
import ts from 'typescript-eslint';

export default [
  { ignores: ['**/dist/**', '**/artifacts/**', '**/*.d.ts'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
    },
  },
  {
    files: ['packages/**/src/**/*.ts'],
    rules: {
      // Prevent stdout writes from corrupting MCP stdio JSON-RPC framing or polluting domain libraries.
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['**/*.mjs'],
    languageOptions: { globals: { Buffer: 'readonly', console: 'readonly', fetch: 'readonly', process: 'readonly', URL: 'readonly', AbortSignal: 'readonly', setTimeout: 'readonly', structuredClone: 'readonly', performance: 'readonly' } },
  },
  {
    files: ['tests/e2e/*.spec.mjs', 'tests/performance/bench.mjs'],
    languageOptions: { globals: { document: 'readonly', Image: 'readonly', performance: 'readonly' } },
  },
  {
    files: ['tests/**/*.mjs'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'test', property: 'skip', message: 'Skipped tests are forbidden by AGENTS.md; fix or mark blocked explicitly.' },
        { object: 'test', property: 'only', message: 'Focused test.only commits are forbidden by AGENTS.md.' },
        { object: 'it', property: 'skip', message: 'Skipped tests are forbidden by AGENTS.md.' },
        { object: 'it', property: 'only', message: 'Focused it.only commits are forbidden by AGENTS.md.' },
        { object: 'describe', property: 'skip', message: 'Skipped suites are forbidden by AGENTS.md.' },
        { object: 'describe', property: 'only', message: 'Focused describe.only commits are forbidden by AGENTS.md.' },
      ],
    },
  },
];
