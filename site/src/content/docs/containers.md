---
title: Containers
description: List running Docker, Podman and Proxmox VE containers on this machine or an SSH host, and open a shell in one.
order: 4
---

Portico lists the running containers of a machine and opens a shell in the one you pick. Nothing has to be installed on the host or in the container.

## List

```sh
portico containers
portico containers --on web-01
```

Without `--on` it lists this machine. Containers are grouped by Compose project, and the rest come under "Other". Every backend installed on the target is listed: Docker, Podman and Proxmox VE. `--backend docker`, `--backend podman` or `--backend proxmox` limits it to one, and can be repeated.

If one backend fails, Portico reports it, lists the others and exits with status 1.

In the TUI each backend has its own tab. Press `c` on a host to see its containers, `h` to pick another host and `L` to come back to this machine.

## Open a shell

```sh
portico shell shop/web --on web-01
portico shell shop/api#2 --on web-01 -u root
portico shell 3f9a1c -n
```

You get bash when the container has it, and sh otherwise. The shell runs as the image's default user unless `-u` names another, and `-n` opens it in a new terminal window. Leave the container out to choose from a list.

You can name a container by:

- its name, such as `shop-api-1`;
- `project/service`, such as `shop/web`; when several replicas run, add the number, as in `shop/api#2`;
- a Compose service name, such as `api`;
- at least 4 characters of its ID.

A name that matches nothing, or more than one container, is an error that lists the candidates. When two backends have the same name, add `--backend`.

## How a host is reached

Listing runs `ssh` with your configuration. The CLI lets ssh ask for a password. The TUI never does, so there the host has to be reachable with an agent, a key without a passphrase or an open connection.

## Docker permissions

When Docker refuses, Portico says why and offers the fix where it has one. It shows the full command first, and `sudo` asks for your password in your own terminal.

- **You are not in the `docker` group.** It offers to add you and give the group the socket. Members of that group can act as root on the machine.
- **The daemon is not running.** It offers `sudo systemctl start docker` where `systemctl` exists.
- **You were added to the group after you logged in.** It runs docker through `sg docker`, so you don't have to log in again. Other shells need `newgrp docker` or a new login.

Decline, and it prints how to do it yourself.

## Podman

Portico runs `podman` as the user you log in with, so it lists that user's own rootless containers, or root's when you connect as root. An empty list for another user says so.

## Proxmox VE

On a Proxmox VE node, Portico lists the running LXC containers. Open a shell by ID or by name:

```sh
portico containers --on pve
portico shell 101 --on pve
```

`pct` needs root. Portico runs it directly when you connect as root, and through `sudo -n` otherwise, which never asks for a password. If neither works, it tells you how to give access: connect as root, or allow passwordless sudo for `/usr/sbin/pct`.

The shell runs as root inside the container, so `-u` is refused there. Stopped containers are not listed.

## On Windows

Container shells work with Docker Desktop in Linux containers mode and with Podman Desktop. Windows containers are not supported. If Docker Engine runs inside a WSL distribution without Docker Desktop, run Portico inside that distribution.

## Reach a container's port

`f` in the TUI, or `portico forward`, brings a container's port to your machine. See [Tunnels and forwards](/docs/tunnels/#forward-a-containers-port).
