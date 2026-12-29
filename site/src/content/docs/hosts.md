---
title: Hosts
description: List, inspect, add, edit, test and connect to OpenSSH hosts with Portico, from the TUI or the command line.
order: 2
---

Portico shows two kinds of hosts in one list. **Managed** hosts live in `~/.ssh/portico/config` and Portico can edit them. **External** hosts come from your own SSH configuration: you can inspect, test and connect to them, and they stay read-only until you [adopt](/docs/adopt-and-export/) them.

Both are ordinary OpenSSH hosts, so `ssh <alias>` works for every one.

## List and inspect

```sh
portico hosts
portico show prod-db
```

`hosts` prints each alias, whether it is managed or external, and the file it comes from. `show` prints the effective configuration as `ssh -G` reports it, then the host's [identities](/docs/identities/).

## Connect

```sh
portico connect prod-db
portico connect prod-db --new-terminal
```

Portico runs `ssh` and steps aside: you see ssh's own output, and the exit status is ssh's. When a connection fails for a reason Portico recognises, an explanation follows ssh's message.

### In a new terminal window

`-n` opens the connection in a new window and returns at once.

- **Linux:** through `xdg-terminal-exec`, which opens the terminal your desktop prefers.
- **macOS:** in the terminal Portico runs in, or else in Terminal. Set `PORTICO_TERMINAL` to `Terminal`, `iTerm2`, `Ghostty`, `WezTerm`, `kitty` or `Alacritty` to choose.
- **Windows:** in Windows Terminal, or in a console window when it is not installed. Set `PORTICO_TERMINAL=cmd` to always get a console window.

On macOS and Windows, `PORTICO_TERMINAL` can also be the path of a program that takes the command as its arguments.

## Leave out the name

`show`, `connect` and `test` without an alias ask for it, and so do `edit` and `remove` for managed hosts:

```sh
portico connect
```

Type to narrow the list. The letters only need to appear in order, case and accents are ignored, and a space starts another word that must match too. `↑` and `↓` move, `Enter` picks, `Esc` cancels with exit status 130. A single match is offered, never chosen for you.

Commands that take `--on` work the same way when you leave out its alias. `--on` takes the next word as the alias, so name a container before it: `portico shell web --on`.

Without a terminal, or with the output redirected, every command needs its alias.

## Add a host

```sh
portico add dev-vps \
  --hostname dev.example.com \
  --user deploy \
  --port 2222 \
  --identity ~/.ssh/id_ed25519_dev \
  --jump bastion
```

Only `--hostname` is required. In the TUI, press `a` for a form with the same fields.

| Field | Option |
|---|---|
| Hostname or address | `-H`, `--hostname` |
| User | `-u`, `--user` |
| Port | `-p`, `--port` |
| Identity file | `-i`, `--identity` |
| Jump host | `-J`, `--jump` |

A jump host is `[user@]host[:port]` or an alias you already have. Separate several hops with commas and no spaces.

## Edit, rename, remove

`edit` changes the fields you name and leaves the rest:

```sh
portico edit dev-vps --hostname new-dev.example.com
portico edit dev-vps --alias development
```

Clear optional fields with `--unset` (`-U`), which takes `user`, `port`, `identity` or `jump` and can be repeated:

```sh
portico edit development -U jump -U port
```

`remove` asks first. Scripts have to pass `--force` (`-f`):

```sh
portico remove development
```

## Test a login

```sh
portico test prod-db
```

A test passes when OpenSSH completes authentication. It opens no shell and runs no command, so it also passes for hosts that only allow port forwarding. Portico never runs one by itself. In the TUI, press `t`.

A pass prints one line, with how it got in, and exits 0:

```text
prod-db: authenticated as deploy@203.0.113.5:22 (publickey)
```

A failure exits 1 and says what went wrong: the user, the keys that were offered, the jump host, and what to do next. `--raw` adds ssh's own output.

A test never asks for a password or passphrase. A key with a passphrase has to be in an agent; if it is not, the test says so.

### Trust a new host key

The first test of a host usually finds an unknown host key. In a terminal, Portico shows its fingerprint and asks before trusting it. In a script, pass the fingerprint you expect, and the key is trusted only if it matches exactly:

```sh
portico test prod-db --accept-host-key SHA256:...
```

A host key that has **changed** is never offered for trust.
