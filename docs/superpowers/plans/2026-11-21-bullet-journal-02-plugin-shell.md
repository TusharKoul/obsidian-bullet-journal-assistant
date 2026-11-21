# Phase 2 — Plugin Shell: Settings and "Open today"

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Read `2026-11-21-bullet-journal-00-master.md` first. Requires Phase 1.

**Goal:** One click (ribbon or command) opens today's daily note and creates it from the template (default or override) if it's missing. Adds a settings tab, the start date stored on first load, and CSS for the BuJo markers.

**Architecture:** Path logic goes in core (`paths.ts`). The settings data model is a module with no `obsidian` imports, so it can be unit-tested. The vault adapter is the only place that touches files. In this phase, "Open today" does spec §8 steps 1 and 5 with nothing carried. Phases 3 and 5 add the review steps.

**Tech Stack:** as Phase 1.

**Spec:** §5, §6 (CSS), §7, §8 steps 1 and 5, §11.

---

### Task 1: Settings model, start date, settings tab

**Files:**
- Create: `src/plugin/settingsModel.ts` (no `obsidian` import), `src/plugin/settings.ts` (the `PluginSettingTab`)
- Modify: `src/plugin/main.ts`
- Test: `tests/plugin/settingsModel.test.ts`

**Interfaces:**
- Produces:
```ts
export interface BujoSettings {
  dailyFolder: string; monthlyFolder: string; futureLogPath: string; projectsFolder: string; templatesFolder: string;
  dailyFilenameFormat: string; titleDateFormat: string;
  templateOverrides: { daily: string; monthly: string; future: string; project: string }; // '' = built-in
  projectTasksHeadings: string[]; revisitDelayDays: number; startDate: string | null;
  importDateFormats: string[]; autoMonthlyReview: boolean; completionSync: boolean;
}
export const DEFAULT_SETTINGS: BujoSettings; // values from master Global Constraints; importDateFormats ['YYYY-MM-DD']; both booleans true; startDate null
export function mergeSettings(saved: unknown): BujoSettings;     // shallow-merges known keys, deep for templateOverrides; ignores wrong-typed values
export function resolveTemplatePath(override: string, templatesFolder: string): string | null; // '' → null; no '/' → `${templatesFolder}/${override}`; adds '.md' if missing
```
- `main.ts`: `settings: BujoSettings`; `loadSettings()`/`saveSettings()`. In `onload`, if `settings.startDate === null`, set it to today and save.

- [ ] **Step 1: Write failing tests**

```ts
test('defaults when nothing saved', () => expect(mergeSettings(undefined)).toEqual(DEFAULT_SETTINGS));
test('keeps saved values and fills new keys', () => {
  const s = mergeSettings({ dailyFolder: 'Days', templateOverrides: { daily: 'T/day.md' }, revisitDelayDays: 'x' });
  expect(s.dailyFolder).toBe('Days');
  expect(s.templateOverrides).toEqual({ ...DEFAULT_SETTINGS.templateOverrides, daily: 'T/day.md' });
  expect(s.revisitDelayDays).toBe(7);
});
test('resolveTemplatePath', () => {
  expect(resolveTemplatePath('', 'Journal/Templates')).toBeNull();
  expect(resolveTemplatePath('Daily', 'Journal/Templates')).toBe('Journal/Templates/Daily.md');
  expect(resolveTemplatePath('X/y.md', 'Journal/Templates')).toBe('X/y.md');
});
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement the model, then the settings tab** with one control per §11 setting. Lists are comma-separated text. Start date is an ISO text field validated with `isIsoDate`. Changes save on edit. **Step 4: Run → PASS.**
- [ ] **Step 5: Manual check.** Reload the plugin in `test-vault`. `test-vault/.obsidian/plugins/bullet-journal-assistant/data.json` contains today's `startDate`. Editing a setting persists across a reload.
- [ ] **Step 6: Commit.** `feat(plugin): settings model, tab and start date`

---

### Task 2: Path helpers in core

**Files:**
- Create: `src/core/paths.ts`
- Test: `tests/core/paths.test.ts`

**Interfaces:**
- Produces: `dailyNotePath(iso: string, folder: string, filenameFormat: string, fmt: DateFormatter): string`; `parseDailyPath(path: string, folder: string, filenameFormat: string, fmt: DateFormatter): string | null` (the part of the path under `folder`, minus `.md`, parsed strictly; `null` otherwise); `monthlyLogPath(month: string, folder: string): string`.

- [ ] **Step 1: Write failing tests**

```ts
test('daily path', () => expect(dailyNotePath('2026-11-21', 'Journal/Daily', 'YYYY-MM-DD', testFormatter)).toBe('Journal/Daily/2026-11-21.md'));
test('format may contain folders', () => expect(dailyNotePath('2026-11-21', 'J', 'YYYY/MM/YYYY-MM-DD', testFormatter)).toBe('J/2026/11/2026-11-21.md'));
test('parseDailyPath', () => {
  expect(parseDailyPath('Journal/Daily/2026-11-21.md', 'Journal/Daily', 'YYYY-MM-DD', testFormatter)).toBe('2026-11-21');
  expect(parseDailyPath('Journal/Daily/notes.md', 'Journal/Daily', 'YYYY-MM-DD', testFormatter)).toBeNull();
  expect(parseDailyPath('Other/2026-11-21.md', 'Journal/Daily', 'YYYY-MM-DD', testFormatter)).toBeNull();
});
test('monthly path', () => expect(monthlyLogPath('2026-11', 'Journal/Monthly')).toBe('Journal/Monthly/2026-11.md'));
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS.** **Step 5: Commit.** `feat(core): journal path helpers`

---

### Task 3: Vault adapter, moment formatter, template loader

**Files:**
- Create: `src/plugin/dates.ts`, `src/plugin/vault.ts`, `src/plugin/templates.ts`

**Interfaces:**
- Consumes: `applyOps`, `FileEdit`, `renderTemplate`, `DEFAULT_TEMPLATES`, `resolveTemplatePath`.
- Produces:
  - `momentFormatter: DateFormatter` (uses `moment` from `obsidian`, strict parse); `todayIso(): string` (local date).
  - `class VaultAdapter { constructor(app: App); read(path): Promise<string | null>; exists(path): boolean; create(path, content): Promise<TFile> /* creates missing parent folders */; applyFileEdit(e: FileEdit): Promise<void> /* createIfMissing → create, then vault.process(file, c => applyOps(c, e.ops)) */; markdownFilesUnder(folder: string): TFile[]; open(path): Promise<void> /* openFile in the active leaf */ }`
  - `loadTemplate(kind: 'daily'|'monthly'|'future'|'project', s: BujoSettings, vault: VaultAdapter): Promise<string>`. It returns the override file's content if one is set and it exists. Otherwise it returns the default (`daily` uses `s.titleDateFormat`). If an override path is set but missing, it shows a `Notice` and falls back to the default.

- [ ] **Step 1: Implement the three modules.** In `applyFileEdit`, if the file is missing and there's no `createIfMissing`, throw `EditConflictError(path, ops[0], 'file missing')`.
- [ ] **Step 2: `npm run build`.** Expected: exit 0, no type errors.
- [ ] **Step 3: Commit.** `feat(plugin): vault adapter, moment formatter, template loader`

(These modules are exercised by Task 4's manual check and by every later phase.)

---

### Task 4: "Open today" command, ribbon button, marker CSS

**Files:**
- Create: `src/plugin/openToday.ts`, `test-vault/Markers sample.md`
- Modify: `src/plugin/main.ts`, `styles.css`, `README.md` (usage section)

**Interfaces:**
- Produces: `openToday(plugin: BulletJournalPlugin): Promise<void>`. If the note at `dailyNotePath(todayIso(), …)` exists, open it. Otherwise render the daily template with `{ carried: [] }`, create it, and open it. Phases 3 and 5 extend this function. Command id `open-today`, name "Open today". Ribbon icon `calendar-check`, tooltip "Open today".

- [ ] **Step 1: Implement and register** the command and ribbon in `onload`.
- [ ] **Step 2: CSS.** `styles.css` targets `input[data-task=">"]`, `input[data-task="<"]` and `input[data-task="-"]`, plus the matching `li[data-task]`, in both reading view and live preview. `>` shows a right-arrow glyph, `<` a left-arrow, `-` a dash with struck-through, muted text. None of them looks like a checked box. `Markers sample.md` has one line of each marker.
- [ ] **Step 3: Manual check in `test-vault`** (`npm run build && npm run install-vault`, then reload Obsidian):
  - Ribbon click with no note → `Journal/Daily/<today>.md` is created with frontmatter `type: daily`, H1 like `# Saturday, 21 November 2026`, three blank lines, `## Carried over`, and it's opened.
  - A second click opens the same file. No duplicate is created and the content is unchanged.
  - Set the daily override to a file with `# {{weekday}} {{date}}`, delete today's note, click → the override is used.
  - `Markers sample.md` renders `>`, `<` and `-` distinctly in both reading view and live preview.
- [ ] **Step 4: `npm test && npm run build`** green.
- [ ] **Step 5: Commit.** `feat(plugin): Open today command, ribbon and marker styles`
