# Rename daily notes when the filename format changes

## Why
Daily notes are recognised only by a filename that matches *Daily filename format* exactly. After the format changes, notes with the old name drop out of the daily review and everything else that finds daily notes. Renaming existing notes to the new format keeps the journal whole and the names consistent.

## Goals
- When the user finishes changing the format, offer to rename every existing daily note to it.
- Keep links to those notes working.

## Non-goals
- Recognising several formats at once (mixed names stay invisible if the user declines).
- A separate command to rename later.

## Anti-goals
- Renaming on every keystroke, or renaming without the user confirming.
- Overwriting or losing a note.

## Approaches
1. **Ask when leaving the field (picked).** On blur, if the format differs from the one at focus, a popup offers to rename. This matches the moment the problem shows up.
2. A separate "Rename daily notes to current format" command. Nothing happens automatically, but it's easy to forget and then old notes are silently missed.
3. Both. More surface than needed for now.

## Design
- **Trigger:** the *Daily filename format* field remembers the saved format when it gains focus. On blur, if the saved format now differs, plan the renames from old → new. Per-keystroke saving stays as it is; intermediate formats are never used for renaming.
- **Plan (pure, in core, unit-tested):** given the markdown paths under the daily folder, the folder, the old and new formats and the date formatter, return `{ renames: {from, to}[], conflicts: {from, to}[] }`. A path is a candidate if `parseDailyPath(path, folder, oldFormat)` gives a date; its target is `dailyNotePath(date, folder, newFormat)`. Skip when target equals source. A target that already exists, or that two sources map to, is a conflict and is not renamed.
- **Popup:** shown only if there is at least one rename. "Rename N daily notes to the new format?" with up to 3 before → after examples and a note about any conflicts. Buttons: **Rename** and **Not now**. "Not now" keeps the new format and renames nothing.
- **Renaming:** via `app.fileManager.renameFile` (updates links), creating missing parent folders first (formats may contain folders). One file failing doesn't stop the others. Afterwards a Notice reports renamed / skipped counts.
- **Task index:** the existing rename handler follows renames. `refresh` takes the file's path after its read finishes, so a link rewrite racing a rename can't re-add the old path.
- **End of editing:** a blur while the window still has focus, or closing settings. The format from before the first edit is kept until then, so switching apps mid-typing never triggers an offer.

## Left to the builder
Popup wording and styling; where the planning function lives in `src/core`.

## My calls (not discussed)
Conflicts are skipped and reported, never overwritten. If no files match the old format, no popup is shown.
