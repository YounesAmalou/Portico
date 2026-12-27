---
name: portico
description: Use when working with the user's SSH hosts or anything reached through them - running a command on a server, listing or entering Docker, Podman or Proxmox containers on a host, forwarding a remote port or database to localhost, SSH tunnels, testing SSH login, host key or identity problems, or adding, editing and removing SSH hosts - and the `portico` command is installed.
---

# Portico

Portico manages the user's OpenSSH hosts, tunnels and container access. Its aliases are ordinary OpenSSH aliases: `ssh <alias>` works for every host it lists.

**There is no `portico exec`, `ssh` or `list` command.** Portico finds, tests, forwards and manages; run remote commands with plain `ssh <alias>`. For any flag not shown here, run `portico <command> --help`.

## Rules without a terminal

- Always name the host, container or tunnel. Without a name Portico opens a picker, which fails without a terminal.
- Read with `--json`: one document on stdout, also on failure (`.error.message`, `.error.next`; exit status 1). Expect `.schema` to be `1`. `test`, `add`, `edit`, `remove`, `adopt`, `export`, `tunnel add`, `tunnel edit` and `tunnel remove` have no `--json`.
- Never run bare `portico` (the TUI), or `portico connect` or `portico shell` without `-n`: they are interactive.
- `portico show` and `portico identities` ask the SSH agent for its keys, which can pop up an unlock prompt (1Password). Run them for a host you need, not for every host.

## Quick reference

| Task | Command |
|---|---|
| List hosts | `portico hosts --json` |
| One host's settings and keys | `portico show <alias> --json` |
| Run a command on a host | `ssh -o BatchMode=yes <alias> '<command>'` |
| Check that login works | `portico test <alias>` (exit status 0 when it does) |
| Open a shell for the user, in a new window | `portico connect <alias> -n` |
| List containers | `portico containers --on <alias> --backend docker --json`, once per backend (`docker`, `podman`, `proxmox`) |
| Open a container shell for the user | `portico shell <container> --on <alias> -n` |
| Forward a port, one-off | `portico forward --on <alias> --port <remote> --json` |
| Forward a container's port | `portico forward <container> --on <alias> --port <inside> --json` |
| List tunnels and forwards | `portico tunnels --json` |
| Save a tunnel | `portico tunnel add <name> --on <alias> -L 5432:localhost:5432` (or `-R`, `-D`, or `--container <ref> --port <inside>`) |
| Start, stop | `portico tunnel start <name> --json`, `portico tunnel stop <name> --json` |
| Add a host | `portico add <alias> -H <hostname> [-u user] [-p port] [-i identity] [-J jump]` |
| Change a host | `portico edit <alias> -p 2222`; clear a field with `-U user\|port\|identity\|jump` |
| Remove a host or tunnel | `portico remove <alias> -f`, `portico tunnel remove <name> -f` |

Leave out `--on <alias>` in `containers` and `shell` for this machine.

## Before you change anything on a host

Apply your own permission rules to the remote command, not to the `ssh` in front of it: `ssh prod 'rm -rf /srv/app'` is an `rm -rf`. Being allowed to run `ssh` is not approval for what runs through it.

- Commands that only read (logs, status, listings) need no extra approval beyond your own rules.
- For any other command, show the user the host and the exact command, and wait for their yes before you run it. This includes commands inside containers and writes through a forwarded port. If you can't tell whether a command only reads, ask.

## Run a command in a container

1. `portico containers --on prod --backend docker --json`, and match `.containers[]` on `project` and `service`, or on `name`.
2. Run it with the matched `name`:

```sh
ssh -o BatchMode=yes prod 'docker exec shop-api-1 npm run migrate'
```

With `--json` and no `--backend`, only the **first** installed backend is listed. When the host may have several, call once each for `docker`, `podman` and `proxmox`; an error with `.error.problem` `not-installed` means that one is absent.

Use the matching tool: `podman exec <name> …`, or `pct exec <id> -- …` for Proxmox. When the listing's `.via` is `sudo`, prefix `sudo -n`; when it is `sg`, run `sg docker -c '…'`.

## Reach a remote port

```sh
doc=$(portico forward --on prod --port 5432 --json) || echo "$doc" | jq .error
port=$(echo "$doc" | jq -r .tunnel.forward.bind_port)   # not always 5432
name=$(echo "$doc" | jq -r .tunnel.name)                # e.g. _prod-5432
# … use 127.0.0.1:$port …
portico tunnel stop "$name" --json
```

`--port` is the port on the host's own loopback. The forward runs in the background and outlives the command and your session, so stop the ones you started when you are done and leave the others alone. If the user wants to keep one, `portico tunnel save "$name" --name db`. Without `--port`, the error lists suggested ports. `portico forward <container>` without `--on` starts nothing: it prints where a container on this machine is already reachable.

## When login fails

- **Unknown host key:** `portico test` prints the fingerprint and trusts nothing. Show it to the user and ask them to check it against the server's console or provider. Only after they confirm, run `portico test <alias> --accept-host-key <fingerprint>`. The fingerprint `portico test` printed is not confirmation by itself.
- **Changed host key:** report it. Do not remove lines from `known_hosts` to get past it.
- **Other failures:** follow the `next:` line. `--raw` adds ssh's own output. Portico never prompts for a passphrase here, so a locked key must be loaded by the user (`ssh-add`).

## Managed and external hosts

`portico edit` and `portico remove` only work on hosts whose `ownership` in `portico hosts --json` is `managed`. An `external` host lives in the user's own file (`source`). To change one, ask the user to choose:

- `portico adopt <alias> --yes` moves the block into Portico, then `portico edit` works. This rewrites their `~/.ssh/config`.
- Edit the block in `source` directly.

Never edit `~/.ssh/portico/config` or `~/.ssh/portico/tunnels` by hand: Portico validates its own changes with OpenSSH. A running tunnel must be stopped before it is edited or removed.
