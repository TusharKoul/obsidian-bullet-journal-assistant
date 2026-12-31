# Phase 9 — Public Release

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Read `2026-11-21-bullet-journal-00-master.md` first. Requires Phase 8 (the dogfood release). Tasks 1–3 don't depend on Phases 5–7. Task 6 runs last, after every phase you plan to ship.

**Goal:** When something goes wrong, the user sees what failed and can report it as a GitHub issue. The plugin starts fast in a large vault, works on Windows and alongside common plugins, passes the community directory's lint, and is listed in the directory.

**Architecture:** A pure core function builds a link to GitHub's new-issue page with the details filled in. A "Report a problem" command and a "Report" button on failure Notices open that link in the user's browser. The user finishes the issue there and submits it from their own GitHub account. The plugin makes no network calls and keeps no logs.

**Tech Stack:** as Phase 1, plus GitHub Actions, `eslint` 9 with `eslint-plugin-obsidianmd`, and `typescript-eslint` 8.

**Privacy rule (new global constraint):** reports never contain task text or note content. They hold the error, the plugin and Obsidian versions and the OS. An error can include a file path. GitHub receives the prefilled text when the page opens, and the issue is public once submitted if the repository is public.

---

### Task 1: Issue link (core)

**Files:**
- Create: `src/core/report.ts`
- Modify: `src/core/index.ts` (export it), `src/core/taskLine.ts`
- Test: `tests/core/report.test.ts`

**Interfaces:**
- `interface ReportInfo { pluginVersion: string; obsidianVersion: string; os: string; error?: string }`.
- `issueUrl(info: ReportInfo): string`. Returns `https://github.com/TusharKoul/obsidian-bullet-journal-assistant/issues/new?title=…&body=…`, both URL-encoded. The title is `Problem report`. The body starts with an HTML comment, which users see while editing but not in the submitted issue: "This issue will be public. Remove anything private, such as file paths, and check that screenshots don't show private notes. To add a screenshot, paste it or drag it in here." It then asks "What did you do?", "What did you expect?" and "What happened instead?", then lists the versions and OS, then shows the error in a code block if there is one.
- `taskLine.ts` throws `Not a task line: ${raw}`, which would put task text in a report. Change the message to `Not a task line`.

- [ ] **Step 1: Write a failing test:** the decoded body holds the public-issue warning, the versions, the OS and an error containing `&`, `#` and a newline, and has no error block when `error` is missing.
- [ ] **Step 2: Implement.** **Step 3: `npm test`** green.
- [ ] **Step 4: Commit.** `feat(core): prefilled GitHub issue link`

---

### Task 2: Report button and command (plugin)

**Files:**
- Create: `src/plugin/report.ts`
- Modify: `src/plugin/main.ts`, `src/plugin/openToday.ts`, `src/plugin/dailyReview.ts`, `src/plugin/indexService.ts`, `src/plugin/projects.ts`

**Interfaces:**
- `openIssue(plugin, error?: string): void`. Opens `issueUrl(...)` with `window.open`, using `plugin.manifest.version`, `apiVersion` from `obsidian` and the OS from `Platform`.
- `reportFailure(plugin, message: string, err: unknown): void`. Calls `console.error` as today, then shows `message` in a 15-second Notice with a "Report" button. The button calls `openIssue` with the error's name, message and first 5 stack lines.
- Use `reportFailure` wherever a caught error has both a `console.error` and a Notice today, keeping the Notice text. Use it for a failed index build too, which shows no Notice today.
- `EditConflictError` is expected when a note changes during a review, and its message can contain task text. It keeps its plain Notice with no Report button.
- `renameDailyNotes.ts` stays as it is: one summary Notice for all files.
- Command `report-problem`, "Report a problem": `openIssue(plugin)`.

- [ ] **Step 1: Implement.** **Step 2: `npm test && npm run build`** green.
- [ ] **Step 3: Manual check in `test-vault/`:**
  - Make today's note read-only (`chmod a-w`) and choose Today in a review → the Notice has a Report button, which opens a GitHub issue with the error, versions and OS filled in and no task text.
  - Edit a note during a review so a conflict happens → the Notice has no Report button.
  - Run "Report a problem" → the same issue form opens without an error.
- [ ] **Step 4: Commit.** `feat(plugin): report a problem as a GitHub issue`

---

### Task 3: Startup and large vaults (plugin)

Moved from the backlog: "Index only files that contain task IDs".

**Files:**
- Modify: `src/plugin/indexService.ts`, `src/plugin/main.ts`
- Test: `tests/plugin/indexService.test.ts`

**Behavior:**
- The index already builds inside `app.workspace.onLayoutReady`, so it doesn't slow Obsidian's startup. Keep it there.
- Today `IndexService.build()` reads every markdown file in the vault at once (`cachedRead` through `Promise.all`). Only tasks with an ID go into the index, and Obsidian's metadata cache already records each file's `^id` blocks (`getFileCache(f)?.blocks`). Skip a file whose cache entry exists and has no blocks. Read files whose cache entry is missing, because the metadata cache can be incomplete right after startup. We can't limit indexing to the journal and projects folders, because notes with `type: project` can live anywhere.
- Read in batches of 50 instead of starting every read at once.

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

### Task 5: Lint and CI

Moved from the backlog: "Pin the Node version and move to Node 26."

**Files:**
- Create: `.nvmrc`, `eslint.config.mjs`, `.github/workflows/ci.yml`, `LICENSE` (unless Phase 8 added it)
- Modify: `package.json`, `package-lock.json`, `.github/workflows/release.yml`, `README.md`

**Steps:**
- [ ] **Pin Node 26.** Add `.nvmrc` with `26` and `"engines": { "node": ">=26.15.1" }`. Every 26.x before 26.15.1 has a critical `JSON.parse` vulnerability (CVE-2026-143945, [advisory](https://nodejs.org/en/blog/vulnerability/december-2026-json-parse-vulnerability)). Bump `@types/node` from `^22.0.0` to `^26`. `nvm use` picks the newest 26.x already installed, so check `node --version`. This only affects tooling; the plugin runs in Obsidian's runtime.
- [ ] **Lint.** Add `eslint`, `eslint-plugin-obsidianmd` and `typescript-eslint` with the plugin's `recommended` config, ignoring `main.js`, `esbuild.config.mjs` and `scripts/`. Add `npm run lint`. Fix what it reports. The directory's automated review runs the same checks on every release, so a clean lint means releases won't be pulled from search.
- [ ] **CI** (`ci.yml`): on pull requests and pushes to `main`, `actions/setup-node` with `node-version-file: .nvmrc`, then `npm ci`, `npm run lint`, `npm test`, `npm run build`. Switch Phase 8's `release.yml` to `node-version-file: .nvmrc` and add `npm run lint` to it.
- [ ] **LICENSE.** Skip if Phase 8 made the repository public and added it. Otherwise add the MIT text with the copyright holder's name; `package.json` already says MIT.
- [ ] **README: reporting problems.** Point the tester guide's "Reporting a problem" section at the Report a problem command, and keep the console steps as a fallback.
- [ ] **Commit.** `chore: lint, CI and Node 26`

---

### Task 6: Community directory submission (only if publishing)

Run this after the last phase you want in the first public version. Skip it if the plugin stays a BRAT install for personal and work use.

**Steps:**
- [ ] `npm run lint` is clean, and a preview scan of `main` in the [developer dashboard](https://community.obsidian.md/) passes.
- [ ] `manifest.json`: the description starts with a verb, is at most 250 characters and ends with a period. No `fundingUrl` unless you take donations. The `id` doesn't contain `obsidian`.
- [ ] README: what the plugin does, screenshots of today's note, the review modal and the settings, a getting-started section (start date, folders, templates), the privacy rule from this plan, and a note that every file stays plain Markdown if the plugin is removed.
- [ ] Release `1.0.0` with Phase 8's release workflow, then submit the repo from the developer dashboard and fix anything the automated review reports.
- [ ] Announce it in the forum's Share & showcase category, and watch GitHub Issues, the forum thread and r/ObsidianMD for reports.

---

## Not in this phase

- **Undo last review.** It needs a design decision first. Reverting an "insert" means deleting lines the plugin wrote, which `EditOp` can't express today, and the master plan never deletes lines. Write a short spec before planning it.
- **Settings schema versions.** No setting has changed shape yet. When one does, treat a missing version as version 0 and migrate from there.
- **End-to-end tests** stay in `docs/backlog.md`. They're useful before Phase 5 and don't need to wait for this phase.
