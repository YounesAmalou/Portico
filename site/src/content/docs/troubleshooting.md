---
title: Troubleshooting
description: What to check when a login, a container listing, a tunnel or the desktop panel fails, and how to see ssh's own output.
order: 13
---

Start with a test. It names the cause, the facts that matter and the next step:

```sh
portico test prod-db
portico test prod-db --raw
```

`--raw` adds what ssh itself said. For a failure Portico doesn't recognise, that output is always shown. In the TUI, `t` runs the test and `o` unfolds ssh's output.

## A login fails

- **The key has a passphrase.** Tests and tunnels never ask for one. Load the key with `ssh-add`, then try again.
- **The key is missing.** `portico show <alias>` lists which [identities](/docs/identities/) the host offers and whether each is available.
- **The agent does not answer.** It may be locked, as 1Password is until you unlock it.
- **The host key is unknown.** `portico test <alias>` shows its fingerprint and asks whether to trust it.
- **The host key has changed.** Portico never offers to trust it. Find out why it changed before you touch `known_hosts`.

`portico connect` always exits with ssh's own exit code, or 128 plus the signal's number when a signal ended ssh. In a new terminal, a failed connection stays open until you press `Enter`, so you can read the message.

## Saving a host fails

OpenSSH checks every change before it takes effect. When it rejects a value, the error names the host and the field.

When the problem is a line in your own SSH configuration, Portico names the file and the line. Nothing is saved until you fix it.

## A host can't be edited or removed

It is external: it comes from your own SSH files. [Adopt it](/docs/adopt-and-export/) first, or edit the file yourself.

## A new window doesn't open

On Linux, `-n` needs `xdg-terminal-exec`. On macOS and Windows, set `PORTICO_TERMINAL` to [the terminal you want](/docs/hosts/#in-a-new-terminal-window).

## Containers don't show up

- **Not installed.** Portico looks for `docker`, `podman` and `pct` on the target. A tab says so when its tool is missing.
- **Permission denied.** See [Docker permissions](/docs/containers/#docker-permissions).
- **Podman lists nothing.** It lists the containers of the user you connect as, and yours may belong to another user.
- **It works in the CLI and not in the TUI.** The TUI never lets ssh ask for a password. Load the key into an agent.
- **The tab is gone.** It is hidden in the [settings](/docs/settings/).

## A tunnel doesn't start

```sh
portico tunnel show db
```

This prints the exact ssh command and the end of its log.

- **`port-in-use`:** something else listens on the local port. When it is one of your tunnels, Portico names it.
- **The host key is not trusted yet:** run `portico test` for the host once.
- **Connections fail while it runs:** the app inside a container may listen only on its own `127.0.0.1`. See [When a container can't be reached](/docs/tunnels/#when-a-container-cant-be-reached).

## The system blocks the binary

The macOS binary is not notarized. A copy downloaded with a browser needs this once:

```sh
xattr -d com.apple.quarantine portico
```

The Windows binary is not code-signed, so SmartScreen may warn about it. You can [verify a download](/docs/#verify-a-download) on every system.

## Report a problem

Open an [issue](https://github.com/YounesAmalou/Portico/issues) with the output of `portico --version` and of `portico test <alias> --raw`. Take out host names, users and addresses you don't want to publish. For a security problem, follow the [security policy](https://github.com/YounesAmalou/Portico/blob/main/SECURITY.md) instead.
