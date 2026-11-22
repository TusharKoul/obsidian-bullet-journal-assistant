# Rename Daily Notes on Format Change Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When the user finishes changing *Daily filename format*, offer to rename existing daily notes to the new format.

**Architecture:** A pure planner in `src/core` maps existing paths from the old format to the new one and flags conflicts. The plugin calls it when the format field loses focus, shows a confirm modal and renames through `app.fileManager.renameFile`, which updates links.

**Tech Stack:** TypeScript, Obsidian API, moment (via `DateFormatter`), vitest.

**Spec:** `docs/superpowers/specs/2026-11-22-rename-daily-notes-design.md`

## Global Constraints

- Never import `obsidian` from `src/core`.
- Never overwrite a file; conflicts are skipped and reported.
- Rename only after the user clicks **Rename**; never per keystroke.
- No popup when there is nothing to rename.

## Review Focus

- A target path that is also an existing source (e.g. `MM-DD-YYYY` → `DD-MM-YYYY` swaps two notes): treat as conflict, don't rename either into the other. Test in Task 1.
- Two sources mapping to one target (a coarser new format, e.g. `YYYY-MM`): both are conflicts. Test in Task 1.
- Files under the daily folder that don't match the old format (`notes.md`, already-renamed notes): left alone. Test in Task 1.
- New format containing folders (`YYYY/MM/YYYY-MM-DD`): target paths include folders; parent folders created before renaming. Test in Task 1 (path), manual check in Task 2.
- Field cleared to empty (falls back to default): compare against the saved value after blur, so the plan uses the default format. Manual check in Task 2.

---

### Task 1: Core rename planner

**Files:**
- Create: `src/core/renamePlan.ts`
- Modify: `src/core/index.ts` (export it)
- Test: `tests/core/renamePlan.test.ts`

**Interfaces:**
- Consumes: `parseDailyPath`, `dailyNotePath` from `src/core/paths.ts`; `DateFormatter`.
- Produces:
  ```ts
  export interface Rename { from: string; to: string }
  export interface RenamePlan { renames: Rename[]; conflicts: Rename[] }
  export function planDailyRenames(paths: string[], folder: string, oldFormat: string, newFormat: string, fmt: DateFormatter): RenamePlan
  ```
  `paths` = every markdown path under the daily folder. Candidates: `parseDailyPath(p, folder, oldFormat)` non-null; target `dailyNotePath(date, folder, newFormat)`; skip when target === source. Conflict when the target is in `paths` or more than one candidate shares the target. Output order follows `paths`.

- [ ] **Step 1: Write failing tests** in `tests/core/renamePlan.test.ts` (use `testFormatter`, folder `'J'`):
  - `renames to the new format`: `['J/2026-11-17.md','J/2026-11-19.md']`, `YYYY-MM-DD` → `YYYY-MM-DD (dddd)` gives renames `[{from:'J/2026-11-17.md',to:'J/2026-11-17 (Tuesday).md'},{from:'J/2026-11-19.md',to:'J/2026-11-19 (Thursday).md'}]`, conflicts `[]`.
  - `ignores non-matching files`: adding `'J/notes.md'` and `'J/2026-11-18 (Wednesday).md'` changes nothing above.
  - `same format is a no-op`: old === new → `{renames:[],conflicts:[]}`.
  - `existing target is a conflict`: `['J/2026-11-17.md','J/2026-11-17 (Tuesday).md']` → renames `[]`, conflicts `[{from:'J/2026-11-17.md',to:'J/2026-11-17 (Tuesday).md'}]`.
  - `swap is a conflict`: `['J/11-05-2026.md','J/05-11-2026.md']`, `MM-DD-YYYY` → `DD-MM-YYYY` → renames `[]`, both in conflicts.
  - `shared target is a conflict`: old `YYYY-MM-DD`, new `YYYY-MM`, `['J/2026-11-17.md','J/2026-11-19.md']` → renames `[]`, both conflicts with `to:'J/2026-11.md'`.
  - `new format with folders`: `['J/2026-11-17.md']`, → `YYYY/MM/YYYY-MM-DD` gives `to:'J/2026/11/2026-11-17.md'`.

- [ ] **Step 2: Run** `npx vitest run tests/core/renamePlan.test.ts` — expect FAIL (module not found).
- [ ] **Step 3: Implement** `planDailyRenames` as specified; export from `src/core/index.ts`.
- [ ] **Step 4: Run** `npx vitest run` — all pass.
- [ ] **Step 5: Commit** `feat(core): plan daily note renames for a new filename format`

### Task 2: Offer the rename from settings

**Files:**
- Modify: `src/plugin/vault.ts` (add `rename`)
- Create: `src/plugin/modals/RenameDailyNotesModal.ts`
- Create: `src/plugin/renameDailyNotes.ts`
- Modify: `src/plugin/settings.ts` (daily filename format field)
- Modify: `styles.css` only if the modal needs it
- Modify: `docs/superpowers/specs/2026-11-21-bullet-journal-design.md:70` (one sentence on the rename offer)

**Interfaces:**
- Consumes: `planDailyRenames`, `RenamePlan` (Task 1); `momentFormatter`; `VaultAdapter.markdownFilesUnder`.
- Produces:
  - `VaultAdapter.rename(from: string, to: string): Promise<void>` — ensures the target's parent folder (reuse `ensureFolder`), then `app.fileManager.renameFile(file, normalizePath(to))`. Throws if `from` is missing.
  - `class RenameDailyNotesModal extends Modal` — `constructor(app, plan: RenamePlan, onDone: (confirmed: boolean) => void)`. Title `Rename daily notes?`. Body: `Rename N daily note(s) to the new filename format?`, up to 3 `from → to` lines (filenames relative to the daily folder are fine), `…and K more` if needed, and if conflicts: `K note(s) will be skipped because a note with the new name already exists.` Buttons **Not now** and **Rename** (`mod-cta`). `onDone` fires exactly once from `onClose` (same pattern as `TaskReviewModal`).
  - `offerDailyRenames(plugin: BulletJournalPlugin, oldFormat: string, newFormat: string): void` in `renameDailyNotes.ts` — builds the plan from `plugin.vault.markdownFilesUnder(s.dailyFolder).map(f => f.path)`; returns silently if `plan.renames` is empty; otherwise opens the modal; on confirm renames each sequentially, catching per-file errors; then `new Notice('Bullet Journal: renamed X daily notes' + (skipped ? `, skipped Y` : '') + '.')` where skipped = conflicts + failures.

- [ ] **Step 1:** Add `VaultAdapter.rename`.
- [ ] **Step 2:** Add `RenameDailyNotesModal`.
- [ ] **Step 3:** Add `offerDailyRenames`.
- [ ] **Step 4:** In `settings.ts`, replace the `text('dailyFilenameFormat', …)` call with its own `Setting` + `addText` that keeps the same onChange (empty → default, save), plus: on `focus` record `before = s.dailyFilenameFormat`; on `blur`, if `s.dailyFilenameFormat !== before`, call `offerDailyRenames(this.plugin, before, s.dailyFilenameFormat)` and set `before` to the new value.
- [ ] **Step 5:** Update the spec line 70 with: "Changing the format offers to rename existing daily notes to it."
- [ ] **Step 6: Verify** `npx tsc --noEmit -p . && npx vitest run && npm run build` — all pass.
- [ ] **Step 7: Manual check** in `test-vault` (`npm run reload`): change format `YYYY-MM-DD` → `YYYY-MM-DD (dddd)`, click out → popup lists notes; **Rename** → files renamed, Notice shows count, "Review unresolved tasks" finds them. Change back and click **Not now** → nothing renamed. Typing without leaving the field shows no popup.
- [ ] **Step 8: Commit** `feat(plugin): offer to rename daily notes when the filename format changes`
