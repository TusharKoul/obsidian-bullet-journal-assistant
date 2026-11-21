# Test vault

A small vault for trying the plugin by hand.

1. Open this `test-vault` folder as a vault in Obsidian.
2. From the repo root, run `npm run build && npm run install-vault`.
3. In Obsidian, go to Settings → Community plugins, turn off Restricted mode if needed, and enable **Bullet Journal Assistant**.

Re-run step 2 after each change, then reload the plugin (or Obsidian).

## Faster loop: `npm run reload`

With the Obsidian CLI, one command does step 2 and the reload, without clicking through Settings:

```
npm run reload
```

It runs, in order, and stops at the first failure:

1. `npm run build`
2. `npm run install-vault`
3. `obsidian vault=test-vault plugin:reload id=bullet-journal-assistant`: reloads the plugin in the running app.
4. `obsidian vault=test-vault dev:errors`: prints any JS errors (`No errors captured.` when clean).

It doesn't run the tests. Run `npm test` separately.

**One-time setup:**

- You need Obsidian 1.12.7 or later. In Obsidian, turn on Settings → General → **Command line interface**. On macOS this adds `/Applications/Obsidian.app/Contents/MacOS` to your PATH in `~/.zprofile`, so open a new terminal afterwards. Check that it worked with `obsidian version`.
- Keep Obsidian open with this vault loaded, and enable the plugin once (step 3 above). The CLI controls the running app, so this is for local use only and won't run in CI.

If the script says `The "obsidian" CLI was not found`, the CLI is off or your terminal started before it was turned on.

The message "Your Obsidian installer is out of date" doesn't stop anything. Reinstalling from obsidian.md/download makes it go away.

**Other useful CLI commands while testing:**

```
obsidian vault=test-vault command id=bullet-journal-assistant:open-today          # same as the ribbon button
obsidian vault=test-vault command id=bullet-journal-assistant:review-unresolved   # Review unresolved tasks
obsidian vault=test-vault read path="Journal/Daily/2026-11-21.md"                 # print a note
```

Review modals still need keyboard input in the app.
