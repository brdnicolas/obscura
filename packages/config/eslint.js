// Shared flat ESLint config for every Obscura package.
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Only @obscura/immich-adapter may import the Immich SDK (see ADR 0007). */
const sdkBoundary = {
  'no-restricted-imports': [
    'error',
    {
      paths: [{ name: '@immich/sdk', message: 'Use @obscura/immich-adapter instead (ADR 0007).' }],
    },
  ],
};

/** @param {{ rootDir: string, sdkAllowed?: boolean }} options rootDir: pass import.meta.dirname */
export function base({ rootDir, sdkAllowed = false }) {
  return tseslint.config(
    { ignores: ['dist', 'coverage', '**/*.gen.ts'] },
    js.configs.recommended,
    ...tseslint.configs.strict,
    {
      languageOptions: { globals: { ...globals.node }, parserOptions: { tsconfigRootDir: rootDir } },
      rules: {
        '@typescript-eslint/consistent-type-imports': 'error',
        '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
        ...(sdkAllowed ? {} : sdkBoundary),
      },
    },
    {
      files: ['**/*.test.{ts,tsx}', '**/test-utils.{ts,tsx}'],
      rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
    },
  );
}

/** @param {{ rootDir: string }} options */
export function react({ rootDir }) {
  return tseslint.config(...base({ rootDir }), {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  });
}
