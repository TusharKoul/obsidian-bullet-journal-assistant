# Phase 6 — Completion Sync

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Read `2026-11-21-bullet-journal-00-master.md` first. Requires Phases 1–3 (independent of 4–5).

**Goal:** When the user ticks or unticks a task with an ID by hand (`[ ]`↔`[x]`), every other copy with that ID that is currently `[ ]` or `[x]` follows. `[>]`, `[<]` and `[-]` copies are never touched. The plugin never reacts to its own writes.

**Architecture:** Core works out the sync edits by comparing the index's last-known states for the file with the new content. It also provides a `WriteLedger` that records the plugin's own writes. The plugin watcher debounces `modify` events per file, skips writes recorded in the ledger, applies the sync edits through `VaultAdapter`, then refreshes the index.

**Tech Stack:** as Phase 1.

**Spec:** §10, §11 ("Turn completion sync on or off").

---

### Task 1: Sync planning and the write ledger (core)

**Files:**
- Create: `src/core/sync.ts`, `src/core/writeLedger.ts`
- Test: `tests/core/sync.test.ts`

**Interfaces:**
- Consumes: `TaskIndex` (`statesIn`, `copiesOf`), `setState`.
- Produces:
  - `planCompletionSync(path: string, after: string, index: TaskIndex): FileEdit[]`. "Before" is `index.statesIn(path)`. A toggle is an ID whose state was `open` and is now `done`, or the other way round. For each toggle, the function returns `replaceLine` ops (by ID) on copies in *other* files whose state is `open` or `done` and differs from the new state. There is one `FileEdit` per target file. It must be called **before** `index.updateFile(path, after)`.
  - `class WriteLedger { expect(path: string, content: string): void; consume(path: string, content: string): boolean /* true and forget if it matches a recorded write */ }`.

- [ ] **Step 1: Write failing tests**

```ts
let idx: TaskIndex;
beforeEach(() => {
  idx = new TaskIndex();
  idx.updateFile('D/20.md', '- [>] a ^t1\n');
  idx.updateFile('D/21.md', '- [ ] a ^t1\n- [ ] b ^t2\n');
  idx.updateFile('P/Abacus.md', '- [ ] a ^t1\n- [x] b ^t2\n');
  idx.updateFile('F/Future.md', '- [-] a ^t1\n');
});
test('tick propagates to open copies only', () => {
  const edits = planCompletionSync('D/21.md', '- [x] a ^t1\n- [ ] b ^t2\n', idx);
  expect(edits).toEqual([{ path: 'P/Abacus.md', ops: [{ kind: 'replaceLine', id: 't1', line: 0, expect: '- [ ] a ^t1', text: '- [x] a ^t1' }] }]);
});
test('unchanged states produce no edits', () =>
  expect(planCompletionSync('D/21.md', '- [ ] a ^t1\n- [ ] b ^t2\n', idx)).toEqual([]));
test('untick on the project page reopens other done copies', () => {
  idx.updateFile('D/21.md', '- [ ] a ^t1\n- [x] b ^t2\n');
  expect(planCompletionSync('P/Abacus.md', '- [ ] a ^t1\n- [ ] b ^t2\n', idx).map(e => [e.path, (e.ops[0] as any).text]))
    .toEqual([['D/21.md', '- [ ] b ^t2']]);
});
test('changes to or from history markers never sync', () => {
  expect(planCompletionSync('D/21.md', '- [-] a ^t1\n- [ ] b ^t2\n', idx)).toEqual([]);
  expect(planCompletionSync('D/20.md', '- [x] a ^t1\n', idx)).toEqual([]);
});
test('a newly added line is not a toggle', () =>
  expect(planCompletionSync('D/22.md', '- [x] a ^t1\n', idx)).toEqual([]));
test('ledger consumes exactly one matching write', () => {
  const l = new WriteLedger(); l.expect('a.md', 'X');
  expect(l.consume('a.md', 'Y')).toBe(false);
  expect(l.consume('a.md', 'X')).toBe(true);
  expect(l.consume('a.md', 'X')).toBe(false);
});
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS.** **Step 5: Commit.** `feat(core): completion sync planning and write ledger`

---

### Task 2: Sync watcher (plugin)

**Files:**
- Create: `src/plugin/syncWatcher.ts`
- Modify: `src/plugin/vault.ts` (records every content it writes in a shared `WriteLedger`, inside the `vault.process` callback), `src/plugin/indexService.ts` (the `modify` handler hands off to the watcher), `src/plugin/main.ts`

**Interfaces:**
- Consumes: `planCompletionSync`, `WriteLedger`, `VaultAdapter.applyFileEdit`, `IndexService`.
- Produces: `class SyncWatcher { constructor(plugin); onModify(file: TFile): void }`. It debounces 300 ms per path. On fire, it reads the content. If `ledger.consume(path, content)`, it only refreshes the index. Otherwise, if `settings.completionSync` is on, it plans the sync, applies each edit (on `EditConflictError`, a Notice, then continue), and then refreshes the index for the path and every target. With sync off, it only refreshes the index.

- [ ] **Step 1: Implement.** **Step 2: `npm run build`** green.
- [ ] **Step 3: Manual check:**
  - Tick a carried task in today's note → within about 1 s, its project-page copy (if open) becomes `[x]`. The `[>]` copy in the earlier daily note is unchanged.
  - Untick it → the project-page copy goes back to `[ ]`.
  - Tick quickly several times → the final states agree. The console shows no repeated writes (no loop).
  - Mark a task Done in the daily review → the other copies change through the review, and the watcher doesn't write again (the ledger consumes the write).
  - With sync turned off in settings, ticking changes only that line.
- [ ] **Step 4: `npm test && npm run build`** green.
- [ ] **Step 5: Commit.** `feat(plugin): completion sync watcher`
