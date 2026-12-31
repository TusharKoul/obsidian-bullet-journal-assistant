import { defineConfig, globalIgnores } from 'eslint/config';
import obsidianmd from 'eslint-plugin-obsidianmd';

export default defineConfig([
  globalIgnores(['main.js', 'esbuild.config.mjs', 'scripts/', 'test-vault/']),
  ...obsidianmd.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        // Files outside tsconfig.json's `include`.
        projectService: { allowDefaultProject: ['eslint.config.mjs', 'vitest.config.ts'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  // The `obsidian` package has only types, so tests can't get `moment` from it.
  // Why we keep moment: docs/decisions.md.
  {
    files: ['tests/support/momentFormatter.ts'],
    rules: { '@typescript-eslint/no-restricted-imports': 'off' },
  },
  {
    files: ['package.json'],
    rules: {
      'depend/ban-dependencies': ['error', { presets: ['native', 'microutilities', 'preferred'], allowed: ['moment'] }],
    },
  },
]);
