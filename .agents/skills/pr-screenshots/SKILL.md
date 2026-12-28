---
name: pr-screenshots
description: Captures screenshots of UI changes in Obsidian and adds them to the pull request description. Use when creating or updating a PR that changes anything visible in Obsidian, such as a modal, setting, command or how notes render.
---

# PR screenshots

## 1. Capture in the running app

Needs Obsidian open on `test-vault` with its CLI enabled (see `test-vault/README.md`).

- Run `npm run reload` to build, install and reload the plugin.
- Open the UI you changed: `obsidian vault=test-vault command id=<command-id>`. `obsidian vault=test-vault commands` lists the IDs. To reach a state that needs clicks, such as a dropdown value, use `obsidian vault=test-vault eval code="..."`.
- Wait a second for it to render, then run `obsidian vault=test-vault dev:screenshot path=<absolute-path>.png`. Open the image and check that it shows the change; a capture taken too early can miss a modal.
- Capture each state you changed, default first.
- Undo test changes: close modals with Cancel, never Apply.

## 2. Upload to the `pr-assets` branch

The repo is private and `gh` can't upload images, so screenshots live on the `pr-assets` branch, never on the PR branch. Upload them with the script next to this file. It shrinks each image, adds it under `pr-<N>/` without touching your working tree or earlier PRs' images, and prints the Markdown for each:

```
.agents/skills/pr-screenshots/upload.sh <pr-number> <image>...
```

Never delete `pr-assets`: every PR's images link to it.

## 3. Add them to the PR body

Add a `## Screenshots` section with one caption per image saying what state it shows, followed by the Markdown the script printed. Before editing an existing PR body, read it with `gh pr view <N> --json body -q .body` and keep the text that's there.
