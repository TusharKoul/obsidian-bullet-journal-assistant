# Phase 8 — Dogfood Release

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Read `2026-11-21-bullet-journal-00-master.md` first. Requires Phases 1–4, which are built. Doesn't need Phases 5, 6 or 7.

**Goal:** A few chosen testers install the plugin with BRAT, journal with it in their own vault, get each new version automatically, and know how to tell you when something goes wrong. The in-app Report button, large-vault tuning and the community directory wait for Phase 9.

**Tech Stack:** as Phase 1, plus GitHub Actions.

## What the MVP contains

| Phase | In the dogfood build? | Why |
|---|---|---|
| 1–4, rename daily notes | Yes (built) | Daily notes, the daily review and projects are the product. |
| 5 Monthly review | No, first update after the release | Accepted gap: without it, the daily review reads only the current month's log. "This month" tasks still open when the month ends, or given a revisit date in a later month, don't come back. "Future" tasks don't come back either. The tasks stay in their notes, and the tester guide says to check them by hand (Task 4). Phase 5 reads every earlier monthly log and all past-due Future Log sections, so it picks up whatever was left behind. |
| 6 Completion sync | No | After a review, each task has one open copy, so ticking it is enough. Without sync, ticking an older copy by hand doesn't update the others. |
| 7 Import old notes | No | Testers start from their start date. |
| 9 Public release | No | Testers report problems by message. The index already builds after layout is ready, so a large vault doesn't slow Obsidian's startup. |

---

### Task 1: Disable settings for features that aren't built and mark them [WIP]

**Files:**
- Modify: `src/plugin/settings.ts`, `README.md`, `docs/superpowers/plans/2026-11-21-bullet-journal-05-monthly-review.md`, `docs/superpowers/plans/2026-11-21-bullet-journal-06-completion-sync.md`, `docs/superpowers/plans/2026-11-21-bullet-journal-07-import.md`

**Steps:**
- [ ] Keep the "Run monthly review automatically" and "Completion sync" toggles and the "Import filename formats" field in the settings tab, but disable them (`disabled: true` on each `control`) and put `[WIP]` before each name, e.g. "[WIP] Completion sync". None of them does anything yet.
- [ ] Show both disabled toggles as off. They default to on, which would look like the feature is running. Change only what's displayed: the saved values and the defaults in `settingsModel.ts` stay the same, so each feature is on by default when its phase lands.
- [ ] In Phase 5 Task 3, Phase 6 Task 2 and Phase 7 Task 2, add `src/plugin/settings.ts` to the files, with the step "enable the setting, show its saved value and remove its [WIP] label".
- [ ] README: mark all three as [WIP] in the Settings line.
- [ ] **Manual check:** all three rows show [WIP] and are greyed out, neither toggle can be clicked, and the text field can't be edited. Opening the tab and changing another setting leaves their values in `data.json` unchanged.
- [ ] **Commit.** `feat(plugin): disable settings for unbuilt features and mark them WIP`

---

### Task 2: Version bump and release workflow

Moved from Phase 9 Task 5, because testers can only install from a GitHub release. Why a merge publishes: `docs/decisions.md`.

**Files:**
- Create: `.npmrc`, `scripts/version-bump.mjs`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `CHANGELOG.md`
- Modify: `package.json`

**Steps:**
- [x] **Version bump** (`scripts/version-bump.mjs`, run by `npm version`'s `version` hook): copies `package.json`'s version into `manifest.json` and adds `"<version>": "<minAppVersion>"` to `versions.json`. Versions are `x.y.z` with no `v` prefix, because Obsidian and BRAT match the tag to `manifest.json`. Set `git-tag-version=false` in `.npmrc`, so the bump goes through a pull request.
- [x] **CI** (`ci.yml`): on pull requests and pushes to `main`, set up Node from `.nvmrc`, then run `npm ci`, `npm run lint`, `npm test` and `npm run build`.
- [x] **Release** (`release.yml`): on a push to `main`, stop unless the version in `manifest.json` has a `CHANGELOG.md` section and no release yet. Then set up Node from `.nvmrc` with `actions/setup-node`, run `npm ci`, `npm run lint`, `npm test` and `npm run build`, then create the tag and a GitHub release with `main.js`, `manifest.json` and `styles.css` attached. The release notes are the version's `CHANGELOG.md` section. Don't mark releases as pre-releases; BRAT tracks the latest normal release.
- [x] **CHANGELOG.md**: one `## x.y.z` section per version, newest first, written for testers ("Future tasks now come back at the start of their month").
- [x] **Commit.** `chore: version bump script and release workflow`

---

### Task 3: Decide how testers download it

The repository is private, and BRAT downloads from GitHub releases.

- [x] **Decision (2026-12-31): A, make the repository public.** B and C are kept for reference.
- [x] Add the MIT `LICENSE` (moved from Phase 9 Task 5).
- [x] Check that the history holds nothing private, such as real journal entries in `test-vault/`.
- [ ] Once the `LICENSE` is on `main`, change the repository's visibility to public.

Options considered:
  - **A. Make the repository public** (chosen). Testers paste the repo URL into BRAT and nothing else.
  - **B. Keep it private.** Create a fine-grained token limited to this repository with read-only Contents access, and give it to each tester to paste into BRAT. BRAT's docs call private repositories experimental, and BRAT has had bugs downloading release files from them, so Task 5's dry run must use this path. Tokens expire, so note the renewal date.
  - **C. Skip BRAT.** Send testers the three release files to copy into `.obsidian/plugins/bullet-journal-assistant/`. Updates are manual, so testers will fall behind.

---

### Task 4: Tester guide

**Files:**
- Modify: `README.md`

Add these sections above Development:
- [ ] **Install with BRAT:** install BRAT from Community plugins, run "BRAT: Add a beta plugin for testing", paste the repo URL, keep "Enable after installing" on. With Task 3 option B, first add the token in BRAT's settings. Keep BRAT's "Auto-update plugins at startup" on to get new versions.
- [ ] **Before you start:** back up the vault (or use Obsidian Sync or git history). The plugin adds lines to your notes and changes a task's marker, block ID and revisit date. It never deletes a line. It's desktop only. If Obsidian's core Daily notes plugin is on, its button creates notes in a different folder; use the Bullet Journal ribbon button or turn off Daily notes.
- [ ] **Getting started:** what the start date does, the default folders, Open today, and Review unresolved tasks.
- [ ] **Check by hand each month:** there's no monthly review yet, so on the 1st, open last month's log (`Journal/Monthly/YYYY-MM.md`) and `Journal/Future Log.md`, and cut and paste the tasks you still want into today's note. When you choose "This month", pick a revisit date before the month ends. The default is 7 days ahead, so in the last week of a month it lands in the next month and the task won't come back.
- [ ] **Not in this version:** the monthly review, completion sync, importing old notes, and untested setups (Windows, Templater, Periodic Notes, themes with custom checkboxes).
- [ ] **Reporting a problem:** tell us what you did, what you expected and what happened, the Notice text, and the plugin version (Settings → Community plugins). For errors, open View → Toggle Developer Tools → Console and copy the lines that start with `Bullet Journal:`. They can contain file paths and task text, so remove anything private before sending. Screenshots help, but check that they don't show private notes. Give the channel: GitHub Issues with option A, otherwise the chat you share with testers. With option A, say that issues are public and need a GitHub account.
- [ ] **Commit.** `docs: tester guide`

---

### Task 5: Dry run and first release

- [ ] Ask each tester which OS they use. If anyone is on Windows, run the Windows check from Phase 9 Task 4 before sending them the link.
- [ ] On a branch, run `npm version minor` (to `0.2.0`) and add the `0.2.0` CHANGELOG section. Open a pull request and merge it. The release has all three files.
- [ ] In a fresh vault, not `test-vault`, install through BRAT exactly as the tester guide says. The plugin installs and enables. Copy two daily notes from `test-vault` into the fresh vault, set the start date to before them, and run Open today and a review with every choice. No errors appear in the console.
- [ ] Release `0.2.1` with a one-line change. "BRAT: Check for updates" installs it, and Settings → Community plugins shows `0.2.1`.
- [ ] Install it on your work computer by following the tester guide, and journal with it there. Fix anything that blocks you before inviting testers.
- [ ] Send testers the README link.
- [ ] **Commit.** (if anything changed)

---

## Done when

Every tester has the plugin installed through the chosen route, BRAT has delivered at least one update, and testers know where to send problems.
