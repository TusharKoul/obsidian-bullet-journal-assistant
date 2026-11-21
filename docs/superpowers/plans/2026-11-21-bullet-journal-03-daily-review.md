# Phase 3 — ID Index, Daily Review and Migration Edits

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Read `2026-11-21-bullet-journal-00-master.md` first. Requires Phases 1–2.

**Goal:** "Open today" and "Review unresolved tasks" walk through every unresolved task, one per screen: Today, This month (with revisit date), Future → month, Done, Drop, Skip. They write targeted edits, keep the grouping chain, copy open subtasks, remove duplicates by ID, show migration counts, and apply Done/Drop to every open copy.

**Architecture:** The core has the ID index, candidate collection, `planMigration` and a `ReviewSession` that buffers decisions and produces one ordered commit plan. The plugin has the index service, a generic one-task-per-screen modal, and the commit routine (master Decisions 2 and 3). "Park in project" and project detection come in Phase 4. Until then, "This month" is shown for every task.

**Tech Stack:** as Phase 1.

**Spec:** §6 (identity, subtasks, revisit), §8 steps 3–6, §8a (Done/Drop on all copies), §10 last paragraph (index).

**Review Focus owned here:** master items 3 (collection) and 4 (ordering, conflict Notice).

---

### Task 1: Task ID index (core)

**Files:**
- Create: `src/core/taskIndex.ts`
- Test: `tests/core/taskIndex.test.ts`

**Interfaces:**
- Consumes: `parseNote`, `allItems`, `TaskCopy`.
- Produces: `class TaskIndex { updateFile(path: string, content: string): void; removeFile(path: string): void; renameFile(from: string, to: string): void; copiesOf(id: string): TaskCopy[] /* files sorted by path, then line */; statesIn(path: string): Map<string, TaskState>; ids(): Set<string> }`; `migrationCount(copies: TaskCopy[]): number` (master Decision 7). Every task item with an `id` is indexed, subtasks included.

- [ ] **Step 1: Write failing tests**

```ts
const idx = new TaskIndex();
beforeEach(() => {
  idx.updateFile('D/1.md', '- [>] a ^t1111\n\t- [>] s ^t2222\n');
  idx.updateFile('D/2.md', '- [>] a ^t1111\n');
  idx.updateFile('M/11.md', '- [ ] a [revisit:: 2026-11-28] ^t1111\n');
});
test('copiesOf lists every file in path order', () =>
  expect(idx.copiesOf('t1111').map(c => [c.path, c.state])).toEqual([['D/1.md','migrated'],['D/2.md','migrated'],['M/11.md','open']]));
test('subtasks are indexed', () => expect(idx.ids()).toContain('t2222'));
test('update replaces a file, remove and rename', () => {
  idx.updateFile('D/2.md', 'nothing');
  idx.renameFile('M/11.md', 'M/Nov.md');
  idx.removeFile('D/1.md');
  expect(idx.copiesOf('t1111').map(c => c.path)).toEqual(['M/Nov.md']);
});
test('migrationCount counts migrated and scheduled', () => expect(migrationCount(idx.copiesOf('t1111'))).toBe(2));
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS.** **Step 5: Commit.** `feat(core): task id index`

---

### Task 2: Index service (plugin)

**Files:**
- Create: `src/plugin/indexService.ts`
- Modify: `src/plugin/main.ts`

**Interfaces:**
- Consumes: `TaskIndex`, `VaultAdapter`.
- Produces: `class IndexService { readonly index: TaskIndex; build(): Promise<void>; refresh(path: string): Promise<void>; register(plugin: Plugin): void }`. `build` runs from `app.workspace.onLayoutReady` over all markdown files. `register` wires `vault.on('modify'|'create'|'delete'|'rename')` to `refresh`, `removeFile` and `renameFile` for `.md` files. `plugin.indexService` is public.

- [ ] **Step 1: Implement and wire into `onload`.** **Step 2: `npm run build`** green. **Step 3: Commit.** `feat(plugin): task index service`

(Verified in Task 7 through the migration counts.)

---

### Task 3: Candidate collection (core)

**Files:**
- Create: `src/core/collect.ts`, `src/core/migrate.ts` (the `Candidate`, `TaskCopy`, `Decision`, `CarriedBlock` and `MigrationPlan` types only, for now)
- Test: `tests/core/collect.test.ts`

**Interfaces:**
- Produces: `interface NoteInput { path: string; date: string; content: string }`; `tasksFromNote(note: NoteInput, inMonthlyLog: boolean): Candidate[]` (open top-level tasks; `sourceDate` = `note.date`, or the task's `revisit` for monthly-log tasks); `dedupeCandidates(cs: Candidate[]): Candidate[]` (master Decision 6; candidates without an ID are never merged); `collectDailyCandidates(input: { dailyNotes: NoteInput[]; monthly: NoteInput | null; today: string; startDate: string }): Candidate[]`.

- [ ] **Step 1: Write failing tests**

```ts
const n = (date: string, content: string): NoteInput => ({ path: `D/${date}.md`, date, content });
const base = { monthly: null, today: '2026-11-21', startDate: '2026-11-01' };
test('scans every note from start date to yesterday, including gaps', () => {
  const cs = collectDailyCandidates({ ...base, dailyNotes: [
    n('2026-10-31', '- [ ] before start'), n('2026-11-17', '- [ ] mon'), n('2026-11-20', '- [ ] thu'), n('2026-11-21', '- [ ] today') ] });
  expect(cs.map(c => c.text)).toEqual(['mon', 'thu']);
});
test('monthly tasks only when revisit is due', () => {
  const monthly = { path: 'M/2026-11.md', date: '2026-11-01', content:
    '## Tasks\n- [ ] due [revisit:: 2026-11-21] ^t1\n- [ ] later [revisit:: 2026-11-22] ^t2\n- [ ] undated ^t3\n' };
  const cs = collectDailyCandidates({ ...base, dailyNotes: [], monthly });
  expect(cs.map(c => [c.text, c.inMonthlyLog])).toEqual([['due', true]]);
});
test('dedupes by id keeping the earliest', () => {
  const cs = collectDailyCandidates({ ...base, dailyNotes: [n('2026-11-18', '- [ ] a ^t1'), n('2026-11-19', '- [ ] a ^t1')] });
  expect(cs).toHaveLength(1); expect(cs[0]!.sourceDate).toBe('2026-11-18');
});
test('ignores other markers, subtasks and closed tasks', () => {
  const cs = collectDailyCandidates({ ...base, dailyNotes: [n('2026-11-18', '- [/] doing\n- [!] alert\n- [x] done\n- [ ] p\n\t- [ ] sub\n')] });
  expect(cs.map(c => c.text)).toEqual(['p']);
});
test('records chain', () => {
  const cs = collectDailyCandidates({ ...base, dailyNotes: [n('2026-11-18', '- [[Project Abacus]]\n  - [ ] task 1\n')] });
  expect(cs[0]!.chain).toEqual(['[[Project Abacus]]']);
});
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS.** **Step 5: Commit.** `feat(core): collect unresolved tasks for daily review`

---

### Task 4: Migration planning (core)

**Files:**
- Modify: `src/core/migrate.ts`
- Create: `tests/support/ctx.ts`: `ctx(over?: { monthly?: string; future?: string; tasksHeadings?: string[]; index?: TaskIndex }): MigrationContext`, with defaults `M/2026-11.md`, `J/Future Log.md`, `['Tasks','Task','Todos','Todo']`, an empty `TaskIndex`, `newId = createIdSource(new Set(), () => 0)` and `createContent` set to the rendered default templates. Phases 4 and 5 reuse it.
- Test: `tests/core/migrate.test.ts`

**Interfaces:**
- Consumes: `parseNote`, `itemAt`, `setState`, `setRevisit`, `withId`, `formatTask`, `EditOp`, `FileEdit`.
- Produces:
```ts
export interface MigrationContext {
  paths: { monthly: string; future: string };
  createContent: { monthly: string; future: string };  // rendered templates, used as createIfMissing
  newId: () => string;
  copiesOf: (id: string) => TaskCopy[];
  tasksHeadings: string[];                              // used from Phase 4
}
export function planMigration(sourceContent: string, cand: Candidate, d: Decision, ctx: MigrationContext): MigrationPlan;
```

Rules:
- The source line must equal `cand.raw`, otherwise throw `EditConflictError`.
- The task's ID is `item.id ?? ctx.newId()`. Copied subtasks are open task descendants whose task ancestors below the reviewed task are all open. Each keeps its ID or gets `newId()`.
- Copy lines are `formatTask(text, { state: 'open', id, revisit })`, prefixed with one `\t` per depth below the reviewed task. The reviewed task's line is first.
- Source ops are `replaceLine` with `id` (except for an ID being added now, which is matched with `line`/`expect`) and the text `withId(setState(raw, marker), id)`. Copied subtasks get the parent's marker. Done and Drop change only the reviewed line. Skip returns `{ edits: [] }`.
- **today:** `carried = { chain: cand.chain, lines }`. Edits are the source edits.
- **month:** if `cand.inMonthlyLog`, or `copiesOf(id)` has an open copy in `paths.monthly`, the edit is a `replaceLine` on that copy setting `revisit` (`null` → unchanged), followed by the source `[>]` unless the reviewed copy *is* that monthly copy. Otherwise `{ path: monthly, createIfMissing, ops: [insertItems(['Tasks'], 'Tasks', chain, lines with revisit on line 0)] }`, then the source `[>]`.
- **future:** `{ path: future, createIfMissing, ops: [ensureMonthSection(m), insertItems([m], m, chain, lines)] }`, then the source `[<]`.
- **done/drop:** `replaceLine` by ID on every *other* copy in `copiesOf(id)` whose state is `open`, then the source line → `[x]` / `[-]`.
- **park:** `throw new Error('park requires Phase 4')`.

- [ ] **Step 1: Write failing tests** (`ctx()` from `tests/support/ctx.ts`; `newId` yields `t0000`, `t0001`, …)

```ts
const src = '- [[Project Abacus]]\n  - [ ] task 1\n    - [ ] sub open\n    - [x] sub done\n- [ ] bank ^t9999\n';
const cand = (line: number) => collectDailyCandidates({ dailyNotes: [{ path: 'D/2026-11-20.md', date: '2026-11-20', content: src }], monthly: null, today: '2026-11-21', startDate: '2026-11-01' }).find(c => c.line === line)!;
test('today: marks source migrated, assigns ids, copies open subtasks only', () => {
  const p = planMigration(src, cand(1), { kind: 'today' }, ctx());
  expect(p.carried).toEqual({ chain: ['[[Project Abacus]]'], lines: ['- [ ] task 1 ^t0000', '\t- [ ] sub open ^t0001'] });
  expect(applyOps(src, p.edits[0]!.ops)).toBe('- [[Project Abacus]]\n  - [>] task 1 ^t0000\n    - [>] sub open ^t0001\n    - [x] sub done\n- [ ] bank ^t9999\n');
});
test('month: inserts under Tasks with revisit, creating the log', () => {
  const p = planMigration(src, cand(4), { kind: 'month', revisit: '2026-11-28' }, ctx());
  expect(p.edits[0]).toMatchObject({ path: 'M/2026-11.md', createIfMissing: expect.any(String),
    ops: [{ kind: 'insertItems', headings: ['Tasks'], chain: [], lines: ['- [ ] bank [revisit:: 2026-11-28] ^t9999'] }] });
});
test('month: a task already in the monthly log only changes its revisit date', () => {
  const m = '## Tasks\n- [ ] bank [revisit:: 2026-11-20] ^t9999\n';
  const c = tasksFromNote({ path: 'M/2026-11.md', date: '2026-11-01', content: m }, true)[0]!;
  const p = planMigration(m, c, { kind: 'month', revisit: '2026-11-28' }, ctx());
  expect(p.edits).toHaveLength(1);
  expect(applyOps(m, p.edits[0]!.ops)).toBe('## Tasks\n- [ ] bank [revisit:: 2026-11-28] ^t9999\n');
});
test('month: an existing open monthly copy is updated, not duplicated', () => { /* index has M/2026-11.md with open ^t9999; expect no insertItems op, one replaceLine on M/2026-11.md, then source [>] */ });
test('month with null revisit writes no revisit field', () =>
  expect(planMigration(src, cand(4), { kind: 'month', revisit: null }, ctx()).edits[0]!.ops[0]).toMatchObject({ lines: ['- [ ] bank ^t9999'] }));
test('future: month section plus scheduled markers', () => {
  const p = planMigration(src, cand(1), { kind: 'future', month: '2027-01' }, ctx());
  expect(p.edits[0]!.ops.map(o => o.kind)).toEqual(['ensureMonthSection', 'insertItems']);
  expect(applyOps(src, p.edits[1]!.ops)).toContain('  - [<] task 1 ^t0000\n    - [<] sub open ^t0001');
});
test('done applies to every open copy and never touches history', () => {
  // index: D/2026-11-20.md (this source, open), P/Abacus.md '- [ ] bank ^t9999' (open), D/2026-11-10.md '- [>] bank ^t9999'
  const p = planMigration(src, cand(4), { kind: 'done' }, ctx());
  expect(p.edits.map(e => e.path)).toEqual(['P/Abacus.md', 'D/2026-11-20.md']);
  expect(p.edits[0]!.ops[0]).toMatchObject({ id: 't9999', text: '- [x] bank ^t9999' });
});
test('drop marks [-]', () => expect(planMigration(src, cand(4), { kind: 'drop' }, ctx()).edits.at(-1)!.ops[0]).toMatchObject({ text: '- [-] bank ^t9999' }));
test('skip returns no edits', () => expect(planMigration(src, cand(4), { kind: 'skip' }, ctx())).toEqual({ edits: [] }));
test('destination edits precede source edits', () => {
  for (const d of [{ kind: 'month', revisit: '2026-11-28' }, { kind: 'future', month: '2027-01' }] as const)
    expect(planMigration(src, cand(4), d, ctx()).edits.at(-1)!.path).toBe('D/2026-11-20.md');
});
test('throws when the source line changed', () =>
  expect(() => planMigration(src.replace('bank', 'bank!'), cand(4), { kind: 'today' }, ctx())).toThrow(EditConflictError));
```

Write the body of the "existing open monthly copy" test with the assertions given in its comment.

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS.** **Step 5: Commit.** `feat(core): plan migration edits for daily review decisions`

---

### Task 5: Review session and carried rendering (core)

**Files:**
- Create: `src/core/session.ts`, `src/core/carried.ts`
- Test: `tests/core/session.test.ts`

**Interfaces:**
- Consumes: `planMigration`, `CarriedBlock`.
- Produces:
  - `renderCarried(blocks: CarriedBlock[]): string[]`. Blocks are merged into one tree: identical chain prefixes share their parent lines (`- {chainText}`), and indentation is `\t`.
  - `carriedEdit(path: string, blocks: CarriedBlock[]): FileEdit`. This is one `insertItems(['Carried over'], 'Carried over', chain, lines)` op per block.
  - `class ReviewSession { constructor(candidates: Candidate[], contents: ReadonlyMap<string, string>, ctx: MigrationContext); readonly current: Candidate | undefined; readonly position: { index: number; total: number }; decide(d: Decision): void; commitPlan(): { carried: CarriedBlock[]; edits: FileEdit[] } }`. `decide` plans against the snapshot right away and moves to the next candidate. `commitPlan` returns only the decided tasks, in decision order.

- [ ] **Step 1: Write failing tests**

```ts
test('renderCarried merges shared chains', () =>
  expect(renderCarried([
    { chain: ['[[Project Abacus]]'], lines: ['- [ ] a ^t1'] },
    { chain: [], lines: ['- [ ] bank ^t2'] },
    { chain: ['[[Project Abacus]]'], lines: ['- [ ] b ^t3', '\t- [ ] s ^t4'] },
  ])).toEqual(['- [[Project Abacus]]', '\t- [ ] a ^t1', '\t- [ ] b ^t3', '\t\t- [ ] s ^t4', '- [ ] bank ^t2']));
test('session commits only decided tasks, in order', () => {
  const s = new ReviewSession(threeCandidates, contents, ctx());
  s.decide({ kind: 'today' }); s.decide({ kind: 'skip' });
  const plan = s.commitPlan();
  expect(plan.carried).toHaveLength(1);
  expect(plan.edits.every(e => e.path === threeCandidates[0]!.path)).toBe(true);
  expect(s.current).toBe(threeCandidates[2]);
});
test('ids assigned in one session are unique', () => { /* two id-less tasks → today, today; carried ids differ */ });
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS.** **Step 5: Commit.** `feat(core): review session and carried rendering`

---

### Task 6: One-task-per-screen review modal (plugin)

**Files:**
- Create: `src/plugin/modals/TaskReviewModal.ts`
- Modify: `styles.css`

**Interfaces:**
- Produces:
```ts
export interface ReviewChoice { id: string; key: string; label: string; picker?: { kind: 'date' | 'month'; initial: string; months?: string[] } }
export interface ReviewScreen { title: string; subtitle: string; progress: string; choices: ReviewChoice[] }
export class TaskReviewModal extends Modal {
  constructor(app: App, heading: string, next: () => ReviewScreen | null, choose: (choiceId: string, value?: string) => void, onDone: () => void);
}
```
One screen at a time. Pressing a choice's key, or clicking it, either chooses or, for a choice with a picker, opens the inline picker. The date picker is `<input type=date>`. The month picker is a `<select>` of `months` plus free `YYYY-MM` text, validated as later than the current month. `Enter` confirms a picker. When `next()` returns `null`, the modal closes. `onDone` runs exactly once, from `onClose`, so `Esc` commits. Keys are ignored while focus is in a text input, except `Enter`/`Esc`.

- [ ] **Step 1: Implement.** **Step 2: `npm run build`** green. **Step 3: Commit.** `feat(plugin): task review modal`

---

### Task 7: Daily review flow, "Open today" steps 3–6, "Review unresolved tasks"

**Files:**
- Create: `src/plugin/dailyReview.ts`, `test-vault/Journal/Daily/2026-11-17.md`, `test-vault/Journal/Daily/2026-11-19.md`
- Modify: `src/plugin/openToday.ts`, `src/plugin/main.ts`

**Interfaces:**
- Consumes: everything above; `loadTemplate`, `dailyNotePath`, `parseDailyPath`, `monthlyLogPath`, `addDays`, `addMonths`.
- Produces: `runDailyReview(plugin, opts: { candidates?: Candidate[]; ensureToday: boolean; openTodayAfter: boolean }): Promise<void>`. Without `candidates`, it collects them from the daily notes in `[startDate, today)` and the current monthly log. Phase 7 passes its own. `commitReview(plugin, plan: ReturnType<ReviewSession['commitPlan']>, ensureToday: boolean): Promise<void>`. Command `review-unresolved`, "Review unresolved tasks".

Screen: the title is `chain.join(' → ') + ' → ' + text`, or just `text` with no chain. The subtitle is `from {sourceDate}`, plus ` · migrated {n}×` when n > 0, using `migrationCount(index.copiesOf(id))`. Choices are master Decision 12 minus Park. "This month" uses a date picker with initial `addDays(today, revisitDelayDays)`. "Future" uses a month picker offering `addMonths(currentMonth, 1..12)`.

Commit, in this order:
1. If `ensureToday` and today's note is missing, create it from the daily template with `{ carried: renderCarried(plan.carried) }`. Otherwise, if there are carried blocks, `applyFileEdit(carriedEdit(todayPath, plan.carried))`.
2. Apply each edit. On `EditConflictError`, show `Notice("Couldn't update {path}: it changed during the review. That task stays open.")` and continue.
3. `indexService.refresh` every touched path.
4. If `openTodayAfter`, open today's note.

`openToday` becomes: open if it exists → otherwise collect → no candidates: create and open (as in Phase 2) → candidates: `runDailyReview({ ensureToday: true, openTodayAfter: true })`. `MigrationContext.createContent` holds the monthly and future templates, rendered for the current month with every section token empty. "Review unresolved tasks" uses `ensureToday` = today's note already exists, so it never creates the note silently.

- [ ] **Step 1: Implement.**
- [ ] **Step 2: Fixtures.** `2026-11-17.md` has a project group with an open task, an open subtask and a done subtask, an id-less task, a `[/]` task and a task ending `^abc-1`. `2026-11-19.md` has a copy of a `2026-11-17` task with the same ID, marked `[>]`, plus a new open task.
- [ ] **Step 3: Manual check** (set Start date to `2026-11-01` in settings, delete today's note, click the ribbon):
  - Tasks from both fixture days appear, one per screen. The `[/]` task doesn't. The shared-ID task says "migrated 1×".
  - `t` on the project task → today's note has it under `- [[…]]` in `## Carried over`, with its open subtask. The source line and the open subtask are `[>]` with the same IDs. The done subtask is unchanged.
  - `m` → accept the default date → `Journal/Monthly/<month>.md` is created with the task under `## Tasks` and `[revisit:: today+7]`.
  - `f` → pick a month → `Journal/Future Log.md` is created with `## YYYY-MM`, and the source is `[<]`.
  - `^abc-1` task → `d` → `[x] … ^abc-1` (the ID is unchanged).
  - Press `Esc` halfway → today's note exists with only the decided tasks. Run "Review unresolved tasks" → the remaining tasks appear. `t` now inserts under the existing `## Carried over`.
  - Edit a fixture line while the modal is open, then decide it → a Notice appears and the line is unchanged.
  - Change a monthly-log task's revisit to yesterday and run "Review unresolved tasks" → it appears. `m` with a new date only changes that line's date. No second copy appears.
- [ ] **Step 4: `npm test && npm run build`** green.
- [ ] **Step 5: Commit.** `feat(plugin): daily review flow and Review unresolved tasks command`
