# Phase 5 — Monthly Review and Future Log Resurfacing

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Read `2026-11-21-bullet-journal-00-master.md` first. Requires Phases 1–4.

**Goal:** On the first "Open today" (or "Review unresolved tasks") of a new month, run the four-group monthly review from spec §9 (revised). The groups are: (1) open tasks from earlier monthly logs, (2) active projects as links, (3) automatic future-log pull-in, (4) a required "Schedule this month" pass. Progress is tracked in `reviewed:` frontmatter, and the review can be resumed.

**Architecture:** Group collection, project-entry ops, future pull planning, schedule planning, frontmatter list editing and the pending check are in core. The plugin drives one `TaskReviewModal` per interactive group and commits at the end of each group (master Decision 3). A group is recorded in `reviewed` only after it has finished.

**Tech Stack:** as Phase 1.

**Spec:** §8 step 2, §9, §14. Master Decisions 4 and 5.

**Review Focus owned here:** master item 5.

---

### Task 1: Review state and the pending check (core)

**Files:**
- Create: `src/core/frontmatter.ts`, `src/core/monthly.ts`
- Test: `tests/core/frontmatter.test.ts`, `tests/core/monthlyState.test.ts`

**Interfaces:**
- Produces: `readFrontmatterList(content: string, key: string): string[] | null`; `setFrontmatterList(content: string, key: string, values: string[]): string` (writes inline `key: [a, b]`, replaces an inline or block-list value, adds the key, or creates the frontmatter; all other lines unchanged); `REVIEW_GROUPS = ['previous', 'projects', 'future', 'schedule'] as const`; `type ReviewGroup`; `remainingGroups(monthlyContent: string | null): ReviewGroup[]` (`null`, or a missing `reviewed` key → all four); `autoReviewDue(o: { month: string; startDate: string; monthlyContent: string | null; auto: boolean }): boolean`; `lazyMonthlyContent(rendered: string, month: string, startDate: string): string` (master Decision 4).

- [ ] **Step 1: Write failing tests**

```ts
test('setFrontmatterList replaces inline and block forms, adds, creates', () => {
  expect(setFrontmatterList('---\ntype: monthly\nreviewed: [previous]\n---\n# N\n', 'reviewed', ['previous', 'projects']))
    .toBe('---\ntype: monthly\nreviewed: [previous, projects]\n---\n# N\n');
  expect(setFrontmatterList('---\nreviewed:\n  - previous\nmonth: 2026-11\n---\n', 'reviewed', []))
    .toBe('---\nreviewed: []\nmonth: 2026-11\n---\n');
  expect(setFrontmatterList('---\ntype: monthly\n---\n', 'reviewed', [])).toBe('---\ntype: monthly\nreviewed: []\n---\n');
  expect(setFrontmatterList('# N\n', 'reviewed', ['future'])).toBe('---\nreviewed: [future]\n---\n# N\n');
});
test('remainingGroups', () => {
  expect(remainingGroups(null)).toEqual(['previous', 'projects', 'future', 'schedule']);
  expect(remainingGroups('---\nreviewed: [previous, projects]\n---\n')).toEqual(['future', 'schedule']);
  expect(remainingGroups('# hand-made log\n')).toEqual(['previous', 'projects', 'future', 'schedule']);
});
const done = '---\nreviewed: [previous, projects, future, schedule]\n---\n';
test('not due in the start month', () => expect(autoReviewDue({ month: '2026-11', startDate: '2026-11-21', monthlyContent: null, auto: true })).toBe(false));
test('due when the log is missing in a later month', () => expect(autoReviewDue({ month: '2026-12', startDate: '2026-11-21', monthlyContent: null, auto: true })).toBe(true));
test('pending when log exists but reviewed is incomplete', () =>
  expect(autoReviewDue({ month: '2026-12', startDate: '2026-11-21', monthlyContent: '---\nreviewed: []\n---\n', auto: true })).toBe(true));
test('not due when complete or auto off', () => {
  expect(autoReviewDue({ month: '2026-12', startDate: '2026-11-21', monthlyContent: done, auto: true })).toBe(false);
  expect(autoReviewDue({ month: '2026-12', startDate: '2026-11-21', monthlyContent: null, auto: false })).toBe(false);
});
test('lazily created logs', () => {
  expect(readFrontmatterList(lazyMonthlyContent('---\ntype: monthly\n---\n', '2026-11', '2026-11-21'), 'reviewed')).toEqual([...REVIEW_GROUPS]);
  expect(readFrontmatterList(lazyMonthlyContent('---\ntype: monthly\n---\n', '2026-12', '2026-11-21'), 'reviewed')).toEqual([]);
});
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS.** **Step 5: Commit.** `feat(core): monthly review state and pending check`

---

### Task 2: Group planners (core)

**Files:**
- Modify: `src/core/monthly.ts`, `src/core/migrate.ts` (factor the copy and subtask logic out of `planMigration` into an exported `copyTask`, with no behavior change)
- Test: `tests/core/monthlyGroups.test.ts`

**Interfaces:**
- Consumes: `tasksFromNote`, `dedupeCandidates`, `planMigration`, `MigrationContext`, `ResolveProject`.
- Produces:
  - `copyTask(sourceContent: string, cand: Candidate, newId: () => string): { id: string; lines: string[]; sourceOps(marker: Exclude<TaskState, 'other'>): EditOp[] }`.
  - `collectPreviousMonthCandidates(logs: { path: string; month: string; content: string }[], currentMonth: string, resolveProject?: ResolveProject): Candidate[]`. This covers logs with `month < currentMonth`. `inMonthlyLog` is `false` (the flag means "in the *current* log"), and `sourceDate` is `${month}-01`.
  - `projectEntryOps(monthlyContent: string, linktext: string): EditOp[]`. It returns `[]` if `[[linktext]]` is already a root item under `## Projects`. Otherwise it returns `insertItems(['Projects'], 'Projects', [], ['- [[linktext]]'])`.
  - `planFuturePull(futureContent: string, currentMonth: string, ctx: MigrationContext): FileEdit[]`. For every open top-level task under a `## YYYY-MM` heading with month ≤ `currentMonth`, it inserts a copy into `ctx.paths.monthly` under `From future log` (createHeading `From future log`, chain kept, `createIfMissing`). Then it writes one future-log edit with every source `[>]`. With nothing due, it returns `[]`.
  - `scheduleItems(monthlyContent: string): { line: number; raw: string; id?: string; text: string }[]` (open top-level tasks with no revisit date, in any section).
  - `scheduleEdit(path: string, items: ReturnType<typeof scheduleItems>, dates: string[], newId: () => string): FileEdit` (`replaceLine` → `withId(setRevisit(raw, date), id)`).

- [ ] **Step 1: Write failing tests**

```ts
const logs = [
  { path: 'M/2026-09.md', month: '2026-09', content: '## Tasks\n- [ ] sep ^t1\n' },
  { path: 'M/2026-10.md', month: '2026-10', content: '## Tasks\n- [ ] oct ^t2\n- [ ] sep ^t1\n- [x] closed ^t3\n' },
  { path: 'M/2026-11.md', month: '2026-11', content: '## Tasks\n- [ ] now ^t4\n' },
];
test('previous-month candidates: earlier logs only, deduped', () =>
  expect(collectPreviousMonthCandidates(logs, '2026-11').map(c => [c.text, c.path, c.inMonthlyLog]))
    .toEqual([['sep', 'M/2026-09.md', false], ['oct', 'M/2026-10.md', false]]));
test('group 1 "this month" copies without a revisit date and marks the old log', () => {
  const c = collectPreviousMonthCandidates(logs, '2026-11')[1]!;
  const p = planMigration(logs[1]!.content, c, { kind: 'month', revisit: null }, ctx({ monthly: 'M/2026-11.md' }));
  expect(p.edits.map(e => e.path)).toEqual(['M/2026-11.md', 'M/2026-10.md']);
  expect(p.edits[0]!.ops[0]).toMatchObject({ lines: ['- [ ] oct ^t2'] });
});
test('projectEntryOps adds a plain link once', () => {
  const m = '## Tasks\n\n## Projects\n\n## From future log\n';
  const once = applyOps(m, projectEntryOps(m, 'Project Abacus'));
  expect(once).toBe('## Tasks\n\n## Projects\n- [[Project Abacus]]\n\n## From future log\n');
  expect(projectEntryOps(once, 'Project Abacus')).toEqual([]);
});
const future = '# Future Log\n\n## 2026-10\n- [ ] missed ^t5\n\n## 2026-11\n- [[Project Abacus]]\n  - [ ] kickoff ^t6\n- [x] gone ^t7\n\n## 2026-12\n- [ ] later ^t8\n';
test('future pull takes current and earlier months, keeps grouping, no revisit', () => {
  const edits = planFuturePull(future, '2026-11', ctx({ monthly: 'M/2026-11.md', future: 'J/Future Log.md' }));
  expect(edits.map(e => e.path)).toEqual(['M/2026-11.md', 'M/2026-11.md', 'J/Future Log.md']);
  const out = applyOps(future, edits[2]!.ops);
  expect(out).toContain('- [>] missed ^t5'); expect(out).toContain('  - [>] kickoff ^t6');
  expect(out).toContain('- [ ] later ^t8'); expect(out).toContain('- [x] gone ^t7');
  expect(edits[1]!.ops[0]).toMatchObject({ headings: ['From future log'], chain: ['[[Project Abacus]]'], lines: ['- [ ] kickoff ^t6'] });
});
test('future pull with nothing due is empty', () => expect(planFuturePull('# Future Log\n\n## 2027-01\n- [ ] x ^t9\n', '2026-11', ctx())).toEqual([]));
test('scheduleItems and scheduleEdit', () => {
  const m = '## Tasks\n- [ ] a ^t1\n- [ ] b [revisit:: 2026-11-05] ^t2\n## Projects\n- [[Project Abacus]]\n## From future log\n- [ ] c\n';
  const items = scheduleItems(m);
  expect(items.map(i => i.text)).toEqual(['a', 'c']);
  expect(applyOps(m, scheduleEdit('M.md', items, ['2026-12-08', '2026-12-08'], () => 't0000').ops))
    .toBe('## Tasks\n- [ ] a [revisit:: 2026-12-08] ^t1\n- [ ] b [revisit:: 2026-11-05] ^t2\n## Projects\n- [[Project Abacus]]\n## From future log\n- [ ] c [revisit:: 2026-12-08] ^t0000\n');
});
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS** (Phase 3 and 4 migrate tests still green after the `copyTask` refactor). **Step 5: Commit.** `feat(core): monthly review group planners`

---

### Task 3: Monthly review flow and triggers (plugin)

**Files:**
- Create: `src/plugin/monthlyReview.ts`, `test-vault/Journal/Monthly/2026-10.md`, `test-vault/Journal/Future Log.md`
- Modify: `src/plugin/openToday.ts`, `src/plugin/dailyReview.ts` (`createContent.monthly` now uses `lazyMonthlyContent`), `src/plugin/modals/TaskReviewModal.ts` (`onDone` receives `exhausted: boolean`), `src/plugin/main.ts`

**Interfaces:**
- Consumes: Tasks 1–2, `ProjectResolver.listActive`, `ReviewSession`, `availableChoices(c, 'previousMonth')`, `commitReview` edit application (reuse the edit-apply and Notice loop; extract `applyEdits(plugin, edits): Promise<void>` from `dailyReview.ts`).
- Produces: `runMonthlyReview(plugin): Promise<void>`. Command `monthly-review`, "Run or resume monthly review". If `remainingGroups` is empty, it shows `Notice("This month's review is already complete.")`.

Flow:
1. Make sure the current monthly log exists. If it's missing, create it from the monthly template with `reviewed: []`.
2. For each group in `remainingGroups(content)`, in order:
   - **previous:** a `ReviewSession` over `collectPreviousMonthCandidates(...)`. Choices come from `availableChoices(c, 'previousMonth')`. "This month" (`m`) has no picker and gives `{ kind: 'month', revisit: null }`. Commit on close. Record the group only if the session was exhausted. If it wasn't, stop the whole review here.
   - **projects:** one screen per project from `listActive()` that isn't already under `## Projects`. The title is the project's linktext and the subtitle is `{open task count} open tasks`. `y` applies `projectEntryOps`. `n` changes nothing. `c` runs `app.fileManager.processFrontMatter(file, fm => { fm.status = 'done' })`. Each choice is applied immediately. Record the group only if exhausted, otherwise stop.
   - **future:** `applyEdits(planFuturePull(...))`, then record the group. There's no modal.
   - **schedule:** one screen per `scheduleItems` entry. `r` opens a date picker (initial `addDays(today, revisitDelayDays)`) and `s` uses the default. On close, every remaining item gets the default. Apply one `scheduleEdit`, then record the group. This group always finishes.
   - Recording a group means `vault.process(log, c => setFrontmatterList(c, 'reviewed', [...done, group]))`.
3. Trigger it from `openToday`: after the "note exists → open" check and before collecting, `if (autoReviewDue(...)) await runMonthlyReview(plugin)`. Then the daily flow continues whatever happened. `review-unresolved` does the same check first.

- [ ] **Step 1: Implement.** **Step 2: `npm run build`** green.
- [ ] **Step 3: Manual check** (set Start date to `2026-10-01`, with fixtures: the October log has open tasks; the future log has `## 2026-10`, `## <current month>` and `## <next month>` entries, so edit the headings to match the real current month; there is one active project and one with `status: done`):
  - Delete the current month's log and today's note, then click the ribbon → the monthly review opens before the daily review.
  - Group 1: `m` copies an October task into this month's `## Tasks` with no revisit, and October's copy is `[>]`. `Esc` partway → reopen with "Run or resume monthly review" → only the October tasks you haven't decided appear. `reviewed` doesn't include `previous` until the group is finished.
  - Group 2: only the active project is offered. `y` → `- [[Project Abacus]]` under `## Projects`, and no tasks are copied. `c` on another active project sets `status: done`, so it isn't offered next month.
  - Group 3 runs without prompting: entries from earlier and current months appear under `## From future log`, grouped, and their future-log lines are `[>]`. Next month's entries are untouched.
  - Group 4: every dateless task is offered. `r` with a custom date works. `Esc` halfway → all remaining tasks get today+7. `reviewed: [previous, projects, future, schedule]`.
  - Then the daily review runs as usual. Clicking the ribbon again just opens today's note.
  - In the start month (Start date = the 1st of the current month, log missing) → no monthly review. "This month" in a daily review creates a log with all four groups recorded as reviewed.
- [ ] **Step 4: `npm test && npm run build`** green.
- [ ] **Step 5: Commit.** `feat(plugin): monthly review with resume and auto-trigger`
