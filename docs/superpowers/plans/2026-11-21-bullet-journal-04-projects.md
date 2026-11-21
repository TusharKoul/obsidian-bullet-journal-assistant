# Phase 4 — Projects: Detection, "New project", "Park in project"

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Read `2026-11-21-bullet-journal-00-master.md` first. Requires Phases 1–3.

**Goal:** Tasks under a project link are recognized as project tasks. The daily review shows "Park in project" for them and hides "This month". Parking appends the task under the project page's tasks heading. A "New project" command creates `Projects/<Name>/<Name>.md`.

**Architecture:** Wikilink parsing, project lookup along the chain, the choice list and park planning are in core. Resolving a link to a file and deciding whether that file is a project uses `metadataCache`, so it's in the plugin. Core receives it as a callback.

**Tech Stack:** as Phase 1.

**Spec:** §6 (grouping, project definition), §7 (project template, tasks heading), §8 step 4 (This month / Park), §8a (park when a copy already exists).

**Interpretation (flagged to the user):** "inside the projects folder" means `Projects/<X>.md`, or a folder note `Projects/<X>/<X>.md`, at any depth below `Projects/`. Other notes inside a project's folder, such as meeting notes, are not projects unless they have `type: project`. This keeps them out of monthly review group 2.

---

### Task 1: Wikilinks, project lookup, choice lists (core)

**Files:**
- Create: `src/core/projects.ts`
- Modify: `src/core/collect.ts` (`collectDailyCandidates` and `tasksFromNote` take an optional `resolveProject`)
- Test: `tests/core/projects.test.ts`

**Interfaces:**
- Produces: `parseWikilink(text: string): { target: string; alias?: string } | null` (only when the whole trimmed text is one wikilink; a `#subpath` is dropped from `target`); `type ResolveProject = (target: string, sourcePath: string) => string | null` (returns the project file path); `findProject(chain: string[], sourcePath: string, resolve: ResolveProject): { target: string; path: string; index: number } | null` (nearest ancestor wins); `availableChoices(c: Candidate, context: 'daily' | 'previousMonth'): Decision['kind'][]`. When `resolveProject` is passed, `collectDailyCandidates` sets `Candidate.project`.

- [ ] **Step 1: Write failing tests**

```ts
test('parseWikilink', () => {
  expect(parseWikilink('[[Project Abacus]]')).toEqual({ target: 'Project Abacus' });
  expect(parseWikilink(' [[Project Abacus|Abacus]] ')).toEqual({ target: 'Project Abacus', alias: 'Abacus' });
  expect(parseWikilink('[[Abacus#Plan]]')).toEqual({ target: 'Abacus' });
  expect(parseWikilink('[[A]] and more')).toBeNull();
  expect(parseWikilink('plain')).toBeNull();
});
const resolve: ResolveProject = t => (t === 'Project Abacus' ? 'Projects/Project Abacus/Project Abacus.md' : null);
test('findProject picks the nearest project ancestor', () => {
  expect(findProject(['[[Area]]', '[[Project Abacus]]', 'Q2'], 'D/x.md', resolve))
    .toEqual({ target: 'Project Abacus', path: 'Projects/Project Abacus/Project Abacus.md', index: 1 });
  expect(findProject(['[[Area]]'], 'D/x.md', resolve)).toBeNull();
});
test('collect fills project only for project links', () => {
  const cs = collectDailyCandidates({ dailyNotes: [{ path: 'D/2026-11-20.md', date: '2026-11-20',
    content: '- [[Project Abacus]]\n  - [ ] a\n- [[Area]]\n  - [ ] b\n' }], monthly: null, today: '2026-11-21', startDate: '2026-11-01', resolveProject: resolve });
  expect(cs.map(c => c.project?.target)).toEqual(['Project Abacus', undefined]);
});
test('daily choices: project tasks park instead of this month', () => {
  expect(availableChoices({ ...cand, project: { target: 'P', path: 'P.md' } }, 'daily')).toEqual(['today', 'future', 'park', 'done', 'drop', 'skip']);
  expect(availableChoices({ ...cand, project: undefined }, 'daily')).toEqual(['today', 'month', 'future', 'done', 'drop', 'skip']);
});
test('previous-month choices (spec §9 group 1)', () => {
  expect(availableChoices({ ...cand, project: { target: 'P', path: 'P.md' } }, 'previousMonth')).toEqual(['month', 'future', 'park', 'done', 'drop', 'skip']);
  expect(availableChoices({ ...cand, project: undefined }, 'previousMonth')).toEqual(['month', 'future', 'done', 'drop', 'skip']);
});
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS** (the Phase 3 collect tests still pass, since `resolveProject` is optional). **Step 5: Commit.** `feat(core): project detection and per-context choices`

---

### Task 2: Park planning (core)

**Files:**
- Modify: `src/core/migrate.ts` (replace the Phase 3 `park` throw)
- Test: `tests/core/park.test.ts`

**Interfaces:**
- Consumes: `Candidate.project`, `ctx.tasksHeadings`, `ctx.copiesOf`, `parseWikilink`.
- Produces: `planMigration(..., { kind: 'park' }, ctx)`. If `cand.project` is missing, it throws. If `copiesOf(id)` has an open copy at `project.path`, the edits are the source `[>]` only. Otherwise the edits are `{ path: project.path, ops: [insertItems(ctx.tasksHeadings, 'Tasks', chainBelowProject, lines)] }`, then the source `[>]` (subtasks follow the Phase 3 rules). `chainBelowProject` is the part of the chain after the nearest entry whose `parseWikilink(...).target === project.target`. There is no `createIfMissing`: a missing project page means `EditConflictError`, which shows a Notice.

- [ ] **Step 1: Write failing tests**

```ts
const page = '---\ntype: project\n---\n# Abacus\n\n## todos\n- [ ] old ^t1111\n\n## Notes\nx\n';
test('appends under the tasks heading, matched case-insensitively', () => {
  const p = planMigration(src, projCand, { kind: 'park' }, ctx({ tasksHeadings: ['Tasks', 'Task', 'Todos', 'Todo'] }));
  expect(p.edits[0]!.path).toBe('Projects/Project Abacus/Project Abacus.md');
  expect(applyOps(page, p.edits[0]!.ops)).toBe('---\ntype: project\n---\n# Abacus\n\n## todos\n- [ ] old ^t1111\n- [ ] task 1 ^t0000\n\t- [ ] sub open ^t0001\n\n## Notes\nx\n');
  expect(p.edits[1]!.path).toBe(projCand.path);
});
test('creates ## Tasks when the page has no tasks heading', () =>
  expect(applyOps('# Abacus\n', planMigration(src, projCand, { kind: 'park' }, ctx()).edits[0]!.ops)).toBe('# Abacus\n\n## Tasks\n- [ ] task 1 ^t0000\n\t- [ ] sub open ^t0001\n'));
test('keeps grouping below the project link', () => { /* chain ['[[Project Abacus]]','Q2'] → insertItems.chain === ['Q2'] */ });
test('an existing open copy on the page means no append', () => {
  // index has the project page with '- [ ] task 1 ^t5555' and the candidate carries id t5555
  const p = planMigration(srcWithId, projCandWithId, { kind: 'park' }, ctx());
  expect(p.edits).toHaveLength(1);
  expect(p.edits[0]!.path).toBe(projCandWithId.path);
});
test('park without a project throws', () => expect(() => planMigration(src, plainCand, { kind: 'park' }, ctx())).toThrow());
```

`src`/`projCand` reuse the Phase 3 fixture, with `resolveProject` pointing `Project Abacus` at `Projects/Project Abacus/Project Abacus.md`. Write the "keeps grouping" body from its comment.

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS.** **Step 5: Commit.** `feat(core): park in project`

---

### Task 3: Project resolver, "New project", park in the daily review (plugin)

**Files:**
- Create: `src/plugin/projects.ts`, `src/plugin/modals/NameModal.ts`, `test-vault/Projects/Project Abacus/Project Abacus.md`, `test-vault/Projects/Project Abacus/Meeting 2026-11-02.md`
- Modify: `src/plugin/dailyReview.ts`, `src/plugin/main.ts`, `test-vault/Journal/Daily/2026-11-17.md` (project group uses `[[Project Abacus]]`)

**Interfaces:**
- Consumes: `ResolveProject`, `availableChoices`, `loadTemplate('project')`, `renderTemplate`.
- Produces:
  - `class ProjectResolver { constructor(app: App, settings: () => BujoSettings); resolve: ResolveProject; isProjectFile(f: TFile): boolean; listActive(): { path: string; linktext: string }[] }`. `resolve` uses `metadataCache.getFirstLinkpathDest(target, sourcePath)`. `isProjectFile` follows the interpretation at the top of this file, or `frontmatter.type === 'project'`. `listActive` returns project files whose `status` is `active` or missing, sorted by name. `linktext` comes from `metadataCache.fileToLinktext(file, '')`. Phase 5 uses `listActive`.
  - `class NameModal extends Modal` (a single text input; `Enter` submits).
  - Command `new-project`, "New project". It rejects names containing any of `\ / : * ? " < > | # ^ [ ]` with a Notice. It creates `${projectsFolder}/${name}/${name}.md` from the project template with `title: name` and opens it. If the file already exists, it opens it and shows a Notice.
  - The daily review builds its choices from `availableChoices(c, 'daily')`. The Park label is `Park in {project.target}`, key `p`.

- [ ] **Step 1: Implement.** **Step 2: `npm run build`** green.
- [ ] **Step 3: Manual check** (start date `2026-11-01`, delete today's note):
  - The project task offers `p` "Park in Project Abacus" and no `m`. Non-project tasks offer `m` and no `p`.
  - `p` → the task, with its open subtask, is appended under `## Tasks` on `Project Abacus.md`, and the source is `[>]`.
  - Copy that parked line, with its ID, into a new daily note under `- [[Project Abacus]]`, then review it → `p` marks it `[>]` and appends nothing. `d` on another copy also ticks the project-page line.
  - A task under `- [[Meeting 2026-11-02]]` isn't treated as a project task.
  - "New project" "Garden" → `Projects/Garden/Garden.md` with `type: project`, `status: active`, `# Garden`, `## Tasks`. Running it again opens the existing file.
- [ ] **Step 4: `npm test && npm run build`** green.
- [ ] **Step 5: Commit.** `feat(plugin): project resolver, New project command, park in daily review`
