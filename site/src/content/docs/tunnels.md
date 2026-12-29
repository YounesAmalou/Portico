---
title: Tunnels and forwards
description: Forward a remote port to 127.0.0.1 in one step, save forwards as named tunnels, and follow containers across redeploys.
order: 5
---

A **forward** brings a remote port to your machine right now. A **tunnel** is a forward you have given a name, so you can start and stop it again. Both are ordinary `ssh` processes: they keep running after you quit Portico or close the terminal.

## Forward a port now

```sh
portico forward --on prod-db --port 5432
```

`127.0.0.1:5432` on your machine now reaches port 5432 on `prod-db`:

```text
Forwarding 127.0.0.1:5432 → prod-db:5432 (temporary forward _prod-db-5432).
Stop it with `portico tunnel stop _prod-db-5432`, keep it with `portico tunnel save _prod-db-5432`.
```

Leave out `--port` and Portico suggests the ports the host listens on. The local port is the same number when it is free, otherwise the next free one above it; a port that needs privileges gets 8000 added. `--local` sets it yourself. In the TUI, press `f` on a host or a container.

A forward made this way is temporary. When you stop it, it is gone.

## Keep it as a tunnel

```sh
portico tunnel save _prod-db-5432 --name db
```

A running forward restarts under its new name, so its connections drop once. In the TUI, press `w` in the Tunnels tab.

You can also write a tunnel from scratch, in ssh's own syntax:

```sh
portico tunnel add db --on prod-db -L 127.0.0.1:5432:localhost:5432
portico tunnel add socks --on bastion -D 1080
portico tunnel add preview --on staging -R 8080:localhost:3000
```

| Option | Forward |
|---|---|
| `-L` | Local: a port here reaches an address over there |
| `-D` | Dynamic: a SOCKS proxy here |
| `-R` | Remote: a port over there reaches an address here |

## Start, stop, check

```sh
portico tunnel start db
portico tunnels
portico tunnel stop db
portico tunnel stop --all
```

`portico tunnels` shows one of four states:

| State | Meaning |
|---|---|
| `stopped` | Not running |
| `running` | Running, with its process ID and start time |
| `failed` | It ended, with the reason |
| `port-in-use` | A local port it needs is taken, and by which tunnel when it is one of yours |

Starting a tunnel that runs, or stopping one that doesn't, succeeds, so scripts can call either without checking. Two tunnels may share a port, for a staging and a production database say, but only one of them can run at a time.

`portico tunnel show db` prints the exact ssh command, the status and, after a failure, the end of ssh's log.

### What a start checks

Before it runs ssh, Portico checks that the host is known, that OpenSSH accepts the forward and that every local address is free. Then it waits until ssh has set up every forward or failed.

It never asks for a password: a key with a passphrase has to be in an agent, and a new host key has to be trusted first with `portico test <alias>`. Nothing starts a tunnel by itself, at boot or after it drops.

### Change or remove one

```sh
portico tunnel edit db -L 127.0.0.1:5433:localhost:5432
portico tunnel remove db
```

Stop the tunnel first; a running one can't be edited or removed.

## Forward a container's port

```sh
portico forward shop/api --on web-01 --port 80 --local 8080
```

A published port is reached through the host. A port that isn't published is reached at the container's current address.

To keep one, save the forward or name the container in a tunnel:

```sh
portico tunnel add api --on web-01 --container shop/api --port 80 --local 8080
portico tunnel add pg --on pve --container 101 --backend proxmox --port 5432
```

The tunnel keeps the container's name, and its address is looked up at every start. After a redeploy or a `docker compose up`, start it again and it finds the new container. A running tunnel keeps the address it started with.

With several replicas, `shop/api` is the lowest-numbered one that runs, and `shop/api#2` pins the second. A container whose name changes with every deploy can't be followed: give it a Compose service or a fixed name.

To turn a container tunnel back into one to an address, use `portico tunnel edit api --address localhost`.

A container on this machine needs no forward, so `portico forward` without `--on` prints where its ports are already reachable.

### When a container can't be reached

- **The app listens on `127.0.0.1` inside its container.** Nothing answers at the container's address. Make the app listen on every address.
- **The host has no route to the container's network,** as with rootless Podman, Docker Desktop or a macvlan network. Publish the port, or attach the container to a network the host routes.

If nothing listens on the port yet, the forward starts with a warning and works once the app does. Checking this takes a second connection to the host, so a key that needs a touch asks twice.

## Where tunnels are kept

Saved tunnels are in `~/.ssh/portico/tunnels`, a text file OpenSSH never reads, with the previous version in `tunnels.bak`. Each running tunnel has a small record and ssh's log in `$XDG_RUNTIME_DIR/portico/tunnels/`, or in `~/.ssh/portico/run/tunnels/` where there is no runtime directory, as on macOS and Windows.

`stop` signals only the process Portico started. It recognises it by process ID, start time, boot and command line, so a reused ID is never signalled.
