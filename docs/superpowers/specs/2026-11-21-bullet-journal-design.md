# Obsidian Bullet Journal Assistant — Design

Date: 2026-11-21
Status: Approved (2026-11-21); revised 2026-11-21 (see section 14)

## 1. Intent

The user has kept a bullet journal by hand in Obsidian and wants to keep the part that works for them, which is writing the day's focus on a blank page each morning. They want automation to take over the parts that didn't work:

1. **Creating the daily note.** They don't want to create and rename a file every day. It should take one click.
2. **Migration.** They used to copy every item from the previous day without deciding anything, and never sorted tasks into tomorrow, this month or the future log.
3. **The monthly and future logs.** They'd put items into these logs and then never look at them again. Nothing told them *when* to look or *what to do* with what they found.

The longer-term goal is to add local-LLM workflows (suggesting where tasks should migrate) and a local personal assistant ("what's my biggest pending item?", "what am I procrastinating on?"). Those are **out of scope for v1**, but v1's data format and code structure must make them easy to add later. That's why every task gets a stable identity and the core logic is kept separate from Obsidian.

## 2. Goals, non-goals, anti-goals

**Goals (v1)**
- A custom Obsidian plugin, versioned in this git repo and installable into any vault.
- One click opens today's daily note. If the note doesn't exist yet, the plugin creates it from a template, with the title set automatically.
- A guided **daily review** that makes a decision for each unresolved task.
- A guided **monthly review** that runs automatically on the first new day of a month.
- A **future log** that the user only writes into. Its entries resurface automatically in the month they were filed under.
- **Project awareness.** Tasks nested under a `[[Project]]` link keep that grouping. Tasks can be parked on the project's page, where they live under its tasks heading. The monthly review asks which active projects you're working on that month and lists them in the monthly log as links. The monthly log doesn't track individual project tasks.
- **Two-way completion sync** between copies of the same task, matched by task ID.
- Default templates for the daily note, monthly log, future log and project note, each of which the user can override.

**Non-goals (v1)**
- Mobile support. The user is desktop only.
- LLM features and the assistant (later phases).
- Calendar integration. Google Calendar remains the place for events. A later option is to show today's events read-only from Google's private iCal feed address.
- A yearly log. The future log covers "later this year". A yearly goals or reflection page can come later.
- A day-by-day calendar section in the monthly log.
- Templater syntax compatibility. The plugin uses its own small set of `{{token}}` placeholders.

**Anti-goals (these count as failures even if the code works)**
- The plugin writes into the user's blank space. Carried-over tasks go into their own section, and the top of the daily note stays empty.
- A "carry everything forward" bulk button. That recreates exactly the habit the user wants to break. Every unresolved task gets an individual decision. Keyboard shortcuts make this fast.
- A task gets silently lost: closing the review halfway, skipping days, or missing a monthly review must never make a task disappear.
- The plugin corrupts the user's notes. Edits must be targeted at specific lines and atomic, never blind rewrites of whole files.

## 3. Constraints

- Desktop Obsidian, written in TypeScript using the official sample-plugin toolchain (esbuild).
- **Core/plugin split:** all parsing, ID handling and migration logic lives in a core module that never imports `obsidian`. It works on markdown strings and returns edits. The Obsidian plugin is a thin shell on top: commands, modals, settings and vault I/O. This lets a future CLI or local service reuse the core directly, for example next to Ollama.
- v1 makes no network calls.
- Plain markdown only. The vault must stay readable and editable without the plugin installed.
- The core module is unit-tested against markdown fixtures.

## 4. Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| **A. Custom Obsidian plugin with a separate core module** | Most code up front. It is the only option where the review UI and two-way sync work well, and the core module makes later LLM work straightforward. | **Chosen** |
| B. Templater + Tasks + Dataview plugins, plus config and scripts | Fast for creating notes. The review becomes a chain of popup menus, two-way sync is effectively impossible, it depends on three plugins the user doesn't control, and it's hard to test. | Rejected: weak exactly where the user needs help (migration). |
| C. External CLI next to the vault | Easiest to connect to an LLM. The review happens in a terminal instead of Obsidian, and a button inside Obsidian would need yet another plugin. | Rejected for v1. The core module keeps this possible later. |

## 5. Vault layout (defaults; every path is a setting)

```
Journal/
  Daily/2026-11-21.md        # one file per day the user journals
  Monthly/2026-11.md         # one file per month
  Future Log.md              # one file, grouped by month heading
  Templates/                 # optional user overrides
Projects/
  Project Abacus/Project Abacus.md
```

Daily filename format: `YYYY-MM-DD` by default, configurable. Changing the format offers to rename existing daily notes to it. The title is the note's H1, generated from the template (for example `# Saturday, 21 November 2026`).

## 6. Task format

Standard Obsidian checkbox syntax, extended with Bullet Journal states:

| Marker | Meaning |
|---|---|
| `- [ ]` | open |
| `- [x]` | done |
| `- [>]` | migrated: moved to today, this month, or a project page |
| `- [<]` | scheduled: sent to the future log |
| `- [-]` | dropped: no longer relevant |

The plugin ships CSS so that `>`, `<` and `-` render distinctly (Obsidian's default theme draws any non-space marker as a checked box).

**Task identity.** Every task the plugin touches gets a block ID at the end of the line, `^t` plus 4–6 random base36 characters (e.g. `^t7f3a`). Tasks the user types by hand get an ID the first time they pass through a review. Every copy of a task, in any file, carries the **same ID**. Block IDs are scoped to their file in Obsidian, so repeating one across files is valid. The ID is the task's identity: searching for it gives the task's full history (how many times it was migrated, and when). The future assistant depends on this.

**Project tasks.** A copy of a task whose canonical line is on a project page carries a link back to that line:

```
- [ ] write Q2 retro [[Project Abacus#^t7f3a|↗]] ^t7f3a
```

The `[ ]` line on the project page is the canonical copy. v1 has no flow that copies a project-page line elsewhere (projects appear in the monthly log as links, section 9). The parser still recognizes this format, so hand-made copies and later features work.

**Grouping.** A task's project is the parent list item when that parent's text is just a wikilink to a project note:

```
- [[Project Abacus]]
  - [ ] task 1
  - [x] task 3
- [ ] go to the bank
```

A note counts as a project if it is inside the projects folder (setting, default `Projects/`) **or** has `type: project` in its frontmatter. Parent items that aren't projects (other links or plain text) keep their grouping when tasks are carried, but are not treated as projects.

**Subtasks** *(builder-check call)*. Only the top-level task is reviewed. When it moves:
- Its **open** subtasks are copied along with it, and each one gets its own ID.
- In the old note, each subtask that was copied gets the same marker as its parent (`[>]` or `[<]`). Finished or dropped subtasks stay as they are, and they aren't copied.
- Nothing is ever deleted from the old note.
- Subtasks are part of the ID index and the completion sync.

**Revisit dates.** A task sent to "This month" carries a revisit date, written as a plain-markdown inline field (the same `[key:: value]` syntax Dataview uses):

```
- [ ] renew passport [revisit:: 2026-11-28] ^t9k2d
```

The daily review brings the task back on or after that date (section 8).

## 7. Templates

The plugin ships default templates. For each one, the user can set a path to a vault file in settings to override it. Tokens:

- `{{date}}`, `{{date:<moment format>}}`, `{{weekday}}`, `{{month}}` (`YYYY-MM`), `{{monthName}}`, `{{year}}`, `{{title}}` (for project notes)
- `{{carried}}`: where carried-over tasks are inserted. If the template doesn't include it, they're added at the end of the note.
- Monthly template only: `{{tasks}}`, `{{projects}}`, `{{future}}`. These mark the monthly log's sections and render empty when the log is created. Content is added under the section headings afterwards.

**Default daily template**
```markdown
---
type: daily
date: {{date}}
---


## Carried over
{{carried}}
```
(There's no title, since the filename already shows the date. The blank space above `## Carried over` is intentional. It's the user's page.)

**Default monthly template**
```markdown
---
type: monthly
month: {{month}}
---
# {{monthName}} {{year}}

## Tasks
{{tasks}}

## Projects
{{projects}}

## From future log
{{future}}
```

**Default future log** (created once)
```markdown
---
type: future-log
---
# Future Log
```
Month sections (`## 2027-01`) are added in date order as they're needed.

In the monthly and future logs, the plugin leaves a blank line between a heading and the first task it adds under it.

**Default project template** (used by a "New project" command, which creates `Projects/<Name>/<Name>.md`)
```markdown
---
type: project
status: active
---
# {{title}}

## Tasks
```
The name of the tasks heading is a setting. Default: `Tasks` and `Todos`. Matching ignores case, punctuation, spacing and one trailing "s", so `TODO`, `To-Dos`, `TO DOS`, `Task` and `✅ Tasks` all match.

## 8. Daily flow: "Open today"

This is a ribbon button and a command.

1. If today's note already exists, open it. Done.
2. Otherwise, if no monthly log exists for the current month **and** this isn't the user's first run, run the **monthly review** (section 9) first. "First run" means the plugin has no stored **start date** yet. On first load, the plugin saves today as the start date in its plugin data.
3. Collect **unresolved tasks**, removing duplicates by ID:
   - every `[ ]` task in any daily note dated on or after the start date and before today. This is deliberately not "yesterday's note only". Skipped weekends, holidays and a review the user abandoned halfway therefore never lose anything.
   - every `[ ]` task in the current monthly log whose `revisit` date is today or earlier.

   Notes written before the start date are history and are never scanned automatically (see "Import old notes" below).
4. If there are any, open the **daily review** modal: every task at once, one row each, showing its project (e.g. "Project Abacus → task 1"), the date it came from, and how many times it has been migrated before (counted from earlier copies with the same ID). Each row has a dropdown, defaulting to **Skip for now**; choices that need a date or month show an input next to it. **Apply** commits every row. Choices:
   - **Today**: the old line becomes `[>]`. A copy goes under `## Carried over` in today's note, nested under the same project link.
   - **This month**: not shown for project tasks (use **Park in project**). The user picks a revisit date, defaulting to one week from today (setting) and editable in the modal. The old line becomes `[>]`. A copy with `[revisit:: date]` goes into the current monthly log's `## Tasks`, under its project link.
     - If the task is already in the monthly log (it came back on its revisit date), the plugin doesn't add a second copy. It just changes that line's revisit date.
   - **Future → pick month**: old line becomes `[<]`. A copy goes under `## YYYY-MM` in the future log.
   - **Park in project**: only shown if the task is under a project. Old line becomes `[>]`. The task is appended under the project page's tasks heading, where it lives from then on as the canonical copy.
   - **Done**: for a task the user did but forgot to tick. Old line becomes `[x]`.
   - **Drop**: old line becomes `[-]`.
   - **Skip for now**: no change. The task comes up again next time.
5. Create today's note from the template, with the carried tasks rendered at `{{carried}}`, and open it.
6. Dismissing the modal without **Apply** changes no tasks, but still creates and opens today's note. Every task stays `[ ]` in its original note and comes up again next time.

A separate "Review unresolved tasks" command runs step 4 at any time.

**Import old notes.** A command for bringing in the user's existing hand-written journal when they choose to:
1. The user picks a folder and a date range.
2. The plugin recognizes daily notes in that folder by filename, using a configurable date format, or by a `date` frontmatter field.
3. Their open tasks go through the normal daily review.

The plugin never moves or renames old files. Old notes that already use `[>]`, `[<]` or `[-]` are read with the meanings in section 6.

## 8a. Resolving a task that has several copies *(builder-check call; revised)*

Usually a task has only one open copy. Several open copies can still exist: a line copied by hand with its ID, a canonical project line plus a hand-made copy, or leftovers from an interrupted write. The core migration functions find copies through the ID index and return edits for every file involved.

- **Done** or **Drop** apply to **every** open copy, including a canonical line on a project page.
- **Today**, **Future**, **This month** and **Park in project** only change the copy being reviewed.
- **Park in project** on a task whose project page already has an open copy with the same ID marks the reviewed copy `[>]` and appends nothing.
- Every review removes duplicates by ID, so a task with copies in several places only comes up once.

## 9. Monthly review

This runs automatically from step 2 above, or from a command. It's triggered when no monthly log exists for the current month, so it happens at the turn of the month, matching the Bullet Journal method's monthly migration. The plugin then creates that log and walks the user through four groups, in order:

1. **Open tasks from earlier monthly logs.** Choices: this month (copy into `## Tasks` with no revisit date; group 4 sets it), future → month, park in project (if it's a project task), done, drop, skip.
2. **Active projects** (projects with `status: active`, or every project if there is no status field). One screen per project, not per task. Choices: **this month** (adds `- [[Project Name]]` under `## Projects` in the monthly log: a plain link, not a task, no ID), **not this month** (no change), **mark project complete** (sets `status: done` in the project's frontmatter, so it stops appearing here). The project's tasks stay on its page.
3. **Future log entries** under any `## YYYY-MM` heading for the current month or earlier. These are pulled in without a review step: the future log entry becomes `[>]` and a copy goes into `## From future log`, with no revisit date. Including earlier months means a monthly review the user missed doesn't strand anything.
4. **Schedule this month** (required). One screen for each open task in this month's log that has no revisit date (from groups 1 and 3). The plugin asks for a revisit date, defaulting to today plus the revisit delay setting. Enter accepts it. Skipping a task, or closing the modal during this group, gives every remaining task the default date. When the monthly review finishes, every open task in the monthly log has a revisit date, so each one comes up in a daily review (section 8, step 3).

If the user abandons the monthly review partway, the monthly log is still created. A "Resume monthly review" command, or the next "Open today", offers whatever groups are left. The builder can track progress in the monthly log's frontmatter (e.g. `reviewed: [previous, projects, future, schedule]`).

## 10. Completion sync

Section 8a covers decisions the user makes inside a review, and the review code applies those directly. This section covers ticks the user makes by hand in the editor. The plugin watches for file modifications. When a task line with an ID changes between `[ ]` and `[x]`, every other copy with the same ID that is currently `[ ]` or `[x]` is set to the same state. Copies marked `[>]`, `[<]` or `[-]` are history and are never touched. The plugin must not react to its own writes, so it doesn't loop. Writes go through Obsidian's atomic file-processing API, and each target line is matched by its ID, never by line number alone.

The plugin keeps an index from task ID to file locations in memory, rebuilt when it loads and updated incrementally after that, so sync doesn't scan the whole vault on every keystroke.

## 11. Settings

- Folder paths: daily, monthly, future log file, projects folder, templates
- Daily filename format; date format for the title
- Template override paths (daily, monthly, future log, project)
- Tasks heading names on project pages
- Default revisit delay for "This month" (default 7 days)
- Start date (set automatically on first load, editable)
- Filename date formats to recognize when importing old notes
- Whether to run the monthly review automatically
- Turn completion sync on or off

## 12. Code layout (decisions and leeway)

Decided:
- `core/` has no `obsidian` imports. It contains the markdown task parser (list tree, checkbox state, ID, project parent), ID generation, template rendering, and pure functions that compute migration edits (input: file contents plus a decision; output: a list of file edits).
- `plugin/` contains commands, ribbon button, review modals, settings tab, vault adapter, and the sync watcher.
- Unit tests for `core/` (vitest suggested), plus a small `test-vault/` for manual testing in Obsidian.

Left to the builder:
- Repo tooling (single package with `src/core` + `src/plugin`, or a workspace)
- The date library inside `core` (Obsidian's bundled `moment` can't be imported in `core`, so inject a formatter or use a small library)
- Modal visual design, beyond one task per screen and keyboard shortcuts
- Details of the ID index
- Release mechanics (manual copy into `.obsidian/plugins/` or BRAT)

## 13. Later phases (not v1; recorded so v1 doesn't block them)

- **LLM-assisted review:** a local model suggests a choice for each task in the review modal, and the user confirms. It reuses `core`'s migration functions.
- **Assistant:** a CLI or local service built on `core` that answers "biggest pending item", "what am I procrastinating on" (migration count per ID), and "which project keeps getting deferred".
- **Calendar:** today's events shown read-only from a Google Calendar private iCal feed address.
- **Yearly log** (goals and reflection).

## 14. Revisions

**2026-11-21 (during planning):**
- The monthly log no longer copies individual project tasks. Monthly review group 2 now asks once per active project and adds a plain `[[Project]]` link under a new `## Projects` section. Project tasks live on the project page.
- "This month" isn't offered for project tasks in the daily review; "Park in project" is how a project task is deferred.
- Section 8a was simplified to match: there's no longer a routine monthly-log copy of a project task.
- Monthly review "this month" (group 1) and future-log pull-ins (group 3) get no revisit date up front. A new required group 4, "Schedule this month", sets one for each, defaulting to today plus the revisit delay.
- Monthly template tokens `{{tasks}}`, `{{projects}}` and `{{future}}` are now listed in section 7.
- Heading names are matched loosely: case, punctuation, spacing and one trailing "s" are ignored (`headingKey` in `core/edits.ts`). The default `Tasks`, `Todos` therefore also matches `TODO`, `To-Dos`, `TASK` and similar.
