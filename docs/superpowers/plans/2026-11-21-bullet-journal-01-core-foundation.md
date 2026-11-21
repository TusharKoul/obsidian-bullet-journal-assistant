# Phase 1 — Scaffold + Core Foundation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Read `2026-11-21-bullet-journal-00-master.md` first (Global Constraints, Decisions, Core Contracts, Review Focus).

**Goal:** Set up a repo that builds a loadable (no-op) Obsidian plugin, with a unit-tested core for dates, IDs, list parsing, single-line task edits, template rendering, and the file-edit engine.

**Architecture:** Obsidian sample-plugin toolchain (esbuild → `main.js` at repo root). Everything in `src/core/` is pure and tested with vitest.

**Tech Stack:** TypeScript ^5.9.3, esbuild ^0.28.2, vitest ^5.1.1, @biomejs/biome 2.6.8 (exact pin, lint only), obsidian ^1.14.4 (types), moment ^2.31.0 (dev), builtin-modules ^5.5.0, @types/node ^22.

**Spec:** `docs/superpowers/specs/2026-11-21-bullet-journal-design.md` §3, §6, §7, §12.

**Review Focus owned here:** master items 1, 2, 3 (parser and edits), and part of 4 (`EditConflictError`).

---

### Task 1: Repo scaffold and the core boundary lint rule

**Files:**
- Create: `package.json`, `tsconfig.json`, `biome.json`, `esbuild.config.mjs`, `vitest.config.ts`, `manifest.json`, `versions.json`, `styles.css` (empty), `src/plugin/main.ts`, `src/core/index.ts`, `scripts/install.mjs`, `test-vault/.obsidian/.gitkeep`, `test-vault/README.md`
- Modify: `.gitignore` (add `test-vault/.obsidian/plugins/`, `test-vault/.obsidian/workspace*.json`)
- Test: none (the boundary is a lint rule, not a test)

**Interfaces:**
- Produces: npm scripts `dev` (esbuild watch), `lint` (`biome lint --error-on-warnings`), `build` (`npm run lint && tsc -noEmit -skipLibCheck && node esbuild.config.mjs production`), `test` (`vitest run`), `install-vault` (`node scripts/install.mjs [vaultPath]`, default `test-vault`). `src/plugin/main.ts` default-exports `class BulletJournalPlugin extends Plugin` with an empty `onload()`.

- [ ] **Step 1: Create package.json, tsconfig, esbuild config, manifest, versions.json**

Follow the obsidian-sample-plugin layout: entry `src/plugin/main.ts`, output `main.js`, format `cjs`, target `es2018`, with `obsidian`, `electron`, `@codemirror/*`, `@lezer/*` and builtin modules external. `tsconfig`: `strict: true`, `noUncheckedIndexedAccess: true`, `moduleResolution: "bundler"`, `lib: ["DOM","ES2020"]`, `include: ["src","tests"]`. Manifest values come from the master's Global Constraints, with `version: "0.1.0"`. `versions.json`: `{"0.1.0": "1.4.0"}`.

- [ ] **Step 2: Add `biome.json` with the core boundary rule**

`biome.json`: linter only (formatter and assist off), `preset: "recommended"`, `style.noNonNullAssertion` off (it conflicts with `noUncheckedIndexedAccess`, where `!` is the explicit assertion). An override for `src/core/**` makes `style/noRestrictedImports` an error on `obsidian`, `obsidian/*`, `moment` (core takes an injected `DateFormatter`, spec §12) and any `**/plugin` path (core importing the plugin would pull `obsidian` in indirectly). It catches static, `import type`, bare and dynamic imports, `export … from`, and `require()`; `src/plugin/` is unaffected. Not caught: type-position `import('obsidian').X` (type-only, erased at build). `--error-on-warnings` makes warn-level recommended rules (unused imports/variables, `any`) fail lint too.

```json
{
  "$schema": "./node_modules/@biomejs/biome/configuration_schema.json",
  "vcs": { "enabled": true, "clientKind": "git", "useIgnoreFile": true },
  "files": { "includes": ["**", "!main.js", "!test-vault"] },
  "formatter": { "enabled": false },
  "assist": { "enabled": false },
  "linter": { "enabled": true, "rules": { "preset": "recommended", "style": { "noNonNullAssertion": "off" } } },
  "overrides": [{
    "includes": ["src/core/**"],
    "linter": { "rules": { "style": { "noRestrictedImports": {
      "level": "error",
      "options": {
        "paths": { "obsidian": "…spec §3…", "moment": "…spec §12: use the injected DateFormatter…" },
        "patterns": [
          { "group": ["obsidian/*"], "message": "…spec §3…" },
          { "group": ["**/plugin", "**/plugin/**"], "message": "…core must not import src/plugin…" }
        ]
      }
    } } } }
  }]
}
```

- [ ] **Step 3: Install and lint.** `npm install && npm run lint`. Expected: exit 0 (`src/core/index.ts` exists as an empty barrel). There are no tests yet; `npm test` is first run in Task 2.

- [ ] **Step 4: `scripts/install.mjs`.** It copies `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/bullet-journal-assistant/`, creating the folder if needed. `test-vault/README.md` explains: open `test-vault` as a vault in Obsidian, run `npm run build && npm run install-vault`, then enable the plugin under Community plugins.

- [ ] **Step 5: Verify the build and that the plugin loads.** `npm run build` exits 0 and writes `main.js`. After `npm run install-vault`, enabling the plugin in Obsidian shows no console errors.

- [ ] **Step 6: Commit.** `git add -A && git commit -m "chore: scaffold plugin toolchain and core boundary lint rule"`

---

### Task 2: Date helpers and the formatter seam

**Files:**
- Create: `src/core/dates.ts`, `tests/support/momentFormatter.ts`
- Test: `tests/core/dates.test.ts`

**Interfaces:**
- Produces: `DateFormatter` (master contract); `addDays(iso: string, n: number): string`; `monthOf(iso: string): string`; `addMonths(month: string, n: number): string`; `isIsoDate(s: string): boolean`; `testFormatter: DateFormatter` (tests only; strict `moment(text, fmt, true)`, returns `null` if invalid).

- [ ] **Step 1: Write failing tests**

```ts
test('addDays crosses month, year and leap day', () => {
  expect(addDays('2026-11-28', 7)).toBe('2026-12-05');
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
});
test('month helpers', () => {
  expect(monthOf('2026-11-21')).toBe('2026-11');
  expect(addMonths('2026-12', 1)).toBe('2027-01');
  expect(addMonths('2026-01', -1)).toBe('2025-12');
});
test('isIsoDate rejects impossible dates', () => {
  expect(isIsoDate('2026-11-21')).toBe(true);
  expect(isIsoDate('2026-02-30')).toBe(false);
  expect(isIsoDate('21-11-2026')).toBe(false);
});
test('testFormatter formats and strictly parses', () => {
  expect(testFormatter.format('2026-11-21', 'dddd, D MMMM YYYY')).toBe('Saturday, 21 November 2026');
  expect(testFormatter.parse('21.11.2026', 'DD.MM.YYYY')).toBe('2026-11-21');
  expect(testFormatter.parse('notes', 'YYYY-MM-DD')).toBeNull();
});
```

- [ ] **Step 2: Run → FAIL** (`npx vitest run tests/core/dates.test.ts`, module not found).
- [ ] **Step 3: Implement.** Do the arithmetic with `Date.UTC` and `toISOString().slice(0,10)`, never local time.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit.** `feat(core): ISO date helpers and DateFormatter seam`

---

### Task 3: Task ID generation

**Files:**
- Create: `src/core/ids.ts`
- Test: `tests/core/ids.test.ts`

**Interfaces:**
- Produces: `generateId(existing: ReadonlySet<string>, rng?: () => number): string`; `createIdSource(existing: Set<string>, rng?: () => number): () => string` (each generated ID is added to `existing`); `isGeneratedId(s: string): boolean` (`/^t[0-9a-z]{4,6}$/`).

- [ ] **Step 1: Write failing tests**

```ts
test('fresh id is t + 4 base36', () => expect(generateId(new Set())).toMatch(/^t[0-9a-z]{4}$/));
test('constant rng gives t0000', () => expect(generateId(new Set(), () => 0)).toBe('t0000'));
test('grows to 5 chars after 20 colliding attempts', () =>
  expect(generateId(new Set(['t0000']), () => 0)).toBe('t00000'));
test('id source never repeats within a batch', () => {
  const next = createIdSource(new Set());
  expect(next()).not.toBe(next());
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement.** Make 20 attempts at length 4, then 20 at length 5, then retry at length 6 until unique. Each char is `'0123456789abcdefghijklmnopqrstuvwxyz'[Math.floor(rng()*36)]`.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit.** `feat(core): task id generation`

---

### Task 4: Markdown list parser

**Files:**
- Create: `src/core/types.ts`, `src/core/parser.ts`
- Test: `tests/core/parser.test.ts`

**Interfaces:**
- Produces: the types in the master's Core Contracts; `parseNote(content: string): ParsedNote`; `allItems(note: ParsedNote): ListItem[]` (document order); `isTopLevelTask(item: ListItem): boolean` (a task with no task ancestor); `chainOf(item: ListItem): string[]` (non-task ancestor texts, root first); `itemAt(note: ParsedNote, line: number): ListItem | undefined`.

Parsing rules:
- EOL is `\r\n` if the content contains it, otherwise `\n`. `lines` contains no `\r`.
- A frontmatter block (line 0 `---` through the next `---`) and fenced code (``` or ~~~ toggles) are skipped.
- List line: `^([ \t]*)([-*+]|\d+[.)])\s+(.*)$`. It's a task if the rest matches `^\[(.)\](?:\s+(.*))?$`.
- Indent: tab = 4 columns, space = 1. The parent is the nearest earlier item with a smaller indent. A heading line, or a non-blank non-list line at indent 0, ends the current list. Blank lines don't.
- Block ID: trailing `\s\^([A-Za-z0-9-]+)\s*$`. Revisit: `\[revisit::\s*(\d{4}-\d{2}-\d{2})\s*\]`. Both are removed from `text`.
- Headings: `^(#{1,6})\s+(.*?)\s*$`.

- [ ] **Step 1: Write failing tests**

```ts
const spec = '- [[Project Abacus]]\n  - [ ] task 1\n  - [x] task 3\n- [ ] go to the bank\n';
test('nests under project link', () => {
  const n = parseNote(spec); const [proj, bank] = n.items;
  expect(proj!.isTask).toBe(false);
  expect(proj!.children.map(c => c.text)).toEqual(['task 1', 'task 3']);
  expect(chainOf(proj!.children[0]!)).toEqual(['[[Project Abacus]]']);
  expect(chainOf(bank!)).toEqual([]);
});
test('parses states', () => {
  const n = parseNote('- [ ] a\n- [x] b\n- [>] c\n- [<] d\n- [-] e\n- [/] f\n- [!] g\n');
  expect(allItems(n).map(i => i.state)).toEqual(['open','done','migrated','scheduled','dropped','other','other']);
});
test('subtasks are not top-level', () => {
  const [p] = parseNote('- [ ] parent\n\t- [ ] child\n').items;
  expect(isTopLevelTask(p!)).toBe(true);
  expect(isTopLevelTask(p!.children[0]!)).toBe(false);
});
test('extracts id and revisit', () => {
  const [t] = parseNote('- [ ] renew passport [revisit:: 2026-11-28] ^t9k2d').items;
  expect(t).toMatchObject({ text: 'renew passport', revisit: '2026-11-28', id: 't9k2d', state: 'open' });
});
test('reuses foreign block id', () => expect(parseNote('- [ ] call bob ^abc-1').items[0]!.id).toBe('abc-1'));
test('ignores code blocks and frontmatter', () => {
  const n = parseNote('---\ntags:\n- [ ] no\n---\n```\n- [ ] no\n```\n- [ ] yes\n');
  expect(allItems(n).map(i => i.text)).toEqual(['yes']);
});
test('accepts * + numbered bullets, tabs and CRLF', () => {
  const n = parseNote('* [ ] a\r\n\t+ [ ] b\r\n1. [ ] c\r\n');
  expect(n.eol).toBe('\r\n');
  expect(n.lines[0]).toBe('* [ ] a');
  expect(allItems(n).map(i => i.text)).toEqual(['a', 'b', 'c']);
  expect(n.items[0]!.children[0]!.text).toBe('b');
});
test('heading ends a list', () => {
  const n = parseNote('- parent\n## H\n  - [ ] orphan\n');
  expect(n.items.map(i => i.text)).toEqual(['parent', 'orphan']);
  expect(n.headings).toEqual([{ line: 1, level: 2, text: 'H' }]);
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** `parseNote` and the helpers in `src/core/parser.ts`. Use a stack of open items keyed by indent.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit.** `feat(core): markdown list/task parser`

---

### Task 5: Single-line task edits

**Files:**
- Create: `src/core/taskLine.ts`
- Test: `tests/core/taskLine.test.ts`

**Interfaces:**
- Consumes: `TaskState`, `MARKER`.
- Produces: `setState(raw: string, state: Exclude<TaskState,'other'>): string` (changes only the marker char); `setRevisit(raw: string, iso: string | null): string`; `withId(raw: string, id: string): string` (no-op if a block ID exists); `formatTask(text: string, o: { state: Exclude<TaskState,'other'>; id: string; revisit?: string | null }): string` (unindented, `- ` bullet).

- [ ] **Step 1: Write failing tests**

```ts
test('setState changes only the marker', () => expect(setState('  * [ ] a ^t1234', 'migrated')).toBe('  * [>] a ^t1234'));
test('setRevisit inserts before the block id, replaces, removes', () => {
  expect(setRevisit('- [ ] p ^t9k2d', '2026-11-28')).toBe('- [ ] p [revisit:: 2026-11-28] ^t9k2d');
  expect(setRevisit('- [ ] p [revisit:: 2026-11-28] ^t9k2d', '2026-12-01')).toBe('- [ ] p [revisit:: 2026-12-01] ^t9k2d');
  expect(setRevisit('- [ ] p [revisit:: 2026-11-28] ^t9k2d', null)).toBe('- [ ] p ^t9k2d');
  expect(setRevisit('- [ ] p', '2026-11-28')).toBe('- [ ] p [revisit:: 2026-11-28]');
});
test('withId appends an id', () => expect(withId('- [ ] a', 't0abc')).toBe('- [ ] a ^t0abc'));
test('withId keeps an existing block id', () => expect(withId('- [ ] a ^abc-1', 't0abc')).toBe('- [ ] a ^abc-1'));
test('formatTask', () =>
  expect(formatTask('renew passport', { state: 'open', id: 't9k2d', revisit: '2026-11-28' }))
    .toBe('- [ ] renew passport [revisit:: 2026-11-28] ^t9k2d'));
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS.**
- [ ] **Step 5: Commit.** `feat(core): single-line task edits`

---

### Task 6: Template rendering and default templates

**Files:**
- Create: `src/core/template.ts`, `src/core/defaults.ts`
- Test: `tests/core/template.test.ts`

**Interfaces:**
- Consumes: `DateFormatter`, `monthOf`.
- Produces: `renderTemplate(tpl: string, vars: { date: string; title?: string }, sections: Record<string, string[]>, fmt: DateFormatter): string`; `DEFAULT_TEMPLATES: { daily(titleFormat: string): string; monthly: string; future: string; project: string }`. The text is copied exactly from spec §7, including the `## Projects` / `{{projects}}` section in the monthly template.

Tokens: `{{date}}` → ISO; `{{date:F}}` → `fmt.format(date, F)`; `{{weekday}}` → `dddd`; `{{month}}` → `YYYY-MM`; `{{monthName}}` → `MMMM`; `{{year}}` → `YYYY`; `{{title}}`. Each key in `sections` (e.g. `carried`, `tasks`, `projects`, `future`) replaces `{{key}}` with its lines joined by `\n`. If a section has lines but the template has no token, the lines are appended at the end of the note after one newline. Unknown tokens are left as they are.

- [ ] **Step 1: Write failing tests**

```ts
const d = DEFAULT_TEMPLATES.daily('dddd, D MMMM YYYY');
test('renders default daily exactly', () =>
  expect(renderTemplate(d, { date: '2026-11-21' }, { carried: [] }, testFormatter)).toBe(
    '---\ntype: daily\ndate: 2026-11-21\n---\n# Saturday, 21 November 2026\n\n\n\n## Carried over\n\n'));
test('carried lines at token', () =>
  expect(renderTemplate(d, { date: '2026-11-21' }, { carried: ['- [ ] a ^t1111'] }, testFormatter))
    .toContain('## Carried over\n- [ ] a ^t1111'));
test('carried appended when token absent', () =>
  expect(renderTemplate('# {{date}}\n', { date: '2026-11-21' }, { carried: ['- [ ] a'] }, testFormatter))
    .toBe('# 2026-11-21\n- [ ] a\n'));
test('monthly default', () => {
  const out = renderTemplate(DEFAULT_TEMPLATES.monthly, { date: '2026-11-01' }, { tasks: [], projects: [], future: [] }, testFormatter);
  expect(out).toContain('month: 2026-11');
  expect(out).toContain('# November 2026');
  expect(out).toMatch(/## Tasks\n\n\n## Projects\n\n\n## From future log\n/);
});
test('project title and unknown tokens', () =>
  expect(renderTemplate('# {{title}} {{foo}}', { date: '2026-11-21', title: 'Abacus' }, {}, testFormatter)).toBe('# Abacus {{foo}}'));
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS.**
- [ ] **Step 5: Commit.** `feat(core): template rendering and default templates`

---

### Task 7: File-edit engine

**Files:**
- Create: `src/core/edits.ts`; export everything from `src/core/index.ts`
- Test: `tests/core/edits.test.ts`

**Interfaces:**
- Consumes: `parseNote`, `allItems`.
- Produces: `EditOp`, `FileEdit`, `EditConflictError` (master contract); `applyOps(content: string, ops: EditOp[]): string`.

Semantics:
- **replaceLine:** if `id` is set, the target is the single line whose parsed `id === id`. If there is none, or more than one, it throws. If that line `!== expect`, it throws. If `id` isn't set: use `lines[line]` when it equals `expect`. Otherwise use the single line equal to `expect`. Otherwise throw.
- **insertItems:** the section is the first heading whose text matches any of `headings` (case-insensitive), running up to the next heading of the same or higher level. If there is no such heading, append `## {createHeading}` at the end (with a blank line before it if the file doesn't end blank). Walk `chain` through the section's root items, then their children, matching trimmed `text` exactly. Any missing chain item is created as `- {text}` at the end of the deepest matched group. `lines` use a leading `\t` per relative depth. They are re-indented with the file's indent unit (master Decision 9) under the chain depth, and inserted after the last line of the chain group's subtree. With an empty chain, they go after the section's last non-blank line.
- **ensureMonthSection:** make sure `## YYYY-MM` exists. If it's missing, insert it before the first `## YYYY-MM` heading that sorts after it, or else at the end.
- Re-join with the original EOL and keep the presence or absence of the final newline. Every line not targeted stays identical.

- [ ] **Step 1: Write failing tests**

```ts
test('replaceLine by id finds a moved line', () =>
  expect(applyOps('x\n- [ ] a ^t1111\n', [{ kind: 'replaceLine', id: 't1111', line: 0, expect: '- [ ] a ^t1111', text: '- [>] a ^t1111' }]))
    .toBe('x\n- [>] a ^t1111\n'));
test('throws on id match with changed text', () =>
  expect(() => applyOps('- [ ] a edited ^t1111\n', [{ kind: 'replaceLine', id: 't1111', line: 0, expect: '- [ ] a ^t1111', text: '- [>] a ^t1111' }]))
    .toThrow(EditConflictError));
test('replaceLine without id falls back to a unique expect match, else throws', () => {
  expect(applyOps('new\n- [ ] a\n', [{ kind: 'replaceLine', line: 0, expect: '- [ ] a', text: '- [ ] a ^t2222' }])).toBe('new\n- [ ] a ^t2222\n');
  expect(() => applyOps('- [ ] a\n- [ ] a\n', [{ kind: 'replaceLine', line: 5, expect: '- [ ] a', text: 'z' }])).toThrow(EditConflictError);
});
const monthly = '## Tasks\n- [[Project Abacus]]\n  - [ ] a ^t1111\n\n## Projects\n';
test('insertItems appends into an existing chain group with detected indent', () =>
  expect(applyOps(monthly, [{ kind: 'insertItems', headings: ['Tasks'], createHeading: 'Tasks', chain: ['[[Project Abacus]]'], lines: ['- [ ] b ^t2222', '\t- [ ] sub ^t3333'] }]))
    .toBe('## Tasks\n- [[Project Abacus]]\n  - [ ] a ^t1111\n  - [ ] b ^t2222\n    - [ ] sub ^t3333\n\n## Projects\n'));
test('insertItems creates a missing chain item', () =>
  expect(applyOps('## Tasks\n- [ ] x ^t1\n', [{ kind: 'insertItems', headings: ['tasks'], createHeading: 'Tasks', chain: ['Errands'], lines: ['- [ ] bank ^t2'] }]))
    .toBe('## Tasks\n- [ ] x ^t1\n- Errands\n\t- [ ] bank ^t2\n'));
test('insertItems creates the heading when missing', () =>
  expect(applyOps('# Day\ntext\n', [{ kind: 'insertItems', headings: ['Carried over'], createHeading: 'Carried over', chain: [], lines: ['- [ ] a ^t1'] }]))
    .toBe('# Day\ntext\n\n## Carried over\n- [ ] a ^t1\n'));
test('ensureMonthSection keeps date order and is idempotent', () => {
  const f = '# Future Log\n\n## 2027-01\n- [ ] a\n\n## 2027-03\n';
  const out = applyOps(f, [{ kind: 'ensureMonthSection', month: '2027-02' }]);
  expect(out.indexOf('## 2027-01')).toBeLessThan(out.indexOf('## 2027-02'));
  expect(out.indexOf('## 2027-02')).toBeLessThan(out.indexOf('## 2027-03'));
  expect(applyOps(out, [{ kind: 'ensureMonthSection', month: '2027-02' }])).toBe(out);
});
test('preserves CRLF and missing final newline', () =>
  expect(applyOps('a\r\n- [ ] t ^t1', [{ kind: 'replaceLine', id: 't1', line: 1, expect: '- [ ] t ^t1', text: '- [x] t ^t1' }]))
    .toBe('a\r\n- [x] t ^t1'));
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS.**
- [ ] **Step 5: Run the whole suite and the build.** `npm test && npm run build`. Expected: all green.
- [ ] **Step 6: Commit.** `feat(core): file-edit engine`
