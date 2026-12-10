import { base } from '@obscura/config/eslint';

// Root dev scripts only; each package has its own config.
export default [
  ...base({ rootDir: import.meta.dirname }),
  { ignores: ['apps/**', 'packages/**', 'dev/**'] },
  { files: ['scripts/**'], rules: { '@typescript-eslint/no-non-null-assertion': 'off' } },
];
