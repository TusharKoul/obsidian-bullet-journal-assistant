# Phase 8 — Dogfood Release

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> Read `2026-11-21-bullet-journal-00-master.md` first. Requires Phases 1–5. Doesn't need Phases 6 or 7.

**Goal:** A few chosen testers install the plugin with BRAT, journal with it in their own vault, get each new version automatically, and know how to tell you when something goes wrong. Logging, one-click reports, large-vault tuning and the community directory wait for Phase 9.

**Tech Stack:** as Phase 1, plus GitHub Actions.

## What the MVP contains

| Phase | In the dogfood build? | Why |
|---|---|---|
| 1–4, rename daily notes | Yes (built) | Daily notes, the daily review and projects are the product. |
| 5 Monthly review | **Yes, build it first** | Without it, tasks leave the review. The daily review reads only the current month's log, so tasks sent to "This month" drop out on the 1st of the next month. Tasks sent to "Future" never come back. Phase 5's groups 1 and 3 bring them back. A tester who starts in late December hits this within days. |
| 6 Completion sync | No | After a review, each task has one open copy, so ticking it is enough. Without sync, ticking an older copy by hand doesn't update the others. |
| 7 Import old notes | No | Testers start from their start date. |
| 9 Public release | No | Testers report problems by message. The index already builds after layout is ready, so a large vault doesn't slow Obsidian's startup. |

---

### Task 1: Hide settings for features that aren't built

**Files:**
- Modify: `src/plugin/settings.ts`, `README.md`, `docs/superpowers/plans/2026-11-21-bullet-journal-06-completion-sync.md`, `docs/superpowers/plans/2026-11-21-bullet-journal-07-import.md`

**Steps:**
- [ ] Remove the "Completion sync" toggle and the "Import filename formats" field from the settings tab. A tester who turns on Completion sync today sees nothing happen. Keep both fields in `settingsModel.ts`, so saved settings and defaults don't change.
- [ ] In Phase 6 Task 2 and Phase 7 Task 2, add `src/plugin/settings.ts` to the files, with the step "show the setting Phase 8 hid".
- [ ] README: drop both settings from the Settings line.
- [ ] **Manual check:** the settings tab shows neither row. "Run monthly review automatically" is still there.
- [ ] **Commit.** `feat(plugin): hide settings for features that aren't built yet`

---

### Task 2: Version bump and release workflow

Moved from Phase 9 Task 5, because testers can only install from a GitHub release.

**Files:**
- Create: `.npmrc`, `scripts/version-bump.mjs`, `.github/workflows/release.yml`, `CHANGELOG.md`
- Modify: `package.json`

**Steps:**
- [ ] **Version bump** (`scripts/version-bump.mjs`, run by `npm version`'s `version` hook): copies `package.json`'s version into `manifest.json`, adds `"<version>": "<minAppVersion>"` to `versions.json` and stages both. Versions are `x.y.z` with no `v` prefix, because Obsidian and BRAT match the tag to `manifest.json`. Set `tag-version-prefix=""` in `.npmrc`.
- [ ] **Release** (`release.yml`): on a pushed tag `*.*.*`, set up Node 24 with `actions/setup-node`, run `npm ci`, `npm test` and `npm run build`, then create a GitHub release with `main.js`, `manifest.json` and `styles.css` attached. The release notes are the tag's `CHANGELOG.md` section. Don't mark releases as pre-releases; BRAT tracks the latest normal release.
- [ ] **CHANGELOG.md**: one section per version, newest first, written for testers ("Future tasks now come back at the start of their month").
- [ ] **Commit.** `chore: version bump script and release workflow`

---

### Task 3: Decide how testers download it

The repository is private, and BRAT downloads from GitHub releases. Pick one and record it here.

- [ ] **Decision:**
  - **A. Make the repository public** (recommended). Testers paste the repo URL into BRAT and nothing else. First add the MIT `LICENSE` (moved from Phase 9 Task 5; `package.json` already says MIT), and check that the history holds nothing private, such as real journal entries in `test-vault/`.
  - **B. Keep it private.** Create a fine-grained token limited to this repository with read-only Contents access, and give it to each tester to paste into BRAT. BRAT's docs call private repositories experimental, and BRAT has had bugs downloading release files from them, so Task 5's dry run must use this path. Tokens expire, so note the renewal date.
  - **C. Skip BRAT.** Send testers the three release files to copy into `.obsidian/plugins/bullet-journal-assistant/`. Updates are manual, so testers will fall behind.

---

### Task 4: Tester guide

**Files:**
- Modify: `README.md`

Add these sections above Development:
- [ ] **Install with BRAT:** install BRAT from Community plugins, run "BRAT: Add a beta plugin for testing", paste the repo URL, keep "Enable after installing" on. With Task 3 option B, first add the token in BRAT's settings. Keep BRAT's "Auto-update plugins at startup" on to get new versions.
- [ ] **Before you start:** back up the vault (or use Obsidian Sync or git history). The plugin edits notes, but only a task's marker, block ID and revisit date, and it never deletes a line. It's desktop only. If Obsidian's core Daily notes plugin is on, its button creates notes in a different folder; use the Bullet Journal ribbon button or turn off Daily notes.
- [ ] **Getting started:** what the start date does, the default folders, Open today, Review unresolved tasks, and the monthly review on the first day of each month.
- [ ] **Not in this version:** completion sync, importing old notes, and untested setups (Windows, Templater, Periodic Notes, themes with custom checkboxes).
- [ ] **Reporting a problem:** tell us what you did, what you expected and what happened, the Notice text, and the plugin version (Settings → Community plugins). For errors, open View → Toggle Developer Tools → Console and copy the lines that start with `Bullet Journal:`. They can contain file paths, so check before sending. Give the channel: GitHub Issues with option A, otherwise the chat you share with testers.
- [ ] **Commit.** `docs: tester guide`

---

### Task 5: Dry run and first release

- [ ] Ask each tester which OS they use. If anyone is on Windows, run the Windows check from Phase 9 Task 4 before sending them the link.
- [ ] `npm version minor` (to `0.2.0`), add its CHANGELOG section, push the commit and the tag. The release has all three files.
- [ ] In a fresh vault, not `test-vault`, install through BRAT exactly as the tester guide says. The plugin installs and enables. Copy two daily notes from `test-vault` into the fresh vault, set the start date to before them, and run Open today and a review with every choice. No errors appear in the console.
- [ ] Release `0.2.1` with a one-line change. "BRAT: Check for updates" installs it, and Settings → Community plugins shows `0.2.1`.
- [ ] Send testers the README link.
- [ ] **Commit.** (if anything changed)

---

## Done when

Every tester has the plugin installed through the chosen route, BRAT has delivered at least one update, and testers know where to send problems.
