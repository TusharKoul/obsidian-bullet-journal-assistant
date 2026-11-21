# Bullet Journal Assistant: Review of Existing Plugins and APIs

Date: 2026-11-21
Status: Reference only. This review changes no decision in the spec.
Reviewed: `2026-11-21-bullet-journal-design.md` (including §14) and plans `00`–`07`.

## Question

Which parts of the current plans rebuild things that Obsidian itself, or well-known community plugins, already do? Could any of them be dropped or swapped?

## Summary

The spec already rejected building the whole tool out of existing plugins (§4, approach B), because no existing plugin does the hard part: deciding where each task goes, keeping copies in sync, and running the monthly review. That decision still holds. A few smaller pieces in the plans do duplicate Obsidian's API or common plugins. Three of them are worth changing (see "Recommended cuts"). Together they remove about 10–15% of the planned work and leave the spec's decisions intact.

These notes come from general knowledge of the plugins, not a fresh check. Confirm each plugin's current maintenance status before depending on it. Periodic Notes in particular spent a long time in beta.

## Overlaps with existing tools

| What the plan builds | Already exists in | Where in the plan | Verdict |
|---|---|---|---|
| Daily note paths, filename format, creating the note from a template | Obsidian's built-in **Daily Notes** plugin; **Periodic Notes** (Liam Cain), which adds monthly notes; the **`obsidian-daily-notes-interface`** npm library (`createDailyNote`, `getAllDailyNotes`, the user's own folder and format settings) | Phase 2 tasks 2–4 (`paths.ts`, template loader, `parseDailyPath`); Phase 7 filename recognition | **Partial swap, optional.** Read the folder and format from the user's Daily Notes settings instead of keeping a separate copy. Their templates only support `{{date}}`, `{{time}}` and `{{title}}`, not `{{carried}}`. That works if the plugin appends a `## Carried over` section after the note is created, which the spec already allows for a template without `{{carried}}`. |
| CSS that draws `[>]`, `[<]` and `[-]` as distinct checkboxes | Themes such as **Minimal**, **AnuPpuccin** and **ITS** already style these markers; many CSS snippets exist | Phase 2 task 4, step 2 | **Keep.** It's small and means users don't need a particular theme. Copying an existing snippet's selectors would save time. |
| Plugin-side task-ID index (reads and re-parses every file) | Obsidian's built-in **`metadataCache`**: list items per file with checkbox character, parent, position and block `id`, plus a `changed` event that fires incrementally | Phase 3 task 2 (`IndexService`) | **Swap (recommended).** Build the index from `metadataCache`, and keep the core parser for planning edits and for tests. This gives rename/delete handling and faster startup. `metadataCache` doesn't know about `[revisit::]`, so read that field from the line text. |
| Reading and writing frontmatter (`readFrontmatterList` / `setFrontmatterList`; setting `status: done` on a project) | `app.fileManager.processFrontMatter` in Obsidian's API; the `yaml` npm package inside core | Phase 5 task 1; Phase 5 "mark project complete" | **Swap (recommended), at least on the plugin side.** Hand-written YAML editing is an easy way to corrupt notes, and avoiding that is one of the spec's anti-goals. |
| "New project" command (creates `Projects/<Name>/<Name>.md` from a template) | **QuickAdd** or **Templater** folder templates; **Folder Notes** for the `<Name>/<Name>.md` pattern | Phase 4 | **Keep.** It's small, and depending on another plugin would cost more than it saves. |
| Dev install script | **Hot Reload** (pjeby) reloads the plugin after each rebuild; **BRAT** handles beta distribution (already mentioned in spec §12) | Phase 1 task 1, step 4 | **Keep the script; use Hot Reload during development.** |
| Revisit date format `[revisit:: YYYY-MM-DD]` | The **Tasks** plugin's scheduled date (`⏳ YYYY-MM-DD`) and custom statuses for `>`, `<` and `-` | Phase 3 | **Optional.** Tasks' format would make notes work with Tasks queries for free. The Dataview-style field already works with **Dataview**, so either choice is reasonable. |
| Date arithmetic in core | `date-fns`, `dayjs` | Phase 1 task 2 | **Keep.** The helpers are a few lines of `Date.UTC` code. |

## No existing equivalent (keep building)

- **One-task-per-screen daily review and migration planning.** The closest plugin, **Rollover Daily Todos**, carries every unchecked task forward automatically. That's exactly the "carry everything" anti-goal in spec §2.
- **Done/Drop applied to every copy, and two-way completion sync by ID** (§8a, §10). No popular plugin syncs copies of a task. The nearest built-in option is block embeds (`![[note#^t7f3a]]`): ticking the embed edits the original. That keeps one copy instead of several, but it breaks the BuJo idea that the old line keeps its `[>]` mark, so it doesn't fit this design.
- **Four-group monthly review, future-log pull-in, and Import old notes** (§8, §9). Nothing comparable exists.
- **File-edit engine and parser** (Phase 1 tasks 4 and 7). Obsidian's `vault.process` makes a write atomic but doesn't target specific lines. And the core/plugin split (§3) means core can't use `metadataCache`.

## Recommended cuts

1. **Phase 3 task 2:** build `IndexService` on `metadataCache` events instead of reading and re-parsing files. Keep core `TaskIndex` as the data structure, filled from the cache.
2. **Phase 5:** use `app.fileManager.processFrontMatter` for frontmatter writes (`reviewed:` progress, project `status`). If core still needs to read frontmatter, use the `yaml` package instead of a hand-written parser.
3. **Optional, Phase 2:** read the daily-note folder and filename format from the Daily Notes or Periodic Notes settings, so the user doesn't configure the same thing twice.

None of these has been applied to the phase plans yet.
