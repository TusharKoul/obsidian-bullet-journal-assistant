# obsidian-bullet-journal-assistant

An Obsidian plugin for bullet journaling: one-click daily logs, guided daily/monthly migration, a future log that resurfaces on time, and project-aware tasks. Built to support local-LLM workflows later.

Design: [docs/superpowers/specs/2026-11-21-bullet-journal-design.md](docs/superpowers/specs/2026-11-21-bullet-journal-design.md)

## Usage

- **Open today** (ribbon button with the notebook-pen icon, or the command palette): opens today's daily note, `Journal/Daily/YYYY-MM-DD.md` by default. If it doesn't exist yet, it's created from the daily template first. Clicking again just opens the same note.
- **Projects**: a note is a project if it's `type: project`, or sits in the projects folder (`Projects/X.md` or the folder note `Projects/X/X.md`; other notes inside a project's folder don't count). Tasks nested under a list item that is just a link to a project, like `- [[Project Abacus]]`, are project tasks. In the review they offer **Park in <project>** instead of **This month**, which appends the task under the project page's tasks heading.
- **New project** (command palette): creates `Projects/<Name>/<Name>.md` from the project template and opens it.
- **Settings → Bullet Journal Assistant**: folders, daily filename and title formats, template overrides, project tasks headings, revisit delay, start date, import formats, and the monthly review and completion sync toggles. The start date is set to the day you first enable the plugin.
- **Template overrides**: set a template to a vault note path (e.g. `Journal/Templates/Daily.md`, or just `Daily` to look in the templates folder). Leave it empty to use the built-in template. Tokens: `{{date}}`, `{{date:<moment format>}}`, `{{weekday}}`, `{{month}}`, `{{monthName}}`, `{{year}}`, `{{title}}`, `{{carried}}`.
- **Markers**: `[>]` migrated, `[<]` scheduled and `[-]` dropped render with their own glyphs instead of a checked box.

## Development

Needs Node 26.15.1 or later. `nvm install` reads `.nvmrc` and gets the newest 26.x.

```
npm install
npm test
npm run lint
npm run build && npm run install-vault   # copies the build into test-vault
npm run reload                           # build + install + reload in running Obsidian (needs the Obsidian CLI)
npm run reload:watch                     # same, re-run on every change to src/, styles.css or manifest.json
```

### Releasing

1. On a branch, run `npm version minor` (or `patch`). It updates `package.json`, `package-lock.json`, `manifest.json` and `versions.json`, without a commit or tag.
2. Add a `## x.y.z` section for that version to the top of [CHANGELOG.md](CHANGELOG.md), written for testers. It becomes the release notes.
3. Commit, open a pull request and merge it. **Merging publishes to testers**: the [release workflow](.github/workflows/release.yml) creates the tag and the GitHub release. If the changelog section is missing, it publishes nothing until you merge one.

See [test-vault/README.md](test-vault/README.md) for setting up the test vault and the Obsidian CLI.
