# Phase 8 — Make Production Ready

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Read `2026-11-21-bullet-journal-00-master.md` first. Requires Phases 1–4. Tasks 1–3 don't depend on Phases 5–7. Task 6 runs last, after every phase you plan to ship.

**Goal:** When something goes wrong, the user sees what failed and can report it in one click with everything needed to fix it. The plugin starts fast in a large vault, works on Windows and alongside common plugins, and ships through tagged releases that BRAT and the community directory can install.

**Architecture:** A pure core module holds the in-memory log, the error formatting, the debug report and the GitHub issue link. The plugin keeps one logger on the plugin instance and routes every failure through one `reportFailure` helper. That helper logs the error and shows a Notice with a "Report" button. The button opens a prefilled GitHub issue in the user's browser. The plugin itself still makes no network calls.

**Tech Stack:** as Phase 1, plus GitHub Actions, `eslint` 9 with `eslint-plugin-obsidianmd`, and `typescript-eslint` 8.

**Why no crash analytics:** Obsidian's [developer policies](https://docs.obsidian.md/Developer+policies) forbid client-side telemetry for directory plugins, and the master plan forbids network calls. Users report problems by choice. This phase makes reporting take one click and makes each report complete.

**Privacy rule (new global constraint):** logs and reports never contain task text, note content or block contents. They may contain file paths, task IDs, counts, settings and error messages. Every `log` call follows this rule. Paths can still be personal, so the user always sees the full report in the GitHub issue form before submitting it.

---

### Task 1: Log buffer, error formatting and the report (core)

**Files:**
- Create: `src/core/diagnostics.ts`
- Modify: `src/core/index.ts` (export it)
- Test: `tests/core/diagnostics.test.ts`

**Interfaces:**
- Produces:
  - `type LogLevel = 'debug' | 'info' | 'warn' | 'error'`; `interface LogEntry { time: string /* ISO timestamp */; level: LogLevel; message: string }`.
  - `class LogBuffer { constructor(capacity = 200); add(level: LogLevel, message: string, time: string): void; entries(): LogEntry[] /* oldest first */ }`. When full, the oldest entry is dropped.
  - `formatError(err: unknown): string`. For an `Error`, returns its `name: message` plus the first 5 stack lines. For anything else, `String(err)`.
  - `interface ReportInfo { pluginVersion: string; obsidianVersion: string; os: string; settings: Record<string, unknown>; logs: LogEntry[]; context?: string /* what failed, e.g. "Saving the daily review" */; error?: string /* formatError output */ }`.
  - `buildReport(info: ReportInfo): string`. Markdown with sections in this order: `### What happened` (an empty prompt for the user, as an HTML comment), `### Error` (only with `context`/`error`, in a code block), `### Environment` (a list of the plugin version, Obsidian version and OS), `### Settings` (JSON in a code block), `### Recent log` (one `time level message` line per entry, in a code block).
  - `issueUrl(repo: string, title: string, info: ReportInfo, maxLength = 7500): string`. Returns `https://github.com/${repo}/issues/new?title=…&body=…`, both URL-encoded. If the URL is longer than `maxLength`, the function drops the oldest log entries one at a time until it fits, then adds the line `(N older log lines left out)` above the log. Long URLs fail in some browsers and on GitHub.

- [ ] **Step 1: Write failing tests**

```ts
test('LogBuffer drops the oldest entry when full', () => {
  const b = new LogBuffer(2);
  b.add('info', 'a', 't1'); b.add('warn', 'b', 't2'); b.add('error', 'c', 't3');
  expect(b.entries().map(e => e.message)).toEqual(['b', 'c']);
});
test('formatError keeps name, message and at most 5 stack lines', () => {
  const e = new TypeError('boom');
  e.stack = ['TypeError: boom', ...Array.from({ length: 9 }, (_, i) => `    at f${i}`)].join('\n');
  expect(formatError(e)).toBe(['TypeError: boom', '    at f0', '    at f1', '    at f2', '    at f3', '    at f4'].join('\n'));
  expect(formatError('plain')).toBe('plain');
});
const info: ReportInfo = {
  pluginVersion: '0.2.0', obsidianVersion: '1.10.3', os: 'macOS',
  settings: { dailyFolder: 'Journal/Daily' },
  logs: [{ time: '2026-12-28T09:00:00Z', level: 'error', message: 'edit failed: Journal/Daily/2026-12-27.md' }],
  context: 'Saving the daily review', error: 'Error: disk full',
};
test('buildReport has every section in order', () => {
  const r = buildReport(info);
  const at = (s: string) => r.indexOf(s);
  expect(at('### What happened')).toBeLessThan(at('### Error'));
  expect(at('### Error')).toBeLessThan(at('### Environment'));
  expect(at('### Environment')).toBeLessThan(at('### Settings'));
  expect(at('### Settings')).toBeLessThan(at('### Recent log'));
  expect(r).toContain('Saving the daily review');
  expect(r).toContain('0.2.0');
  expect(r).toContain('"dailyFolder": "Journal/Daily"');
  expect(r).toContain('2026-12-28T09:00:00Z error edit failed: Journal/Daily/2026-12-27.md');
});
test('buildReport leaves out the Error section without an error', () =>
  expect(buildReport({ ...info, context: undefined, error: undefined })).not.toContain('### Error'));
test('issueUrl encodes title and body', () => {
  const u = new URL(issueUrl('me/repo', 'Review failed & more', info));
  expect(u.origin + u.pathname).toBe('https://github.com/me/repo/issues/new');
  expect(u.searchParams.get('title')).toBe('Review failed & more');
  expect(u.searchParams.get('body')).toBe(buildReport(info));
});
test('issueUrl drops the oldest log lines to fit and says how many', () => {
  const logs = Array.from({ length: 300 }, (_, i) => ({ time: 't', level: 'info' as const, message: `line ${i} ${'x'.repeat(40)}` }));
  const u = issueUrl('me/repo', 'T', { ...info, logs });
  expect(u.length).toBeLessThanOrEqual(7500);
  const body = new URL(u).searchParams.get('body')!;
  expect(body).toContain('line 299');
  expect(body).not.toContain('line 0 ');
  expect(body).toMatch(/\(\d+ older log lines left out\)/);
});
```

- [ ] **Step 2: Run → FAIL.** **Step 3: Implement.** **Step 4: Run → PASS.** **Step 5: Commit.** `feat(core): log buffer, debug report and issue link`

---

### Task 2: Logger, failure Notices and the report commands (plugin)

**Files:**
- Create: `src/plugin/log.ts`
- Modify: `src/plugin/main.ts`, `src/plugin/settingsModel.ts`, `src/plugin/settings.ts`, `src/plugin/openToday.ts`, `src/plugin/dailyReview.ts`, `src/plugin/indexService.ts`, `src/plugin/projects.ts`, `src/plugin/renameDailyNotes.ts`, `README.md`, `.github/ISSUE_TEMPLATE/bug_report.md` (create)
- Test: `tests/plugin/settingsModel.test.ts` (the new setting merges and defaults to `false`)

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - Setting `debugLogging: boolean`, default `false`. Settings tab: a "Debug logging" toggle with the description "Keep detailed logs for bug reports. Turn on, reproduce the problem, then run Report a problem."
  - `class Logger { constructor(isDebug: () => boolean); debug/info/warn/error(message: string, err?: unknown): void; entries(): LogEntry[] }`. Every call goes into a `LogBuffer` and to `console` with the `Bullet Journal:` prefix. `debug` does nothing while the setting is off. With `err`, the message gets `: ${formatError(err)}` appended.
  - `plugin.log: Logger`, created first in `onload`.
  - `reportFailure(plugin, what: string, err: unknown, consequence?: string): void`. It replaces every `console.error` + `new Notice` pair in `src/plugin/`. It logs at `error`, then shows a Notice for 15 s built from a `DocumentFragment`: `Bullet Journal: ${what} failed: ${message}. ${consequence ?? ''}` and a "Report" button. The button calls `openIssue(plugin, what, err)`. `EditConflictError` is an expected outcome, not a bug, so it keeps its current Notice without a button and is logged at `warn`.
  - `debugReport(plugin, context?, err?): ReportInfo`. It gathers `plugin.manifest.version`, `apiVersion` from `obsidian`, the OS from `Platform` (`macOS`, `Windows` or `Linux`), `plugin.settings` and `plugin.log.entries()`.
  - `openIssue(plugin, context?, err?)`: `window.open(issueUrl(REPO, title, debugReport(...)))`. The title is `${context} failed` or `Problem report`. `REPO = 'TusharKoul/obsidian-bullet-journal-assistant'`.
  - Command `report-problem`, "Report a problem": `openIssue(plugin)`.
  - Command `copy-debug-info`, "Copy debug info": `navigator.clipboard.writeText(buildReport(debugReport(plugin)))`, then `Notice('Debug info copied.')`.
  - `debug` calls at the main steps: index build (file count and duration), review start (candidate count), commit (edit count per file), rename plan (count). They log paths and counts only, never task text.
  - The issue template asks "What did you do?", "What did you expect?", "What happened instead?" and has a field for the pasted debug info.

- [ ] **Step 1: Implement.** **Step 2: `npm test && npm run build`** green.
- [ ] **Step 3: Manual check in `test-vault/`:**
  - Make a review commit fail, for example by making today's note read-only (`chmod a-w`) and choosing Today → the Notice shows what failed and a Report button. Clicking it opens a GitHub issue form with the error, versions, settings and recent log filled in. No task text appears anywhere in the body.
  - Edit a note during a review so a conflict happens → the conflict Notice has no Report button.
  - "Copy debug info" → the clipboard holds the same report without an Error section.
  - Debug logging off → the report has no `debug` lines. On, then run a review → it does.
  - `grep -rn "console\." src/plugin` finds only `log.ts`.
- [ ] **Step 4: Commit.** `feat(plugin): report-a-problem flow, logger and debug logging`

---

### Task 3: Startup and large vaults (plugin)

Moved from the backlog: "Index only files that contain task IDs".

**Files:**
- Modify: `src/plugin/indexService.ts`, `src/plugin/main.ts`
- Test: `tests/plugin/indexService.test.ts`

**Behavior:**
- Build the index inside `app.workspace.onLayoutReady`, not during `onload`, so the plugin doesn't slow Obsidian's startup.
- Today `IndexService.build()` reads every markdown file in the vault at once (`cachedRead` through `Promise.all`). Only tasks with an ID go into the index, and Obsidian's metadata cache already records each file's `^id` blocks (`getFileCache(f)?.blocks`). Skip a file whose cache entry exists and has no blocks. Read files whose cache entry is missing, because the metadata cache can be incomplete right after startup. We can't limit indexing to the journal and projects folders, because notes with `type: project` can live anywhere.
- Read in batches of 50 instead of starting every read at once.
- Log the file count, the number of files read and the duration at `info`.

- [ ] **Step 1: Write a failing test** in `indexService.test.ts`: with one file whose cache has blocks, one whose cache has no blocks and one with no cache entry, the build reads the first and third files only.
- [ ] **Step 2: Implement.** **Step 3: `npm test && npm run build`** green.
- [ ] **Step 4: Manual check:** copy `test-vault` into a scratch vault with about 5,000 generated notes (a script under `scripts/`, not committed output). The index builds in under 2 s on a laptop. Open today and the daily review still find every task.
- [ ] **Step 5: Commit.** `perf(plugin): index only files with block IDs, after layout is ready`

---

### Task 4: Compatibility

Moved from the backlog: "Show a one-time Notice when Obsidian's core Daily notes plugin is on and its folder differs from ours."

**Files:**
- Modify: `src/plugin/main.ts`, `src/plugin/settingsModel.ts` (`coreDailyNotesWarningShown: boolean`, default `false`), `manifest.json`, `versions.json`, `README.md`

**Steps:**
- [ ] **Core Daily notes Notice.** On layout ready, if the core Daily notes plugin is enabled and its folder isn't our daily folder, show this once: "Obsidian's Daily notes plugin saves to <folder>, but Bullet Journal uses <dailyFolder>. Use the Bullet Journal ribbon button or the Open today command, or turn off Daily notes in Settings → Core plugins." Then set `coreDailyNotesWarningShown`.
- [ ] **Check `minAppVersion`.** `eslint-plugin-obsidianmd`'s `no-unsupported-api` rule (added in Task 5) reports APIs newer than `minAppVersion`. Raise `minAppVersion` to the oldest version that has every API we call, and update `versions.json`. Don't add fallbacks for older versions.
- [ ] **Windows.** Run the manual checks from Phases 2–4 in a Windows VM or on a Windows machine: CRLF notes, a daily folder path with spaces, and renaming daily notes where only the case changes (`Dec` → `dec`).
- [ ] **Sync and outside edits.** With the test vault in iCloud or Obsidian Sync, change a note from another device while a review is open → the conflict Notice appears and no line is lost. Run `git checkout` of an older note version while Obsidian is open → the index refreshes.
- [ ] **Other plugins.** Install Periodic Notes, Templater, Tasks and one theme that styles custom checkboxes (such as Minimal or ITS). Open today, run a review and tick tasks. Record anything that conflicts in the README's "Works with" section.
- [ ] **Commit.** `fix(plugin): warn once about the core Daily notes folder; raise minAppVersion`

---

### Task 5: Lint, CI and releases

Moved from the backlog: "Pin the Node version and move to Node 26."

**Files:**
- Create: `.nvmrc`, `eslint.config.mjs`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `scripts/version-bump.mjs`, `LICENSE`, `CHANGELOG.md`
- Modify: `package.json`, `package-lock.json`, `README.md`

**Steps:**
- [ ] **Pin Node 26.** Add `.nvmrc` with `26` and `"engines": { "node": ">=26.15.1" }`. Every 26.x before 26.15.1 has a critical `JSON.parse` vulnerability (CVE-2026-143945, [advisory](https://nodejs.org/en/blog/vulnerability/december-2026-json-parse-vulnerability)). Bump `@types/node` from `^22.0.0` to `^26`. `nvm use` picks the newest 26.x already installed, so check `node --version`. This only affects tooling; the plugin runs in Obsidian's runtime.
- [ ] **Lint.** Add `eslint`, `eslint-plugin-obsidianmd` and `typescript-eslint` with the plugin's `recommended` config, ignoring `main.js`, `esbuild.config.mjs` and `scripts/`. Add `npm run lint`. Fix what it reports. The directory's automated review runs the same checks on every release, so a clean lint means releases won't be pulled from search.
- [ ] **CI** (`ci.yml`): on pull requests and pushes to `main`, `actions/setup-node` with `node-version-file: .nvmrc`, then `npm ci`, `npm run lint`, `npm test`, `npm run build`.
- [ ] **Version bump** (`scripts/version-bump.mjs`, run by `npm version`'s `version` hook): copies `package.json`'s version into `manifest.json`, adds `"<version>": "<minAppVersion>"` to `versions.json` and stages both. Versions are `x.y.z` with no `v` prefix, because Obsidian matches the tag to `manifest.json`. Set `tag-version-prefix=""` in `.npmrc`.
- [ ] **Release** (`release.yml`): on a pushed tag `*.*.*`, build and create a GitHub release with `main.js`, `manifest.json` and `styles.css` attached. The release notes are the tag's `CHANGELOG.md` section.
- [ ] **LICENSE.** `package.json` says MIT, but the repo has no LICENSE file. Add the MIT text with the copyright holder's name.
- [ ] **README: installing.** Add an "Install with BRAT" section (BRAT plugin → Add beta plugin → this repo's URL) and a "Reporting problems" section that points to the Report a problem command.
- [ ] **Dry run:** `npm version prerelease --preid beta` on a branch, push the tag, and check that the release has all three files and that BRAT installs it into a fresh vault. Delete the test release and tag afterwards.
- [ ] **Commit.** `chore: lint, CI, release workflow, LICENSE and Node 26`

---

### Task 6: Community directory submission (only if publishing)

Run this after the last phase you want in the first public version. Skip it if the plugin stays a BRAT install for personal and work use.

**Steps:**
- [ ] `npm run lint` is clean, and a preview scan of `main` in the [developer dashboard](https://community.obsidian.md/) passes.
- [ ] `manifest.json`: the description starts with a verb, is at most 250 characters and ends with a period. No `fundingUrl` unless you take donations. The `id` doesn't contain `obsidian`.
- [ ] README: what the plugin does, screenshots of today's note, the review modal and the settings, a getting-started section (start date, folders, templates), the privacy rule from this plan, and a note that every file stays plain Markdown if the plugin is removed.
- [ ] Release `1.0.0` with Task 5's workflow, then submit the repo from the developer dashboard and fix anything the automated review reports.
- [ ] Announce it in the forum's Share & showcase category, and watch GitHub Issues, the forum thread and r/ObsidianMD for reports.

---

## Not in this phase

- **Undo last review.** It needs a design decision first. Reverting an "insert" means deleting lines the plugin wrote, which `EditOp` can't express today, and the master plan never deletes lines. Write a short spec before planning it.
- **Settings schema versions.** No setting has changed shape yet. When one does, treat a missing version as version 0 and migrate from there.
- **End-to-end tests** stay in `docs/backlog.md`. They're useful before Phase 5 and don't need to wait for this phase.
