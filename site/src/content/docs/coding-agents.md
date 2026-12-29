---
title: Coding agents
description: Teach Claude Code, Codex, OpenCode or Copilot CLI to use Portico without a terminal, and to ask before they change a host.
order: 10
---

Portico comes with a skill: a Markdown file that tells a coding agent how to use it without a terminal. It covers which commands print JSON, how to run a command on a host or in a container, and how to forward a port and stop it afterwards.

## Install the skill

From a clone of the repository, copy it to where your agents look:

```sh
mkdir -p ~/.agents/skills ~/.claude/skills
cp -r skills/portico ~/.agents/skills/
ln -s ../../.agents/skills/portico ~/.claude/skills/portico
```

Codex, OpenCode, Copilot CLI and Pi read `~/.agents/skills`. Claude Code reads `~/.claude/skills`, which the link covers.

You can read [the skill](https://github.com/YounesAmalou/Portico/blob/main/skills/portico/SKILL.md) before you install it.

## What it tells the agent

- **Reading is fine, changing needs a yes.** Before a command that changes something on a host, the agent shows you the host and the exact command, and waits. Being allowed to run `ssh` is not approval for what runs through it.
- **Always name the host, container or tunnel.** Without a name Portico opens a picker, which fails without a terminal.
- **Read with `--json`.** Every such command prints [one document](/docs/json-output/), also when it fails.
- **Run remote commands with plain `ssh`.** There is no `exec` command in Portico.
- **Stay out of the TUI,** and out of `connect` and `shell` without `-n`, which are interactive.

## Commands an agent uses most

```sh
portico hosts --json
portico test web-01
portico containers --on web-01 --backend docker --json
portico forward --on prod-db --port 5432 --json
portico tunnel stop _prod-db-5432 --json
```

The skill is guidance for the agent, not a sandbox. What the agent may run is still up to its own permission settings.
