---
title: Desktop integration
description: Install the Quickshell panel on Linux, the menu bar app on macOS or the tray app on Windows, and see what each one does.
order: 8
---

Portico has a small companion for each desktop: a Quickshell panel on Linux, a menu bar app on macOS and a tray app on Windows. They connect to hosts in a new terminal, open container shells, and start or stop tunnels. You add and edit hosts and tunnels in the TUI or the CLI.

```sh
portico desktop install
```

The command shows its whole plan first: every file and link it creates or edits, and every command it runs. Then it asks about each part. The TUI's settings (`,`) offer the same.

```sh
portico desktop status
portico desktop uninstall
```

`status` shows what is installed. `uninstall` removes what `install` created, after a preview.

## Linux

`install` asks about three parts.

**The panel** is built into the `portico` binary and written to `~/.local/share/portico/panel`. On Omarchy it is linked as a plugin and shows as a bar icon. With plain Quickshell it is linked as `~/.config/quickshell/portico` and started with `qs -c portico -n -d`. Portico finds out which you have; `--omarchy` or `--quickshell` decides it yourself.

**A launcher entry** opens the TUI from your application launcher.

**A keybinding** toggles the panel, `SUPER + ALT + P` unless you choose another. Portico checks that the combination is free, shows the exact line and file, and keeps a backup. It knows Hyprland and Sway. With another compositor it prints the command to bind and changes nothing.

```sh
portico desktop install --bind "SUPER + P"
portico desktop install --no-bind --no-launcher
```

`--yes` accepts every proposal. A combination that is taken is still refused.

### Use the panel

Type to filter tunnels, hosts and the containers already listed.

| Key | Action |
|---|---|
| `↑` / `↓` | Move |
| `Enter` | Connect, open the shell, or start or stop the tunnel |
| `→` / `←` | Show or hide a host's containers |
| `F5` | List again |
| `Esc` | Close |

The panel runs `portico` when it opens and reads the tunnels again every 5 seconds while it stays open. Nothing runs while it is closed.

### Keep it up to date

When you update Portico, the next `portico` command rewrites the panel's files to match. Plain Quickshell loads them the next time it starts the panel, or right away with `portico desktop install`.

### If the panel can't find Portico

It looks at `$PORTICO_BIN`, then `PATH`, then `~/.cargo/bin/portico`. A session started by a compositor often lacks `~/.cargo/bin` on its `PATH`. In Hyprland, set:

```ini
env = PORTICO_BIN,/path/to/portico
```

## macOS and Windows

The menu lists your tunnels, with a checkmark on the ones that run, and your hosts, each with **Open shell** and **Show containers**. **This machine** shows local containers. Click a tunnel to start or stop it. An error shows under its row.

The app runs `portico` when it starts, when you choose **Refresh** and, for the tunnels, when you open the menu. Nothing runs on a timer.

### What the installer does

It downloads the app of Portico's own version from the GitHub release and checks its SHA-256 digest. Then it shows the plan and asks about two parts:

- **The app,** at `~/Applications/Portico Tray.app` on macOS and `%LOCALAPPDATA%\Programs\Portico\portico-tray.exe` on Windows.
- **Starting at login,** with a LaunchAgent on macOS and a `Run` registry value on Windows. `--no-login` leaves it out.

The app is not notarized on macOS and not code-signed on Windows, where SmartScreen may warn the first time.

### Update

When the app and `portico` have different versions, the app shows a banner with an **Update** button. Running `portico desktop install` again does the same.
