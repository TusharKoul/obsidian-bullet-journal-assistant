# Decisions

Choices that affect the whole project and outlast any one plan, newest first. Each entry says what we chose, why, and when to reconsider. How the plugin should behave belongs in the [design spec](superpowers/specs/2026-11-21-bullet-journal-design.md) or a phase plan, not here.

## Release when a version bump merges, not when a tag is pushed (2026-12-31)

A pull request bumps the version and adds its changelog section. Merging it makes the release workflow create the tag and the GitHub release.

- All changes reach `main` through pull requests, and we plan to block direct pushes. Tagging by hand needs a version commit pushed to `main`, and the tag can go through even when that commit is rejected.
- The released code is always on `main` and has passed lint, tests and the build.
- The cost is that merging a version bump publishes to testers straight away, with no later step to hold it back.

**Reconsider** if we need to merge a version bump before we release it.

## Keep using `moment`, not `date-fns` (2026-12-31)

The plugin uses the copy inside Obsidian, and only the tests load the `moment` package.

- Users type moment formats in the filename settings and in `{{date:…}}` tokens, and `date-fns` reads them differently: `YYYY-MM-DD` is `yyyy-MM-dd` there. We would have to write and maintain a translator, and a mistake in it could produce wrong filenames or daily notes the plugin can't find.
- Obsidian's moment adds nothing to `main.js`; `date-fns` would be bundled. We would also have to handle month and weekday names in other languages ourselves, and recheck the strict parsing that recognises daily notes.
- Using `date-fns` only in the tests would check a different library from the one the plugin runs.
- Moment's usual drawbacks matter little here: its size costs us nothing, and Obsidian maintains the copy we use.

**Reconsider** if Obsidian drops moment.

## Lint with ESLint alone, not Biome (2026-12-28)

Obsidian's community directory runs `eslint-plugin-obsidianmd` on every submission, so we need the same rules locally. Biome can't load ESLint plugins, so it can't run them.

**Reconsider** if Obsidian's rules become available for Biome.
