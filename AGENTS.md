# Agent guidance

An Obsidian plugin for bullet journaling. See [README.md](README.md) for what it does and [docs/superpowers/specs/](docs/superpowers/specs/) for the design. Read [docs/decisions.md](docs/decisions.md) before changing a library, tool or how we release, and add an entry when we settle a new one.

## Layout

- `src/core/`: pure logic (parsing, edits, migration). Never import `obsidian` here, so it stays testable with Vitest.
- `src/plugin/`: the Obsidian side (commands, modals, settings, vault access).
- `tests/`: Vitest tests, mirroring `src/`.
- `test-vault/`: a sample vault for trying the plugin. See [test-vault/README.md](test-vault/README.md) to set it up with the Obsidian CLI.

## Commands

```
npm test              # unit tests
npm run lint          # ESLint with Obsidian's plugin rules; warnings fail too
npm run build         # type-check and bundle
npm run reload        # build, install into test-vault and reload in the running Obsidian
```

## Skills

Task-specific procedures live in `.agents/skills/<name>/SKILL.md`, so any agent can use them. Claude Code only reads `.claude/skills/`, so each skill also gets a symlink there:

```
ln -s ../../.agents/skills/<name> .claude/skills/<name>
```
