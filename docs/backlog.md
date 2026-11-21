# Backlog

Work that isn't in a phase plan yet. When an item is picked up, move it into the phase plan it lands in and delete it here.

- [ ] **Make the "Open today" ribbon button easy to tell apart from Obsidian's core Daily notes button.** Found in the phase 2 manual check: the two calendar icons sit side by side, and clicking the core one created `2026-11-21.md` at the vault root instead of in `Journal/Daily/`. Ideas: a different icon (for example `notebook-pen` instead of `calendar-check`), a tooltip that names the plugin ("Bullet Journal: open today"), and a one-time Notice when the core Daily notes plugin is on and its folder differs from ours. Code: `src/plugin/main.ts` (`addRibbonIcon`). Fits as a small task at the start of phase 3.
