---
title: TUI keys
description: Every key of Portico's terminal interface, tab by tab, with what it does in lists, filters, forms and prompts.
order: 11
---

The bottom of the screen always shows the keys that work right now. This page has all of them.

## Everywhere

| Key | Action |
|---|---|
| `1` to `5` | Show the tab with that number |
| `Tab` / `Shift+Tab` | Next or previous tab |
| `T` | Tunnels |
| `c` | The container tab shown last; on Hosts, for the selected host |
| `r` / `F5` | Refresh this tab |
| `,` | [Settings](/docs/settings/) |
| `q` | Quit. Running tunnels keep running. |

These work while you browse a list. In a filter or a form, digits are typed and `Tab` moves between fields. Each tab keeps its selection, filter and open form while you look at another one.

## Hosts

| Key | Action |
|---|---|
| `↑` / `↓` | Move |
| `/` | Filter |
| `Enter` | Connect in this terminal |
| `n` or `Ctrl+Enter` | Connect in a new terminal |
| `t` | [Test the login](/docs/hosts/#test-a-login) |
| `f` | [Forward a port](/docs/tunnels/#forward-a-port-now) |
| `c` | Show the host's containers |
| `a` | Add a host |
| `e` | Edit the selected managed host |
| `x` | Remove the selected managed host |
| `m` | [Adopt or export](/docs/adopt-and-export/) the selected host, after a preview |
| `o` | Show or fold ssh's output of the last test or connection |
| `Esc` | Cancel a running test, or clear the filter |

`Ctrl+Enter` needs a terminal that reports modified keys, such as kitty, WezTerm, Ghostty or foot. `n` works everywhere.

The list follows your files: when `~/.ssh/config` or a file it includes changes on disk, Portico reads it again within about a second.

## Tunnels

| Key | Action |
|---|---|
| `↑` / `↓` or `j` / `k` | Move |
| `/` | Filter by name, host or forward |
| `s` | Start the tunnel, or stop it |
| `a` | Add a tunnel |
| `e` | Edit it, while it is stopped |
| `x` | Remove it, while it is stopped |
| `w` | Save a temporary forward as a tunnel |
| `y` | Copy its local address |
| `b` | Open its local address in the browser |
| `o` | Show the whole log of a failed tunnel |
| `Esc` | Cancel a start, or clear the filter |

Stopping or removing a temporary forward asks first, because it is gone afterwards. `y` copies through the terminal (OSC 52), so it also works over ssh.

## Docker, Podman and Proxmox

| Key | Action |
|---|---|
| `↑` / `↓` or `j` / `k` | Move |
| `/` | Filter by name, project, service or image |
| `Enter` | Open a shell in this terminal |
| `n` | Open a shell in a new terminal |
| `f` | Forward a port; on this machine, show where its ports are reachable |
| `u` | Set the user for this container's shells |
| `h` | Pick another host |
| `L` | Back to this machine |
| `g` / `s` | Join the docker group, or start docker, when the error offers it |
| `Esc` | Cancel a listing, or clear the filter |

## Filters

Type to narrow the list. `Enter` keeps the filter and goes back to the list, `Esc` drops what you typed.

The letters only have to appear in order, and case and accents don't count: `prdb` finds `prod-db`.

## Forms

| Key | Action |
|---|---|
| `Tab` / `Shift+Tab` | Next or previous field |
| `Enter` | Save |
| `Esc` | Cancel |
| `Ctrl+T` | Test the values you typed (host form) |
| `Ctrl+O` | Show or fold ssh's output of that test (host form) |
| `Ctrl+Space` | Open the suggestions |
| `Space` or `←` / `→` | Change the kind or the backend (tunnel form) |

Jump host, identity file and tunnel host suggest what you already have while you type. `↑` and `↓` choose, `Enter` or `Tab` fills it in, and `Esc` closes the list. An error shows next to its field.

## The adopt and export list

| Key | Action |
|---|---|
| `↑` / `↓` or `j` / `k` | Move |
| `Space` | Mark a host |
| `a` | Mark every host shown, or unmark them |
| `/` | Filter; marks stay on hidden hosts |
| `Enter` | Preview the marked hosts |
| `Esc` | Clear the filter, or close |

Hosts that can't move are dimmed, with the reason.
