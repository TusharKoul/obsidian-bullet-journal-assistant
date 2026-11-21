# Phase 7 — Import Old Notes

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Read `2026-11-21-bullet-journal-00-master.md` first. Requires Phases 1–4.

**Goal:** An "Import old notes" command. The user picks a folder and a date range. The plugin recognizes daily notes in it by filename (the configured formats) or by `date` frontmatter, and sends their open tasks through the normal daily review. Files are never moved or renamed.

**Architecture:** Note recognition and range filtering are in core and reuse `tasksFromNote`/`dedupeCandidates`. The plugin modal collects the inputs and calls `runDailyReview({ candidates })` from Phase 3.

**Tech Stack:** as Phase 1.

**Spec:** §8 "Import old notes", §11 ("Filename date formats to recognize").

---

### Task 1: Recognize old daily notes (core)

**Files:**
- Create: `src/core/importer.ts`
- Test: `tests/core/importer.test.ts`

**Interfaces:**
- Consumes: `DateFormatter`, `tasksFromNote`, `dedupeCandidates`, `ResolveProject`.
- Produces: `recognizeDailyNote(path: string, content: string, formats: string[], fmt: DateFormatter): string | null` (strict-parses the basename without `.md` against each format; otherwise uses frontmatter `date:` if it's an ISO date); `collectImportCandidates(notes: { path: string; content: string }[], range: { from: string; to: string }, formats: string[], fmt: DateFormatter, resolveProject?: ResolveProject): Candidate[]` (recognized notes with `from ≤ date ≤ to`, inclusive).

- [ ] **Step 1: Write failing tests**

```ts
const F = ['YYYY-MM-DD', 'DD.MM.YYYY'];
test('recognizes by filename in any configured format', () => {
  expect(recognizeDailyNote('Old/2024-03-05.md', '', F, testFormatter)).toBe('2024-03-05');
  expect(recognizeDailyNote('Old/05.03.2024.md', '', F, testFormatter)).toBe('2024-03-05');
});
test('falls back to date frontmatter', () =>
  expect(recognizeDailyNote('Old/Tuesday.md', '---\ndate: 2024-03-05\n---\n', F, testFormatter)).toBe('2024-03-05'));
test('ignores other notes', () => expect(recognizeDailyNote('Old/ideas.md', '# ideas', F, testFormatter)).toBeNull());
test('range filter and old markers read with their meanings', () => {
  const cs = collectImportCandidates([
    { path: 'Old/2024-03-04.md', content: '- [ ] before' },
    { path: 'Old/2024-03-05.md', content: '- [ ] keep\n- [>] moved\n- [<] scheduled\n- [-] dropped\n- [x] done\n' },
    { path: 'Old/2024-03-10.md', content: '- [ ] last day' },
  ], { from: '2024-03-05', to: '2024-03-10' }, F, testFormatter);
  expect(cs.map(c => c.text)).toEqual(['keep', 'last day']);
});
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS.** **Step 5: Commit.** `feat(core): recognize and collect old daily notes`

---

### Task 2: Import command and modal (plugin)

**Files:**
- Create: `src/plugin/importOld.ts`, `src/plugin/modals/ImportModal.ts`, `test-vault/Old journal/2024-03-05.md`, `test-vault/Old journal/Tuesday.md` (with `date:` frontmatter), `test-vault/Old journal/ideas.md`
- Modify: `src/plugin/main.ts`, `README.md`

**Interfaces:**
- Consumes: `collectImportCandidates`, `runDailyReview(plugin, { candidates, ensureToday: true, openTodayAfter: false })`, `ProjectResolver.resolve`, `VaultAdapter.markdownFilesUnder`.
- Produces: command `import-old-notes`, "Import old notes". `ImportModal` has a folder field (with an `AbstractInputSuggest` over vault folders), From and To date inputs (both required, from ≤ to), and an Import button. On submit: read every markdown file under the folder (recursively) and collect the candidates. With none, show `Notice("No open tasks found in that folder and date range.")`. Otherwise run the daily review over those candidates. "Today" adds tasks under `## Carried over` in today's note if it exists, and creates the note if it doesn't.

- [ ] **Step 1: Implement.** **Step 2: `npm run build`** green.
- [ ] **Step 3: Manual check:**
  - Import `Old journal` for 2024-03-01..2024-03-31 → the open tasks from `2024-03-05.md` and `Tuesday.md` appear. Nothing from `ideas.md` does.
  - `t` → the task appears in today's note, and the old line becomes `[>]` with an ID. The file is still at the same path with the same name.
  - Import again → the decided tasks don't come back. Skipped ones do.
  - A narrow range that excludes everything → the Notice appears.
- [ ] **Step 4: `npm test && npm run build`** green.
- [ ] **Step 5: Commit.** `feat(plugin): import old notes into the daily review`
