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
  {
    files: ['src/plugin/settings.ts'],
    rules: {
      // Wants Obsidian 1.13's getSettingDefinitions(). Older versions would still need display(), so every
      // setting would be described twice. See docs/backlog.md.
      'obsidianmd/settings-tab/prefer-setting-definitions': 'off',
    },
  },
  // The `obsidian` package has only types, so tests can't get `moment` from it.
  // Why we keep moment: Decision 13 in docs/superpowers/plans/2026-11-21-bullet-journal-00-master.md.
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
