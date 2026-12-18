import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['.next', 'dist', 'node_modules', 'next-env.d.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts', 'src/**/*.tsx', 'app/**/*.tsx'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['server/**/*.ts', 'app/api/**/*.ts', 'tests/**/*.ts', 'next.config.ts'],
    languageOptions: { globals: globals.node },
  },
);
