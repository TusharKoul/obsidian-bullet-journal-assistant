# Bullet Journal Assistant — Master Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Read this file in full before starting any phase.** Every phase file assumes the Global Constraints, Decisions and Core Contracts below.

**Goal:** Build the desktop Obsidian plugin in the spec: one-click daily notes, guided daily and monthly migration, a future log that resurfaces, project awareness, and two-way completion sync by task ID.

**Architecture:** A single npm package. `src/core/` is pure TypeScript with no `obsidian` imports: parsing, IDs, dates, templates, edit planning, review sessions. Its functions take markdown strings and return `FileEdit[]`. `src/plugin/` is a thin Obsidian shell: settings, commands, modals, vault I/O, event watchers. Edits are applied with `vault.process` through the core `applyOps`.

**Tech Stack:** TypeScript 5.9, esbuild 0.28 (Obsidian sample-plugin layout), vitest 5, `obsidian` 1.14 typings, `moment` 2.31 (dev-only, for tests; the plugin uses Obsidian's bundled `moment`). Node ≥ 20 (dev machine: 24).

**Spec:** `docs/superpowers/specs/2026-11-21-bullet-journal-design.md` (includes the §14 revisions of 2026-11-21). The spec is the source of truth. Don't reopen decisions it records.

## Phases

| # | File | Leaves the plugin able to… |
|---|---|---|
| 1 | `…-01-core-foundation.md` | build and load (no-op); core parser, IDs, dates, templates and edit engine unit-tested |
| 2 | `…-02-plugin-shell.md` | open/create today's note from templates; settings; marker CSS |
| 3 | `…-03-daily-review.md` | run the daily review (today / month / future / done / drop / skip) with ID index, dedupe, migration counts, multi-copy done/drop |
| 4 | `…-04-projects.md` | detect projects, "New project", "Park in project", hide "This month" for project tasks |
| 5 | `…-05-monthly-review.md` | run the four-group monthly review, future-log resurfacing, resume, auto-trigger |
| 6 | `…-06-completion-sync.md` | sync hand-ticked `[ ]`↔`[x]` across copies |
| 7 | `…-07-import.md` | import old notes into the daily review |
| 8 | `2026-12-29-…-08-dogfood-release.md` | reach chosen testers through tagged GitHub releases and BRAT, with a tester guide and settings for unbuilt features disabled and marked [WIP] |
| 9 | `2026-12-28-…-09-public-release.md` | report problems as prefilled GitHub issues; start fast in large vaults; pass lint and CI; get listed in the community directory |

Run phases in order, except that Phase 8 needs only Phases 1–4 and comes next. Phases 5–7 reach testers in later dogfood releases, starting with Phase 5. Each phase ends with `npm test` and `npm run build` green, plus a manual check in `test-vault/`.

**How this differs from the suggested phasing, and why:**
- **The ID index moved from phase 6 to phase 3.** The daily review already needs it to remove duplicates, to show "migrated N times", and to apply Done/Drop to every copy (§8, §8a). Phase 6 keeps only the watcher.
- **Projects (4) now come before the monthly review (5).** After the §14 revision, monthly review group 2 is per project and needs project detection and `status`. "Park in project" is a daily-review choice, so it fits next to the daily review.
- **§8a is no longer a project feature.** After the revision, its remaining rules are generic: Done/Drop on all copies (phase 3), and park with an existing copy (phase 4).
- **The edit engine (`applyOps`) is in phase 1.** Every later phase writes through it, so it's tested first, together with the parser it relies on.

## Global Constraints

- Desktop only: `manifest.json` `"isDesktopOnly": true`, `"minAppVersion": "1.4.0"`, `"id": "bullet-journal-assistant"`, `"name": "Bullet Journal Assistant"`.
- `src/core/**` must never import `obsidian` (enforced by `tests/core/boundary.test.ts`).
- No network calls anywhere.
- Plain markdown only. Never write anything that needs the plugin to read.
- Edits are targeted and atomic. Every write goes through `vault.process(file, c => applyOps(c, ops))` (or `vault.create` for new files). Never rewrite a whole file from a stale snapshot. Lines are matched by ID, or by line plus expected text. Never by line number alone.
- Task markers: `[ ]` open, `[x]` done, `[>]` migrated, `[<]` scheduled, `[-]` dropped. Any other marker is state `other`: never reviewed, never modified.
- Plugin-generated task IDs: `^t` + 4–6 lowercase base36 chars. Every copy of a task carries the same ID.
- Revisit field: `[revisit:: YYYY-MM-DD]`, placed before the block ID.
- No "carry everything" bulk action. Every unresolved task gets an individual decision.
- The plugin never writes above `## Carried over` in a daily note, apart from the template render at creation.
- Nothing is ever deleted from a source note. Source lines only change marker, revisit or ID.
- Default paths: `Journal/Daily`, `Journal/Monthly` (files `YYYY-MM.md`), `Journal/Future Log.md`, `Projects`, `Journal/Templates`. Daily filename format `YYYY-MM-DD`. Title format `dddd, D MMMM YYYY`. Revisit delay 7 days. Project tasks headings `Tasks`, `Todos`, matched loosely by `headingKey` (case, punctuation, spacing and a trailing "s" are ignored, so `TODO`, `To-Dos` and `TASK` match).

## Decisions made in this plan (builder's latitude, §12)

1. **Dates in core** are ISO strings (`YYYY-MM-DD`, months `YYYY-MM`). Formatting and parsing go through an injected `DateFormatter`. The plugin implements it with Obsidian's `moment`, tests with the `moment` package.
2. **Commit order:** each decision's `FileEdit[]` lists destination writes before source marker changes. If a write fails midway, the task ends up duplicated rather than lost.
3. **Daily review commits once, on finish or close.** Step 1 creates today's note, rendering the carried blocks at `{{carried}}`, or inserts them under `## Carried over` if the note exists. Step 2 applies each decision's edits in order. If a file fails with `EditConflictError`, the plugin shows a Notice, skips that edit and goes on. Monthly review commits at the end of each group, then records that group in `reviewed`.
4. **"First run":** the monthly review is never auto-triggered for the month that contains `startDate`. A monthly log created lazily, for example by "This month" in a daily review, gets `reviewed: [previous, projects, future, schedule]` in the start month and `reviewed: []` in any other month. That way a lazily created log can't suppress the review (phase 5).
5. **Monthly review pending** = auto setting on, current month ≠ start month, and (no log, or `reviewed` lacks a group). It's checked by both "Open today" and "Review unresolved tasks".
6. **Duplicate removal** keeps the earliest-dated copy. Candidates are ordered by source date, then line.
7. **Migration count** = the number of indexed copies of the ID whose state is `migrated` or `scheduled`.
8. **Grouping chain** = the texts of all non-task ancestors, root first. The project is the nearest ancestor whose whole text is one wikilink that resolves to a project.
9. **Indentation of inserted lines** follows the destination file's indent unit (the first indented list line's leading whitespace). If the file has none, it uses `\t`. Inserted copies always use the `- ` bullet.
10. **Existing block IDs:** if a task line already ends in a block ID that isn't plugin-generated (e.g. `^abc-1`), that ID becomes the task ID. It's never replaced, because that would break the user's links.
11. **Future month picker** offers the next 12 months after the current one and also accepts typed `YYYY-MM` values later than the current month.
12. **Review keys:** Today `t`, This month `m`, Future `f`, Park `p`, Done `d`, Drop `x`, Skip `s`; monthly group 2: This month `y`, Not this month `n`, Mark complete `c`. `Enter` confirms a picker. `Esc` closes the modal, which commits.
13. **We keep using `moment`, not `date-fns` (2026-12-31).** The plugin uses the copy inside Obsidian, and only the tests load the `moment` package. Reasons:
    - Users type moment formats in the filename settings and in `{{date:…}}` tokens, and `date-fns` reads them differently: `YYYY-MM-DD` is `yyyy-MM-dd` there. We would have to write and maintain a translator, and a mistake in it could produce wrong filenames or daily notes the plugin can't find.
    - Obsidian's moment adds nothing to `main.js`; `date-fns` would be bundled. We would also have to handle month and weekday names in other languages ourselves, and recheck the strict parsing that recognises daily notes.
    - Using `date-fns` only in the tests would check a different library from the one the plugin runs.
    - Moment's usual drawbacks matter little here: its size costs us nothing, and Obsidian maintains the copy we use. Reconsider if Obsidian drops it.

## Core Contracts (shared across phases)

These names are fixed. Phases add fields only where their file says so.

```ts
// src/core/types.ts
export type TaskState = 'open' | 'done' | 'migrated' | 'scheduled' | 'dropped' | 'other';
export const MARKER: Record<Exclude<TaskState, 'other'>, string>; // open ' ', done 'x', migrated '>', scheduled '<', dropped '-'

export interface ListItem {
  line: number;            // 0-based
  indent: number;          // columns, tab = 4
  raw: string;             // line text without EOL
  isTask: boolean;
  marker?: string;         // char inside [ ]
  state?: TaskState;
  text: string;            // content minus bullet/checkbox, revisit field and block id; trimmed
  id?: string;             // trailing block id without '^'
  revisit?: string;        // ISO date
  children: ListItem[];
  parent: ListItem | null;
}
export interface Heading { line: number; level: number; text: string }
export interface ParsedNote { lines: string[]; eol: '\n' | '\r\n'; items: ListItem[]; headings: Heading[] }

// src/core/dates.ts
export interface DateFormatter { format(iso: string, fmt: string): string; parse(text: string, fmt: string): string | null }

// src/core/edits.ts
export type EditOp =
  | { kind: 'replaceLine'; id?: string; line: number; expect: string; text: string }
  | { kind: 'insertItems'; headings: string[]; createHeading: string; chain: string[]; lines: string[] }
  | { kind: 'ensureMonthSection'; month: string };
export interface FileEdit { path: string; createIfMissing?: string; ops: EditOp[] }
export class EditConflictError extends Error { constructor(public path: string | undefined, public op: EditOp, message: string) }

// src/core/migrate.ts (phase 3)
export interface Candidate {
  path: string; line: number; raw: string; id?: string; text: string;
  chain: string[]; sourceDate: string; inMonthlyLog: boolean; revisit?: string;
  project?: { target: string; path: string };     // filled from phase 4
}
export interface TaskCopy { path: string; line: number; state: TaskState; raw: string }
export type Decision =
  | { kind: 'today' } | { kind: 'month'; revisit: string | null } | { kind: 'future'; month: string }
  | { kind: 'park' } | { kind: 'done' } | { kind: 'drop' } | { kind: 'skip' };
export interface CarriedBlock { chain: string[]; lines: string[] }
export interface MigrationPlan { edits: FileEdit[]; carried?: CarriedBlock }
```

## Review Focus

These are the inputs the spec implies but doesn't spell out, ranked by how likely each is to bite a real user. Each one has a pinned test in the task named.

1. **Hand-written list syntax:** `*`, `+` and `1.` bullets, tab and mixed indentation, CRLF files, and a missing final newline. These must parse, and every line the plugin doesn't target must stay byte-identical. Tests: Phase 1 Task 4 (`accepts * + numbered bullets, tabs and CRLF`) and Task 7 (`preserves CRLF and missing final newline`).
2. **Lines that already have a non-plugin block ID (`^abc-1`), and checkboxes inside fenced code or frontmatter.** The existing ID is reused, never replaced. Code and frontmatter are ignored. Tests: Phase 1 Task 4 (`reuses foreign block id`, `ignores code blocks and frontmatter`) and Task 5 (`withId keeps an existing block id`).
3. **Theme markers like `[/]`, `[!]`, `[?]`.** These are state `other` and never collected or edited. Tests: Phase 1 Task 4 (`parses states`) and Phase 3 Task 3 (`ignores other markers`).
4. **The note was edited while the review modal was open.** The edit is matched by ID or expected text. On a mismatch, `EditConflictError` is raised and the plugin shows a Notice. The task stays `[ ]`, and no other line is changed. Destination edits are written before source edits. Tests: Phase 1 Task 7 (`throws on id match with changed text`) and Phase 3 Task 4 (`destination edits precede source edits`).
5. **The monthly log was created outside the monthly review,** for example by "This month" on the 1st before "Open today". The review must still trigger. Test: Phase 5 Task 1 (`pending when log exists but reviewed is incomplete`).

## File Map (end state)

```
package.json  tsconfig.json  esbuild.config.mjs  vitest.config.ts  manifest.json  versions.json  styles.css
scripts/install.mjs                 # copies build into a vault's .obsidian/plugins/bullet-journal-assistant
src/core/   types.ts dates.ts ids.ts parser.ts taskLine.ts template.ts defaults.ts edits.ts paths.ts
            taskIndex.ts collect.ts migrate.ts carried.ts session.ts projects.ts monthly.ts frontmatter.ts
            sync.ts writeLedger.ts importer.ts index.ts
src/plugin/ main.ts settings.ts settingsModel.ts dates.ts vault.ts templates.ts openToday.ts
            indexService.ts dailyReview.ts projects.ts monthlyReview.ts syncWatcher.ts importOld.ts
            modals/TaskReviewModal.ts modals/NameModal.ts modals/ImportModal.ts
tests/core/*.test.ts  tests/plugin/settingsModel.test.ts  tests/support/momentFormatter.ts  tests/support/ctx.ts
test-vault/                         # manual-test vault; fixtures committed, plugin build ignored
```
