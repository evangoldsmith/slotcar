// ESLint flat config. Besides the usual TypeScript rules, it fences off
// `src/sim/`: no three.js, no Math.random and no clocks, so the simulation
// stays pure and deterministic (tests/architecture.test.ts checks this too).
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default defineConfig(
  { ignores: ['dist', 'node_modules', 'reference', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  tseslint.configs.strict,
  {
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['*.config.{js,ts}', 'tests/**/*.ts', 'tools/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['src/sim/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['three', 'three/*'], message: 'src/sim/ must not import three.js.' },
            { group: ['**/render/**', '**/ui/**', '**/audio/**'], message: 'src/sim/ is pure.' },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded generator in rng.ts.' },
        { object: 'performance', property: 'now', message: 'The sim has no clock.' },
        { object: 'Date', property: 'now', message: 'The sim has no clock.' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'src/sim/ has no DOM.' },
        { name: 'document', message: 'src/sim/ has no DOM.' },
        { name: 'performance', message: 'The sim has no clock.' },
        { name: 'Date', message: 'The sim has no clock.' },
        { name: 'requestAnimationFrame', message: 'The loop lives outside src/sim/.' },
      ],
    },
  },
  prettier,
);
