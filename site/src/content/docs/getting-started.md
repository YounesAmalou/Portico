---
title: Getting started
description: Install Portico, let it add its one line to your SSH config, and connect to the hosts you already have.
order: 1
---

Portico is a terminal UI and a CLI for the hosts in your OpenSSH configuration. It lists them, connects to them, opens shells in the containers on them and keeps port forwards as named tunnels. OpenSSH makes every connection and has the last word on the configuration.

## What you need

- Linux on x86_64 or aarch64, macOS on Apple silicon or Intel, or Windows 10 1809 or newer on x64 or arm64.
- The OpenSSH client (`ssh`). macOS and current Windows installs include it.

Some features need more:

| For | You need |
|---|---|
| Container shells | `docker`, `podman`, or `pct` on a Proxmox VE node, on this machine or on the host |
| Connecting in a new terminal window, on Linux | `xdg-terminal-exec` |
| The desktop panel, on Linux | Quickshell 0.3 or newer, and `setsid` |

## Install

With Rust 1.88 or newer, build the published crate. It is called `portico-ssh` and installs the `portico` command:

```sh
cargo install portico-ssh
```

Without Rust, take a file of the latest [release](https://github.com/YounesAmalou/Portico/releases/latest): packages for x86_64 and aarch64, static Linux binaries, macOS binaries and Windows zips. The [install section](/#install) of the front page picks the one for your system and gives you the commands to copy.

Or build a checkout:

```sh
git clone https://github.com/YounesAmalou/Portico
cd Portico
cargo install --path .
```

There are no Homebrew, winget or AUR packages yet.

### Verify a download

`SHA256SUMS` lists the checksum of every file of the release:

```sh
sha256sum --check --ignore-missing SHA256SUMS
```

Every file also has a build provenance attestation, signed by the release workflow through GitHub. Check one with the [GitHub CLI](https://cli.github.com/); there is no key to import:

```sh
gh attestation verify portico-vX.Y.Z-x86_64-unknown-linux-musl.tar.gz --repo YounesAmalou/Portico
```

Add `--source-ref refs/tags/vX.Y.Z` to require that the file was built from that release's tag. The same command verifies an installed binary, such as `/usr/bin/portico`. Each release also attaches a CycloneDX SBOM per target (`portico-vX.Y.Z-<target>.cdx.json`), and `--predicate-type https://cyclonedx.org/bom` checks its attestation.

## Set it up

```sh
portico init
```

`init` creates `~/.ssh/portico/config`, where Portico keeps the hosts it manages, and adds one line to the top of `~/.ssh/config` so that OpenSSH reads it:

```ssh-config
Include ~/.ssh/portico/config
```

It shows the plan first and asks. `--yes` skips the question. Until this is done, the other commands tell you to run it.

## Open it

```sh
portico
```

You see every host of your SSH configuration. The ones from your own files are marked `external` and are read-only until you [adopt them](/docs/adopt-and-export/).

1. Press `/` and type a few letters of a host. They only have to appear in order: `prdb` finds `prod-db`.
2. Press `Enter` to apply the filter, then `Enter` again to connect.
3. Leave the shell with `exit`, and you are back in Portico.

The bottom of the screen shows the keys that work right now, and [TUI keys](/docs/tui-keys/) lists all of them.

## Where Portico writes

| Path | What it holds |
|---|---|
| `~/.ssh/portico/config` | The hosts Portico manages. The previous version stays in `config.bak`. |
| `~/.ssh/portico/tunnels` | Saved tunnels. OpenSSH never reads this file. |
| `~/.config/portico/settings.toml` | [Settings](/docs/settings/), only once you change one |
| `~/.ssh/config` | One `Include` line from `init`, and the hosts you move with `adopt` or `export` |

Trusting a host key during a [connection test](/docs/hosts/#test-a-login) adds it to your `known_hosts`, as `ssh` would. On Windows, `~` is your user profile and the settings are in `%APPDATA%\portico\settings.toml`.

Every update of the managed config is checked by OpenSSH before it takes effect. If OpenSSH rejects it, the file stays as it was and Portico says which field is wrong.

## What it leaves out

Portico has no container logs or lifecycle commands, never starts a tunnel by itself, generates no keys and loads none into an agent. It runs no daemon.
