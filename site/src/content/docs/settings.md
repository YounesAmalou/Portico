---
title: Settings
description: Hide the TUI tabs you don't use, manage remembered container users, and edit Portico's settings file by hand.
order: 7
---

Press `,` in the TUI to open the settings. You can hide the Tunnels, Docker, Podman and Proxmox tabs, and install or remove the [desktop integration](/docs/desktop/). `↑` and `↓` move, `Space` or `Enter` changes a setting, `Esc` closes.

A hidden tab is gone from the TUI, the desktop panel and the tray app, and none of them runs its tool any more. The CLI is not affected: `portico containers` still uses every backend.

## From the command line

```sh
portico settings
portico settings set tabs.podman off
```

The keys are `tabs.tunnels`, `tabs.docker`, `tabs.podman` and `tabs.proxmox`. The value is `on` or `off`; `true`, `false`, `yes` and `no` work too.

## The file

Settings live in `~/.config/portico/settings.toml`, or under `$XDG_CONFIG_HOME` when that is set. On Windows it is `%APPDATA%\portico\settings.toml`. Without the file, every tab is shown.

```toml
# Portico's settings. Edit by hand or with portico settings.
[tabs]
podman = false
proxmox = false
```

Portico keeps your comments, their order and any keys it doesn't know. A file it can't read is reported with its line and never overwritten.

## Remembered container users

In a container tab, `u` sets the user for shells in the selected container. Portico remembers it when you open the shell, and forgets it when you open one with the user left blank.

The user is remembered for the machine, the backend and the Compose `project/service`, or the container's name outside Compose. It survives a redeploy.

```toml
[users.local.docker]
"shop/api" = "deploy"

[users.host.web-01.podman]
"worker" = "app"
```

`portico settings` lists them, and `forget` removes one. Without `--on` it means this machine, and `--backend` defaults to Docker:

```sh
portico settings forget shop/api
portico settings forget --on web-01 --backend podman worker
```

`portico shell` doesn't use remembered users. It runs as the image's user unless you pass `-u`.
