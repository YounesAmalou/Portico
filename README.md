# Portico

Portico is a fast, keyboard-first interface for managing OpenSSH hosts on Linux, macOS and Windows. It provides both a terminal UI and a direct CLI while leaving OpenSSH in control of connections and effective configuration.

Portico manages hosts, adopts existing ones from your own SSH configuration, tests connections on demand, shows which identities each host uses and whether they are available, opens shells in Docker and Podman containers and Proxmox VE's LXC containers, and starts and stops saved tunnels. It prints JSON for scripts, and a Quickshell desktop panel (also an Omarchy plugin) on Linux, a menu bar app on macOS and a tray app on Windows connect to hosts and start and stop tunnels from the desktop. Further work is on the [roadmap](ROADMAP.md).

## What Portico does

- Lists Portico-managed and existing OpenSSH hosts in one inventory.
- Adds, edits, inspects, renames, and removes managed hosts.
- Shows the effective configuration reported by `ssh -G`.
- Connects in the current terminal or in a new terminal window (`xdg-terminal-exec` on Linux; Terminal, iTerm2, Ghostty, WezTerm, kitty or Alacritty on macOS; Windows Terminal on Windows).
- Adopts hosts from your own SSH configuration into Portico, and exports them back, with a preview first.
- Tests on demand whether a host's login works, without opening a shell.
- Shows which identities each host offers (key files, agent keys, including 1Password's SSH agent) and whether each is available, without ever reading a private key.
- Lists the running Docker and Podman containers on this machine or a host, grouped by Compose project, and a Proxmox VE node's LXC containers, and opens a shell in one.
- Saves port forwards as named tunnels, to an address or to a container whose address is looked up at every start, and starts or stops them on demand, as ordinary `ssh` processes that keep running after Portico exits.
- Forwards a port of a host, container or Proxmox CT to `127.0.0.1` in one step, suggesting the ports it listens on, as a temporary forward you can keep as a tunnel.
- Prints one versioned JSON document per command for scripts and desktop panels.
- Comes with a desktop panel for Quickshell and Omarchy (Linux), a menu bar app (macOS) and a tray app (Windows) to open hosts and container shells in a new terminal and to start and stop tunnels.
- Provides a TUI with Hosts and Tunnels tabs and a tab per container backend (Docker, Podman, Proxmox) when run without a subcommand.
- Supports normal terminal paste into filters and host fields.
- Preserves existing SSH configuration and treats externally configured hosts as read-only until you adopt them.

Portico owns only `~/.ssh/portico/config` and, for saved tunnels, `~/.ssh/portico/tunnels`, which OpenSSH never reads. On Linux, `portico desktop install` adds, only with your confirmation, the desktop panel's directory `~/.local/share/portico/panel` (which any `portico` command keeps in step with the binary), links to it in your desktop shell's configuration, a launcher entry and icon under `~/.local/share` marked as Portico's, and one keybinding line between marker comments; `portico desktop uninstall` removes exactly those. On macOS and Windows it downloads the tray app and sets it up to start at login, as [Desktop integration](#desktop-integration) describes. Besides `init`'s one-line `Include`, `adopt` and `export` are the only operations that change your own SSH configuration files, and each shows a preview and asks for confirmation first (unless `--yes`). Trusting a host key in the connection test appends it to your `known_hosts` file. Initialization adds an `Include ~/.ssh/portico/config` line to `~/.ssh/config` when needed and previews the change before applying it. Managed updates are validated with OpenSSH before activation and keep the previous valid fragment at `~/.ssh/portico/config.bak`. Each update probes only the added or changed aliases, so its cost does not grow with the number of managed hosts. Host values are validated up front: hostnames and users are single values, identity files may contain inner spaces but not blank or padded values, and ProxyJump values contain no whitespace (OpenSSH validates their destinations).

Private keys remain where they already live. Portico stores identity-file references but never reads, copies, or takes ownership of private-key contents. To show identities it only checks that key files exist, reads public key files with `ssh-keygen -l`, and asks agents for their public key list with `ssh-add -l`; it never generates keys, loads them into an agent, or asks an agent to sign.

## Requirements

- Linux on x86_64 or aarch64 (verified on Arch Linux), macOS on Apple silicon or Intel, or Windows 10 1809 or newer on x64 or arm64
- OpenSSH client tools (`ssh`); on Windows, the OpenSSH Client optional feature, which current Windows installs include
- `xdg-terminal-exec` for the new-terminal option only, on Linux
- Only for container shells, on this machine or on the host: `docker`, `podman`, or `pct` on a Proxmox VE node, run as root or through passwordless `sudo`
- Quickshell 0.3 or newer and `setsid` (util-linux), only for the [desktop panel](#linux) (Linux only)
- Rust 1.88 or newer, only when building from source
- Python 3 and `stty`, only to run the complete pseudo-terminal integration test on Linux and macOS

## Install

### Arch Linux

Download `portico-X.Y.Z-1-x86_64.pkg.tar.zst` from the [latest release](https://github.com/YounesAmalou/Portico/releases/latest) and install it:

```sh
sudo pacman -U portico-X.Y.Z-1-x86_64.pkg.tar.zst
```

Portico is not on the AUR yet, because the AUR is not accepting new accounts at the moment. Once it is there, `yay -S portico` will install it, built from the tagged source.

### macOS

Download `portico-vX.Y.Z-aarch64-apple-darwin.tar.gz` (Apple silicon) or `portico-vX.Y.Z-x86_64-apple-darwin.tar.gz` (Intel) from the [latest release](https://github.com/YounesAmalou/Portico/releases/latest) and install it:

```sh
tar -xzf portico-vX.Y.Z-aarch64-apple-darwin.tar.gz
sudo mkdir -p /usr/local/bin
sudo install -m 755 portico-vX.Y.Z-aarch64-apple-darwin/portico /usr/local/bin/portico
```

or build it with Rust: [`cargo install portico-ssh`](#cargo). macOS ships the OpenSSH client Portico needs. The release's binary is not notarized, so a copy downloaded with a browser must have its quarantine removed (`xattr -d com.apple.quarantine portico`) before macOS runs it.

Portico is not on Homebrew yet. Once its tap is published, `brew install younesamalou/tap/portico` will install the same binary.

### Windows

Download `portico-vX.Y.Z-x86_64-pc-windows-msvc.zip` (x64) or `portico-vX.Y.Z-aarch64-pc-windows-msvc.zip` (arm64) from the [latest release](https://github.com/YounesAmalou/Portico/releases/latest) and unpack it in PowerShell:

```powershell
Expand-Archive portico-vX.Y.Z-x86_64-pc-windows-msvc.zip "$env:LOCALAPPDATA\Programs\Portico"
```

then add that folder to your `PATH`; or build it with Rust: [`cargo install portico-ssh`](#cargo). Windows already ships the OpenSSH client Portico needs. The release's binary is not code-signed, so Windows SmartScreen may warn about a copy downloaded with a browser.

Portico is not on winget yet. Once the package is accepted there, `winget install YounesAmalou.Portico` will install the same binary and put it on your `PATH`.

On Windows:

- Container shells work with Docker Desktop in its Linux containers mode, and with Podman Desktop. Windows containers mode is not supported, and neither is Docker Engine installed inside a WSL distribution without Docker Desktop: in that case run Portico inside the distribution, as a Linux program.
- A new terminal window opens in Windows Terminal (`wt`), or in a new console window when it is not installed. `PORTICO_TERMINAL` overrides this: `cmd` for a console window, or the path of a launcher program that takes the command as its arguments.
- Tunnels work with the Windows OpenSSH client, and `portico tunnel stop` ends the tunnel's `ssh` process and the processes it started.
- Portico keeps its files under your user profile: `%USERPROFILE%\.ssh\portico\` for the managed hosts and tunnels, and `%APPDATA%\portico\settings.toml` for settings. Agent keys are listed from the OpenSSH Authentication Agent service.
- The Quickshell panel is Linux only; Windows has the [tray app](#macos-and-windows).

### Release packages and binaries

Every [release](https://github.com/YounesAmalou/Portico/releases/latest) attaches packages for x86_64 and aarch64 (`.deb`, `.rpm`, and for x86_64 an Arch Linux `.pkg.tar.zst`), static tarballs that run on any distribution, macOS tarballs and Windows zips (`portico-vX.Y.Z-x86_64-pc-windows-msvc.zip`, `…-aarch64-pc-windows-msvc.zip`, each holding `portico.exe`). Each needs only the OpenSSH client. Install the package for your distribution with its package manager, for example:

```sh
sudo apt install ./portico_X.Y.Z-1_amd64.deb          # Debian, Ubuntu
sudo dnf install ./portico-X.Y.Z-1.x86_64.rpm         # Fedora, RHEL
sudo pacman -U portico-X.Y.Z-1-x86_64.pkg.tar.zst     # Arch Linux
```

or unpack the tarball (`aarch64-unknown-linux-musl` for 64-bit ARM):

```sh
tar -xzf portico-vX.Y.Z-x86_64-unknown-linux-musl.tar.gz
install -Dm755 portico-vX.Y.Z-x86_64-unknown-linux-musl/portico ~/.local/bin/portico
```

#### Verify a download

`SHA256SUMS` lists the checksum of every file of the release. Every file, `SHA256SUMS` included, has a build provenance attestation signed by the release workflow through GitHub, with no key to import; check one with the [GitHub CLI](https://cli.github.com/):

```sh
sha256sum --check --ignore-missing SHA256SUMS
gh attestation verify portico-vX.Y.Z-x86_64-unknown-linux-musl.tar.gz --repo YounesAmalou/Portico
```

Add `--source-ref refs/tags/vX.Y.Z` to also require that the file was built from that release's tag. The same command verifies an installed binary (`gh attestation verify /usr/bin/portico --repo YounesAmalou/Portico`). The binary's dependencies are listed in a CycloneDX SBOM attached to the release (`portico-vX.Y.Z-<target>.cdx.json`) and attested for the binary, its tarball and its packages; `--predicate-type https://cyclonedx.org/bom` shows that attestation.

### Cargo

The crate is published as `portico-ssh` and installs the `portico` binary:

```sh
cargo install portico-ssh
```

### From source

```sh
git clone https://github.com/YounesAmalou/Portico
cd Portico
cargo install --path .
```

Then run `portico init` to set up, or `portico` to open the TUI.

## Run from the repository

Build and inspect the available commands:

```sh
cargo build
cargo run -- --help
```

Initialize Portico. Without `--yes`, Portico displays the plan and asks before changing SSH configuration:

```sh
cargo run -- init
```

Other commands report that Portico is not initialized and direct you to run `portico init`.

Open the TUI:

```sh
cargo run --
```

Run any CLI command by placing it after `--`:

```sh
cargo run -- hosts
cargo run -- show dev-vps
```

For repeated local use, install the current checkout into Cargo's binary directory:

```sh
cargo install --path .
portico --help
```

Re-run `cargo install --path . --force` after rebuilding a version already installed this way.

## CLI

```text
portico                         Open the TUI
portico init [-y|--yes]         Initialize the managed SSH fragment
portico hosts                   List managed and external hosts
portico show [<alias>]          Show declared and resolved configuration
portico add <alias> -H <host>   Add a managed host
portico edit [<alias>] [options]
                                Change only the supplied fields
portico remove [<alias>] [-f]   Remove a managed host
portico connect [<alias>] [-n]  Connect using OpenSSH
portico test [<alias>] [--raw]  Check that logging in works, without a shell
portico identities              List agents and identity files, and whether each is available
portico settings [set <key> on|off | forget [--on <alias>] [--backend docker|podman] <container>]
                                Show or change the preferences, or forget a remembered container user
portico containers [--on [<alias>]] [--backend docker|podman|proxmox]...
                                List running containers, here or on a host
portico shell [<container>] [--on [<alias>]] [--backend docker|podman|proxmox] [-u <user>] [-n]
                                Open a shell in a container
portico adopt [alias...] [-A|--all] [-y|--yes]   Move external hosts into Portico
portico export [alias...] [-A|--all] [-y|--yes]  Move managed hosts back to ~/.ssh/config
portico forward [<container>] [--on [<alias>]] [--backend docker|podman|proxmox] [--port <remote>] [--local <port>]
                                Forward a port of a host or container to 127.0.0.1
portico tunnels                 List tunnels and temporary forwards, and their status
portico tunnel add <name> --on [<alias>] (-L|-R|-D) <spec>
                                Save a tunnel
portico tunnel add <name> --on [<alias>] --container <ref> [--backend docker|podman|proxmox] --port <inside> [--local <port>]
                                Save a tunnel to a port of a container
portico tunnel edit [<name>] [--name <new>] [--on [<alias>]] [-L|-R|-D <spec>]
                    [--container <ref>] [--backend docker|podman|proxmox] [--port <inside>] [--address <host>]
portico tunnel remove [<name>] [-f]
portico tunnel show [<name>]    Show a tunnel, its command line and its log
portico tunnel start [<name>...]
portico tunnel stop [<name>...] [-A|--all]
portico tunnel save <name> [--name <new>]
                                Keep a temporary forward as a saved tunnel
```

`hosts`, `show`, `identities`, `containers`, `forward`, `tunnels`, `settings`, `tunnel show`, `tunnel start`, `tunnel stop` and `tunnel save` also take `--json` (see [Machine-readable output](#machine-readable-output)).

### Picking a host

Leave out the alias and Portico asks for it in the terminal: `show`, `connect` and `test` offer every host, `edit` and `remove` the managed ones. A bare `--on` does the same for `containers` and `shell`; without `--on` they use this machine. Because `--on` takes the next word as its alias, name a container before a bare `--on` (`portico shell web --on`).

The picker opens under the prompt and ranks hosts as you type: the letters only need to appear in order (`prdb` finds `prod-db`), case and accents are ignored, and spaces separate words that must all match. `↑` / `↓` (or `Ctrl+P` / `Ctrl+N`, `PgUp` / `PgDn`) move, `Enter` picks, and `Esc` or `Ctrl+C` cancels with exit status 130. A single host is still offered, never chosen for you. `portico shell` picks its container the same way, matching the name, Compose project and service, and image.

`portico adopt` and `portico export` without hosts open a checklist with the TUI's keys: `↑` / `↓` / `j` / `k` move, `Space` marks a host, `a` marks every shown host (again to unmark), `/` filters, `Enter` takes the marked hosts, also those the filter hides, and `Esc` clears the filter or cancels.

Without a terminal, or with its output redirected (`portico show > file`), every command needs its alias.

Host fields and their aliases:

| Field | Options |
|---|---|
| Alias when editing | `--alias`, `-a` |
| Hostname | `--hostname`, `-H` |
| Username | `--user`, `-u` |
| Port | `--port`, `-p` |
| Identity file | `--identity`, `-i` |
| ProxyJump host | `--jump`, `-J` |

Add a host:

```sh
portico add dev-vps \
  --hostname dev.example.com \
  --user deploy \
  --port 2222 \
  --identity ~/.ssh/id_ed25519_dev \
  --jump bastion
```

Edit or rename a host:

```sh
portico edit dev-vps --hostname new-dev.example.com
portico edit dev-vps --alias development
```

Clear optional fields with repeatable `--unset`/`-U`. Accepted fields are `user`, `port`, `identity`, and `jump`:

```sh
portico edit development -U jump -U port
```

Setting and unsetting the same field in one command (for example `--user deploy --unset user`) is rejected.

Inspect and connect:

```sh
portico hosts
portico show development
portico connect development
portico connect development --new-terminal
```

New-terminal connections are handed to `xdg-terminal-exec` (on macOS and Windows, see below) in the background, so the CLI returns without waiting for the session and the TUI remains usable. If the launcher fails right away (for example no terminal is available) its exit status is reported; once it has started, Portico can only report that the launch was requested, not whether the SSH session succeeds.

On macOS, a new terminal window opens in the terminal named by `PORTICO_TERMINAL` (`Terminal`, `iTerm2`, `Ghostty`, `WezTerm`, `kitty` or `Alacritty`, or the path of a launcher program that takes the command as its arguments, like `xdg-terminal-exec`), otherwise in the terminal Portico itself runs in, otherwise in Terminal. Terminal and iTerm2 are handed a private, self-deleting `.command` script, so no Automation permission is asked for.

On Windows, a new terminal window opens in Windows Terminal (`wt`), or in a new console window when `wt` is not on your `PATH`. `PORTICO_TERMINAL` can be `cmd` (a console window) or the path of a launcher program that takes the command as its arguments.

Test a connection:

```sh
portico test development
portico test development --accept-host-key SHA256:...
```

A test passes only when OpenSSH completes authentication. It never opens a shell or runs a command, so hosts that only allow port forwarding pass too, and it is never run automatically. It works for managed and external hosts, prints one line on a pass (`development: authenticated as deploy@10.0.0.5:22 (publickey)`, with `via bastion` before the method when the host is reached through a jump host, or `via proxy` through a `ProxyCommand`) and exits 0. A failure exits 1 and prints `development: failed — <what went wrong>` followed by labelled lines such as `user:`, `offered:` (the keys ssh tried), `key:`, `file:`, `line:`, `jump:` and `next:` (what to do about it). `--raw` also prints ssh's own output under `ssh said:`; for a failure Portico does not recognise, that output is always shown. Interrupting a test (`Ctrl+C`) stops its `ssh`, prints `<alias>: cancelled` and exits 130. The test never prompts for a password or passphrase, so a key with a passphrase must be loaded in an agent; if it is not, the test says so and suggests `ssh-add`.

The first time a host is tested its key is usually unknown. In a terminal, Portico shows the key's fingerprint and asks before trusting it. Without a terminal it trusts nothing, prints the fingerprint and fails; `--accept-host-key` trusts the key only if its fingerprint matches the one given exactly, then tests again. A changed host key is never offered for trust.

### Identities

`portico show` ends with the host's identities: the agent it uses (from `IdentityAgent`, or `SSH_AUTH_SOCK`), then each IdentityFile with whether it is available.

```text
Agent: 1Password, ~/.1password/agent.sock, 3 keys
Identity: ~/.ssh/github.pub: in agent (ED25519 SHA256:Zm9vYmFyYmF6cXV4cXV1eGNvcmdlZ3JhdWx0Z2FycGx5 "GitHub")
Identity: ~/.ssh/id_work: missing (no such file)
IdentitiesOnly: yes
```

- **in agent:** the host's agent holds the key, matched by fingerprint through the `.pub` file. This is how a 1Password key shows up: point IdentityFile at its public key (`~/.ssh/github.pub`) and the agent does the rest.
- **key file:** the private key file exists, so ssh can load it (perhaps asking for its passphrase).
- **missing:** neither, with the reason (no such file, or only the public key while the agent does not hold it or cannot be reached).
- **unchecked:** the path uses a token Portico does not expand, such as `%C`.

A host without IdentityFile uses OpenSSH's default key files; only those that exist are listed. Without `IdentitiesOnly yes`, the agent's other keys are offered too, and `show` names them. The agent is asked once per command, with a 3 second limit and no way to prompt: an agent that waits to be unlocked (1Password while locked, say) is reported as not answering.

`portico identities` lists every agent Portico knows of (the one in `SSH_AUTH_SOCK` and those hosts name) with its keys, then every identity file hosts reference or `~/.ssh` holds, with its availability and the hosts that use it. Nothing is written to disk.

### Container shells

```sh
portico containers
portico containers --on dev-vps
portico shell --on dev-vps
portico shell web --on dev-vps
portico shell myapp/api#2 -u root
portico shell 3f9a1c -n
```

`portico containers` lists the running containers on this machine, or on a host with `--on <alias>`, grouped by Compose project with the rest under "Other". It lists with every backend installed there (Docker, Podman, Proxmox VE), each under its name when there are several; `--backend docker|podman|proxmox` uses only one, and repeating it uses only those, in the order given (with `--json`, the first installed of them). A backend that fails is reported and the others are still listed, with exit status 1. `portico shell` opens a shell in one (bash when the container has it, sh otherwise), as the image's default user unless `-u` names another, and `-n` does it in a new terminal. Without a container, `portico shell` asks in the terminal with the picker described under [Picking a host](#picking-a-host). Cancelling exits with 130.

A container is referred to by its name, `project/service` (add `#n` for the n-th replica), a Compose `service` name (`service#n` for a replica, as the listing shows it), or an ID prefix of at least 4 hex characters, and is resolved against a fresh listing. A reference that matches nothing, or several containers, is an error naming the target and listing the candidates. Without `--backend`, `portico shell` looks in every installed backend; a name found in two of them is an error asking for `--backend`.

The CLI stores nothing for this: `portico shell` writes no container list, user or setting, and does not read the remembered users described under [Settings](#settings) either (it uses the image's user unless `-u` names another). The TUI remembers a container's user, as described under [Container tabs](#container-tabs). Listing on a host uses `ssh` with your configuration, once per backend; the CLI lets ssh prompt, the TUI never does (`BatchMode`), so a host that needs a password or passphrase must be reachable through an agent or an open connection.

**Podman.** Portico runs `podman` as the ssh user, so it lists that user's own (rootless) containers, or root's when you connect as root; an empty listing by another user says so. `-u` works as with Docker. A rootless user without subordinate IDs (`/etc/subuid`, `/etc/subgid`) is told how to add them; Portico changes nothing on the host.

**Proxmox VE.** On a Proxmox VE node, Portico lists the running LXC containers with `pct list`, under "Proxmox containers": `portico containers --on pve`, then `portico shell 101 --on pve` by VMID or `portico shell web --on pve` by name. `pct` needs root: Portico runs it directly when the ssh user is root and otherwise through `sudo -n`, which never asks for a password. When neither works it says how to give access (connect as root, or allow passwordless sudo for `/usr/sbin/pct`) and changes nothing on the node. The shell runs as root inside the container (bash, or sh), so `-u` is refused there: run `su` inside it. Stopped containers are not listed, and Portico does not start or stop them.

When Docker fails, Portico explains why and, where it can, offers the fix. The full command is shown first and `sudo` prompts in your terminal; Portico never sees a password. Declining prints the options to do it yourself.

- **Not in the `docker` group:** it offers `sudo` to create the group, add you to it and give the group the socket. Members of the group have root-equivalent access.
- **Daemon not running:** it offers `sudo systemctl start docker`, only when `systemctl` exists on the target.
- **Group added but this session is older:** it runs docker through `sg docker`, so no logout is needed; without `sg`, it asks for a new login. Other shells need `newgrp docker` or a new login.

### When something fails

- **`portico test`** explains the failure as described above: the cause, the facts that matter (user, keys offered, jump host) and a next step. Add `--raw` to see ssh's output too.
- **`portico connect`** shows ssh's own output unchanged and always exits with ssh's exit code, or 128 plus the signal number when a signal ends ssh, as a shell reports it. When ssh exits with 255 for a cause Portico recognises, it adds a blank line and the explanation. A connection opened in a new terminal stays open after such a failure, showing `Press Enter to close`, so the message can be read.
- **Saving** (`add`, `edit`, `init`): when OpenSSH rejects a value, the error names the host and the field (the TUI form focuses that field). When the problem is a line in your own SSH configuration, it names that file and line (`line 12 of ~/.ssh/config`), and nothing is saved until you fix it. `portico test` and `portico connect` explain a configuration OpenSSH rejects the same way, naming the file and line.
- **In the TUI**, the status line shows the short explanation and the details pane shows the facts and next steps for the last test and the last connection. Press `o` to unfold ssh's own output in the details pane and `o` again to fold it; in a form, `Ctrl+O` does the same for the test result. The footer offers the key only when there is output to show.

Remove a managed host. Unknown and external aliases (adopt them first) are rejected before any prompt. Interactive terminals ask for confirmation; scripts must pass `--force`/`-f`:

```sh
portico remove development
portico remove development --force
```

### Tunnels

A tunnel is a saved port forward through a host Portico knows: a local (`-L`), remote (`-R`) or dynamic SOCKS (`-D`) forward of a TCP port, written in ssh's own syntax, or a forward to a port of a container on the host (see [Container tunnels](#container-tunnels)).

```sh
portico tunnel add db --on prod-db -L 127.0.0.1:5432:localhost:5432
portico tunnel add socks --on bastion -D 1080
portico tunnel add preview --on staging -R 8080:localhost:3000
portico tunnel start db
portico tunnels
portico tunnel stop db
```

`portico tunnels` lists each tunnel with its status: `stopped`, `running` (with its PID and start time), `failed` (with the reason) or `port-in-use` (a local port it needs is taken, and by which tunnel when it is one of yours). Two saved tunnels may share a port, for a staging and a production database say; both show a warning, and only one can run at a time. `portico tunnel show` prints the exact ssh command line, the status and, for a failed tunnel, the end of ssh's log.

`start` checks first that the host is known, that OpenSSH accepts the forward, that no running tunnel uses the same port, and that every local address the forward listens on is free (without a bind address that is both `127.0.0.1` and `::1`). It then runs `ssh -f -N -o ExitOnForwardFailure=yes -o BatchMode=yes -o ControlMaster=no -o ControlPath=none …` and waits until ssh has set up every forward, remote ones included, or failed. The started tunnel is an ordinary `ssh` process that keeps running after Portico exits, after the TUI quits and after the terminal closes; nothing starts it again by itself, and nothing starts a tunnel automatically. It never prompts: a key with a passphrase must be in an agent, and a new host key must be trusted first with `portico test <alias>`. Your own ssh configuration applies as for `ssh <alias>`, including forwards the host itself declares.

`stop` signals only the process Portico started: it recognises it by its PID together with its start time, the boot and its command line, so a PID reused by another process is never signalled. `start` and `stop` succeed when the tunnel is already in that state, so scripts can call them directly. A running tunnel cannot be edited or removed; stop it first. Without a name, `show`, `edit`, `remove`, `start` and `stop` pick a tunnel with the picker.

Tunnels are saved in `~/.ssh/portico/tunnels` (with the previous version in `tunnels.bak`), a file OpenSSH never reads. Each started tunnel has a small record and ssh's log in `$XDG_RUNTIME_DIR/portico/tunnels/`, or `~/.ssh/portico/run/tunnels/` without a runtime directory (always, on macOS and Windows); if the record is lost while the tunnel runs, Portico finds the process again.

#### Quick port forwards

To reach a port without writing a tunnel first, press `f` on a host or a container in the TUI, or run `portico forward`. Portico suggests the ports the target listens on (a host's listening ports, a container's published and exposed ports, a Proxmox CT's listening ports), picks the local port (the same number when `127.0.0.1` can take it, otherwise the next free one above it, or above the remote port plus 8000 for a port that needs privileges), and starts an `ssh -L` bound to `127.0.0.1` at once:

```sh
portico forward --on prod --port 5432
portico forward web --on prod --port 80 --local 8080
portico tunnel save _web-80 --name web
```

The forward is temporary: it is named after what it reaches and the remote port (`_prod-5432`, `_web-80`), lives only in the runtime directory, and is listed after the saved tunnels, marked `(temporary)`. Like a saved tunnel it is an ordinary `ssh` process that keeps running after Portico exits, until `portico tunnel stop` ends it, and then it is gone. `portico tunnel save` (or `w` in the Tunnels tab) keeps it as a saved tunnel, by default under its name without the `_`; a running forward is restarted under the new name, so connections through it drop once. A container's published port is reached through the host's published port, on the address it is published on when that is one specific address. A container's port that is not published is reached at the container's current address, looked up again whenever the forward starts, and saving the forward keeps the container rather than its address (see [Container tunnels](#container-tunnels)). Without `--on`, a container on this machine needs no forward, and `portico forward` prints where its ports are already reachable.

#### Container tunnels

A tunnel can name a container instead of an address: a Docker or Podman container or a Proxmox CT on the host, named the way the pickers name it (a Compose `project/service`, a container name or a CT ID), and the port inside it.

```sh
portico tunnel add api --on prod --container shop/api --port 80 --local 8080
portico tunnel add pg --on pve --container 101 --backend proxmox --port 5432
```

Without `--backend`, Portico lists the host with every installed backend, as `portico shell` does, and saves the one that has the container; a container that is not running needs `--backend`. `--local` defaults as for a quick forward. `portico tunnel edit` changes the target with `--container`, `--backend` and `--port`, and `--address <host>` turns it back into a tunnel to an address, keeping its local side and port. In the TUI's tunnel form, fill in the Container field and choose the backend next to it; the tunnel is then a local forward, and its target port is the port inside the container. The tunnels file holds it as one line, `ContainerForward 127.0.0.1:8080 docker shop/api 80`, and `portico tunnel show` shows the target as `shop/api:80 (docker)`.

The address is looked up at every start, never stored: Portico lists the host's containers with the tunnel's backend, finds the container, and reaches its port as a quick forward does (through the published port when there is one, else at the container's current address). A container recreated by a redeploy or `docker compose up`, or a CT with a new DHCP lease, is followed at the next start; nothing watches it in between, so a running tunnel keeps the address it started with. A Compose service with several running replicas is reached at its lowest-numbered one; `shop/api#2` pins one. A container that is not running refuses the start, naming it: `web is not running on prod (docker)`.

Saving a quick forward to a container (`w`, or `portico tunnel save`) saves it by name: its Compose `project/service`, else its container name, or a CT's ID. A plain container whose name changes on every deploy cannot be followed; give it a Compose service or a fixed name.

Two kinds of container cannot be reached, and Portico installs nothing in a container to change that:

- An app that listens only on `127.0.0.1` inside its container answers nothing from the host: nothing listens at the container's address. Make the app listen on every address.
- A container on a network the host cannot route to (rootless Podman, Docker Desktop's VM, a macvlan network) refuses the start. Publish the port, or attach the container to a network the host routes.

Before a container forward starts, Portico checks with ssh that the host can open a connection to the container's address and port. When nothing listens there yet, the forward starts anyway with a warning (`nothing listens on port 80 of web yet (172.18.0.4:80 refused the connection); connections fail until it does …`), so it works once the app starts listening. The start is refused with the reason when nothing answers within a few seconds (`could not forward port 80 of web: 172.18.0.4:80 did not answer; …`), as when a firewall on the host or the container drops the connection, or when the host has no route to the address. While the forward runs, `portico tunnels` and the Tunnels tab warn when connections through it fail, `connections to port 80 of web fail: …` with the reason ssh gave, from the start when nothing listened then. The last connection that ended decides, so the warning clears once one goes through. A container forward's ssh logs each connection to its log for this. Checking the target means each container start connects to the host twice, so a key that needs a touch or an agent that asks for approval prompts twice.

### Machine-readable output

For scripts and desktop panels, `portico hosts`, `show`, `identities`, `containers`, `forward`, `tunnels` and `tunnel show|start|stop|save` print one JSON document on stdout when given `--json`, success or failure, with a `schema` version:

```sh
portico tunnels --json
portico tunnel start db --json
portico containers --on prod-db --json
```

In JSON mode Portico never opens a picker or asks a question (a missing name is an error), never prompts for a password, writes nothing to stderr, and prints nothing the text output does not show: no key material and no credentials. The documents, their fields, the errors and the versioning rules are in [`docs/json-output.md`](docs/json-output.md).

### Coding agents

[`skills/portico/SKILL.md`](skills/portico/SKILL.md) teaches coding agents such as Claude Code, Codex, OpenCode and Copilot CLI to use Portico without a terminal: which commands print JSON, how to run a command on a host or in a container, and how to forward a port and stop it afterwards. From a clone of this repository, copy it to where your agents look for skills:

```sh
mkdir -p ~/.agents/skills ~/.claude/skills
cp -r skills/portico ~/.agents/skills/                       # Codex, OpenCode, Copilot CLI, Pi
ln -s ../../.agents/skills/portico ~/.claude/skills/portico  # Claude Code
```

### Settings

Press `,` in the TUI to open the settings. The overlay lists a checkbox for each tab that can be hidden (Tunnels, Docker, Podman and Proxmox; Hosts is always shown) and the desktop integration. `↑` / `↓` or `j` / `k` move, `Space` or `Enter` toggles a tab or runs an action, and `Esc` or `,` closes it. A hidden tab disappears from the tab bar, and neither the TUI nor the desktop panel runs its tool (`docker`, `podman` or `pct`) while it is hidden. The desktop integration shows what `portico desktop status` reports and offers **Install or update** and, once something is installed, **Uninstall**; each runs the same preview and confirmations as `portico desktop install` and `uninstall`. The desktop panel reads the same settings and hides the same tabs.

The settings live in `~/.config/portico/settings.toml` (under `$XDG_CONFIG_HOME` when set). The file is optional: without it, every tab is shown. It is plain TOML, and you can edit it by hand:

```toml
# Portico's settings. Edit by hand or with portico settings.
[tabs]
podman = false
proxmox = false
```

`portico settings` prints each setting and whether the file exists, `portico settings set tabs.podman off` changes one (`on`, `off`, `true`, `false`, `yes` and `no` are accepted), and `portico settings --json` prints the same for scripts (see [Machine-readable output](#machine-readable-output)). The keys are `tabs.tunnels`, `tabs.docker`, `tabs.podman` and `tabs.proxmox`. A change keeps the file's comments, order and keys Portico does not know, and a symlinked file is written through, so the link stays. A file that cannot be read as settings is reported with its line and is never overwritten.

**Remembered container users.** The `user:` line of a container tab belongs to the selected container: it shows the user remembered for it, or "image default". `u` edits the line for that container. Opening a shell (`Enter` or `n`) saves the user in the settings file, and opening one with a blank user forgets it. Proxmox shells run as root, so nothing is remembered for them. If the file cannot be written, the shell still opens and the status line says the user was not remembered.

A container is remembered by the machine (this machine, or the host alias), the backend, and its Compose `project/service` (replicas share it) or, outside Compose, its name. That way the user survives a redeploy that gives the container a new ID. The users are kept in tables of the same file:

```toml
[users.local.docker]
"shop/api" = "deploy"

[users.host.web1.podman]
"worker" = "app"
```

`portico settings` lists them under "Remembered container users:", and `portico settings forget [--on <alias>] [--backend docker|podman] <container>` removes one (`<container>` as listed, such as `shop/api`; without `--on` it means this machine, and `--backend` defaults to Docker). The alias is not checked against your hosts, so the entries of a host you removed can still be forgotten. `portico settings --json` includes them too.

The settings only choose what the TUI, the desktop panel and the tray app show, and which user the TUI opens container shells as. The CLI is unaffected: `portico containers`, `portico shell` and the other commands work with every backend whatever the file says.

### Adopt and export hosts

`portico adopt` moves a host from your own SSH configuration into Portico, comments included, so you can edit it there; `ssh <alias>` behaves exactly as before. Only a simple block qualifies: a single concrete alias, declared once, using only `HostName`, `User`, `Port`, `IdentityFile` and `ProxyJump`, in a file you own and can write, where OpenSSH reports the same effective configuration after the move. Every other host is listed with the reason it cannot be adopted.

```sh
portico adopt                   # choose in a checklist
portico adopt dev-vps --yes
portico adopt --all
```

Portico shows an exact preview of both files first and, unless you pass `--yes`, asks before changing anything. Without `--yes` it asks in a terminal; scripts must pass `--yes` and name hosts or `--all`. Each file is backed up beside the original for the duration of the move and the backup is deleted once it succeeds; if anything fails, the files are restored. If the configuration changed since the preview, nothing is written and you run the command again.

`portico export` is the way back: it moves managed hosts, comments included, into `~/.ssh/config` below the Portico include and any global options that follow it, with the same preview and options.

Use `portico <command> --help` for the authoritative options for a command.

## Desktop integration

Portico has no desktop program of its own: on each system a small separate program reads Portico's `--json` output and runs `portico`. Linux has a Quickshell panel, macOS a menu bar app and Windows a tray app. `portico desktop install`, `uninstall` and `status` manage whichever your system has, and so does the TUI's settings overlay (`,`).

### Linux

![The desktop panel, with saved tunnels and an expanded host](desktop/quickshell/preview.png)

`desktop/quickshell/` is a small Quickshell panel: the saved tunnels with their status and a Start or Stop button, and the hosts to connect to in a new terminal, each expandable to its running containers to open a shell in. It runs `portico` with `--json` when it opens and lists the tunnels again every 5 seconds while it stays open; nothing runs while it is closed. Containers are listed only when you expand a host (`→`), and the panel never runs `portico show`. It manages nothing: hosts and tunnels are added, edited and removed in the CLI and the TUI. Typing filters tunnels by name or host, hosts by alias, and the containers already listed by name, image or ID (a host whose listed containers match stays visible, showing only those), `↑` / `↓` move, `Enter` connects, opens the shell or starts or stops the tunnel, `←` collapses, `F5` lists again and `Esc` closes.

**Install it with `portico desktop install`.** The panel is built into the `portico` binary, so it needs no checkout. The command shows its whole plan first (every file and link it will create or edit, and every command it will run), then asks about each of three parts:

- **The panel.** Portico writes it to `~/.local/share/portico/panel` (under `$XDG_DATA_HOME` when set) and links it into your desktop shell. On Omarchy (found by `omarchy-shell` and `~/.config/omarchy/plugins`) it links `~/.config/omarchy/plugins/portico`, then runs `omarchy-shell shell rescanPlugins` and `omarchy plugin enable portico`, and the panel appears as a bar icon. With plain Quickshell (`qs` on `PATH`) it links `~/.config/quickshell/portico`, starts it with `qs -c portico -n -d`, and prints the line that starts it with your session. `--omarchy` or `--quickshell` chooses the target yourself.
- **A launcher entry,** so application launchers list Portico (it opens the TUI in a terminal): `~/.local/share/applications/portico.desktop` and an icon. On Omarchy it opens the TUI the way Omarchy's own TUI launchers do (`xdg-terminal-exec --app-id=TUI.tile`), so the window follows Omarchy's TUI rules. Elsewhere, a package that already ships an entry (the AUR package does) makes this unnecessary, and the command says so.
- **A keybinding** that toggles the panel, `SUPER + ALT + P` unless you type another combination (`--bind "<combo>"` proposes one). Portico checks that the combination is free (with `hyprctl binds` on Hyprland, including Omarchy, or in the Sway configuration), shows the exact line and file, keeps a backup, and writes the line between two marker comments: Omarchy's `~/.config/hypr/bindings.lua` gets `o.bind("SUPER + ALT + P", "Portico", "omarchy-shell shell toggle portico")`, other Hyprland setups get `bind = SUPER ALT, P, exec, qs -c portico ipc call portico toggle` (or `hl.bind(…)` in a Lua configuration), and Sway gets a `bindsym` line. With another compositor it prints the command to bind and changes nothing.

`--yes` accepts every proposal without asking (a taken combination is still refused), and `--no-bind`, `--no-launcher` and `--no-panel` leave a part out. `portico desktop status` shows what is installed and the panel's version, and `portico desktop uninstall` removes exactly what `install` created, after a preview; the keybinding file's backups stay.

The panel follows Portico: any `portico` command notices when the installed panel was written by an older version and quietly rewrites Portico's copy (only inside its own directory; a panel from a newer Portico, or a `portico` run from a cargo build directory, leaves it alone), and running `portico desktop install` again repairs or updates everything. On Omarchy, Portico then re-creates the plugin's link so the shell reloads the panel (Omarchy's file watch does not follow the link); if that ever fails, `omarchy-restart-shell` reloads it. A plain Quickshell panel is restarted by `portico desktop install`, and otherwise loads a refreshed panel the next time `qs -c portico` starts. If the panel still finds itself out of step with `portico`, it says so in a banner.

The panel finds `portico` through `$PORTICO_BIN`, then `PATH`, then `~/.cargo/bin/portico`. A session started by the compositor often lacks `~/.cargo/bin` on its `PATH`; in Hyprland, set `env = PORTICO_BIN,/path/to/portico`. The panel needs a Portico with `--json` and says so when the one it finds is older or newer than it reads.

**Manual setup, from a checkout.** The panel's source is `desktop/quickshell/`, and it also runs straight from a checkout, which is handy when changing it. With plain Quickshell, try it, then open it:

```sh
qs -p desktop/quickshell
qs -p desktop/quickshell ipc call portico toggle
```

To keep it, link it as a named configuration, start it with your session, and bind the toggle to a key:

```sh
ln -s "$PWD/desktop/quickshell" ~/.config/quickshell/portico
qs -c portico
qs -c portico ipc call portico toggle
```

On Omarchy, the same directory is an Omarchy plugin with a bar icon and a popup. Link it (a `git pull` then updates it), then enable it:

```sh
ln -s "$PWD/desktop/quickshell" ~/.config/omarchy/plugins/portico
omarchy-shell shell rescanPlugins
omarchy plugin enable portico
```

For a keybinding, bind `omarchy-shell shell toggle portico`. `omarchy plugin add` does not apply, because the plugin is a directory of this repository rather than a repository of its own. To remove it, `omarchy plugin disable portico` and delete the link. `portico desktop install` replaces such a link with its own copy, after saying so.

Connecting runs `portico connect --new-terminal`, so the terminal is the one `xdg-terminal-exec` opens, and a failure is explained there or under the row. Start and stop run in the background (a start can take as long as the host's `ConnectTimeout`) under `setsid`, so a reload of the panel never interrupts one.

### macOS and Windows

`desktop/tray/` is one small Rust program, `portico-tray`: a menu bar app on macOS and a notification area (system tray) app on Windows. Its menu lists, as the Linux panel does:

- the saved tunnels with their state (a checkmark when running); clicking one starts or stops it, and the menu shows an error under it when that fails;
- the hosts, each with **Open shell** (in a new terminal) and **Show containers**, which lists the containers of every tab that is turned on in the settings and opens a shell in one;
- **This machine**, with **Show containers** for the local engines.

It also has **Refresh** and **Quit**, and a banner when its version differs from `portico --version`, whose **Update** button updates the app (see below). It manages nothing: hosts and tunnels are added, edited and removed in the CLI and the TUI. It runs `portico` when it starts, on **Refresh** and, for the tunnels only, when the menu is opened; nothing runs on a timer, and a menu is never replaced while it is open, so new data shows the next time you open it. Containers are listed only when you click **Show containers**.

**Install it with `portico desktop install`.** Unlike the Linux panel, the app is not built into the `portico` binary: the command downloads the app of its own version from the GitHub release with `curl` (`portico-tray-v<version>-<target>.tar.gz` on macOS, `.zip` on Windows), announced with "Downloading ...", before it asks anything. The download must match the SHA-256 digest built into the release's `portico`; a `portico` built from source (`cargo install`) has no such digest, so it checks the file against the release's `SHA256SUMS` instead, and the preview says which. A version with no release stops with a message. It then shows its whole plan (the download's size, where the app goes and what will start at login) and asks about each of two parts, answering `y` or `N` as `portico` does everywhere else:

- **The app.** On macOS, `~/Applications/Portico Tray.app`; on Windows, `%LOCALAPPDATA%\Programs\Portico\portico-tray.exe`. The archive is unpacked with the system's own `tar` (`/usr/bin/tar` on macOS, `%SystemRoot%\System32\tar.exe` on Windows), never one found on `PATH`, and an installed copy is stopped and replaced.
- **Starting at login,** and now. On macOS, a LaunchAgent `~/Library/LaunchAgents/io.github.younesamalou.portico.tray.plist`; on Windows, the value `Portico Tray` under `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`. Both record the path of your `portico`, which a program started at login cannot find through `PATH` itself: the `portico` found on your `PATH` when it is the same file as the one you ran (so a package manager's link survives its upgrades), otherwise the running executable itself. `--no-login` leaves this out.

`--yes` accepts every proposal without asking. `--from <archive>` installs from a local archive in the release layout instead of downloading it, without checking its digest, for a `portico` that has no release such as a checkout (`scripts/build-tray.sh <version> <target> <directory>` makes one). `portico desktop status` shows whether the app is installed, its version (and "out of date" when it differs from `portico`), what the login entry points at and whether it is running, and `portico desktop uninstall` stops the app and removes the app and the login entry, after a preview and a question; nothing else is touched. The Linux-only options (`--omarchy`, `--quickshell`, `--bind`, `--no-bind`, `--no-panel` and `--no-launcher`) are refused there, as `--no-login` and `--from` are refused on Linux.

**Updating.** When the app and `portico` differ in version, the app shows a banner. **Update** runs `portico desktop install --yes --tray-only` detached from the app and quits; the installer waits for it to exit, replaces it and starts the new copy, and writes to `tray-update.log` in the app's support directory (`~/Library/Application Support/Portico/` on macOS, `%LOCALAPPDATA%\Portico\` on Windows). If the update fails, the old app is started again and shows the reason in its menu. Running `portico desktop install` again also updates it. A development build of the app shows no banner.

The app is not notarized (macOS) or code-signed (Windows). Because `curl` downloads it, macOS does not quarantine it and Gatekeeper does not stop it (an app you install from a local archive that a browser downloaded has its quarantine attribute cleared too), and it is signed ad hoc. Windows SmartScreen may warn about `portico-tray.exe` when it first runs. If you do not trust a download, build it yourself: `desktop/tray/README.md` describes the app, and `scripts/build-tray.sh` builds the archive.

## TUI keys

The TUI has up to five tabs, shown at the top with their numbers: **Hosts**, **Tunnels**, and one per container backend: **Docker**, **Podman** and **Proxmox**; tabs turned off in the [settings](#settings) are hidden. It opens on Hosts. Each tab keeps its own selection, filter, scroll and open form while you look at another one, and a test, listing or tunnel start keeps running when you switch away.

| Key | Action |
|---|---|
| `1` to `5` | Show the tab with that number in the tab bar (hidden tabs are skipped) |
| `Tab` / `Shift+Tab` | Show the next or previous tab |
| `T` | Show the Tunnels tab |
| `c` | Show the container tab shown last (Docker at first, or the first one shown); on the Hosts tab, for the selected host |
| `r` / `F5` | Refresh the tab shown |
| `,` | Open the [settings](#settings) |
| `q` | Quit (running tunnels keep running) |

These keys work while a tab is browsing its list. In a filter, a form or a picker, digits are typed and `Tab` moves between fields or picks a suggestion; a confirmation, the trust prompt and the adopt and export checklist keep their own keys until you answer them. `Esc` never switches tabs.

### Hosts tab

| Key | Action |
|---|---|
| `↑` / `↓` | Move through hosts |
| `/` | Filter hosts: the letters of an alias in order, ignoring case and accents (`prdb` finds `prod-db`) |
| `a` | Add a host |
| `e` | Edit the selected managed host |
| `x` | Remove the selected managed host |
| `r` / `F5` | Refresh: re-read the inventory and discard cached host details and agent listings (config file changes are picked up by themselves) |
| `Enter` | Connect in the current terminal |
| `Ctrl+Enter` / `n` | Connect in a new terminal |
| `o` | Unfold or fold ssh's output for the last test or connection (`Ctrl+O` in a form) |
| `m` | Adopt the selected external host, or export the selected managed host, after a preview |
| `t` | Test the connection to the selected host (`Ctrl+T` tests the values typed in an add or edit form) |
| `c` | Show the selected host's containers on the container tab shown last |
| `f` | Forward a port of the selected host (see [Quick port forwards](#quick-port-forwards)) |
| `Esc` | Cancel a filter edit or form, or clear the applied filter |

In the filter and the host form, type normally: `Backspace` and `Delete` erase text, `←` / `→` / `Home` / `End` move the cursor, `Enter` applies the filter or saves the form, and `Esc` cancels.
Form errors appear next to the field they belong to. `ProxyJump` takes `[user@]host[:port]` or an existing alias, with commas between several hops and no spaces.
While you type a ProxyJump hop, a dropdown lists the known hosts whose alias contains what you typed, ignoring case and accents: `↑` / `↓` choose, `Enter` or `Tab` fills in the hop, and `Esc` closes the list (a second `Esc` cancels the form). In the ProxyJump field, `Ctrl+Space` opens the list even before you type.
The IdentityFile field suggests the same way: key files in `~/.ssh` and every identity file a host uses, and `Ctrl+Space` opens the list. Opening a form starts checking every host's identities in the background; until that is done, rows read `key file` or `public key` from `~/.ssh` alone, and then each says whether it is in an agent, a key file or missing (missing files last). A list asked for with `Ctrl+Space` before then opens when the check is done.
Form fields only accept characters they can hold, whether typed or pasted: alias, hostname, user, port (digits only), and ProxyJump never take whitespace, and IdentityFile takes spaces inside a path but not at its start or end. Saving still validates everything.

`Ctrl+Enter` needs a terminal that reports modified keys, such as kitty, WezTerm, Ghostty, or foot, and is only shown in the footer when Portico detects one. `n` works everywhere.

Host details show each field once, as OpenSSH resolves it with `ssh -G`. Resolution runs in the background, so moving through the list never waits on it. A Portico-declared value is listed separately only when OpenSSH overrides it. Portico re-reads the inventory and re-resolves details when it changes the configuration itself, and when `~/.ssh/config`, a file it includes (at any depth, including files added to an included directory) or the managed file changes on disk, about a second after the last save; the status line says `Config changed: reloaded N hosts`. While a form, the filter or a confirmation is open the list is left alone and the status line says a change is waiting; it is applied when you close it. `r` or `F5` re-reads everything at once, also what no file shows, such as an `ssh -G` result that depends on the environment. The selection and filter are kept, and if the files cannot be read the list stays as it was and the footer reports why.

Under the resolved fields, the details list the host's identities as `portico show` does, each with `✓` (in agent or key file), `✗` (missing) or `?` (unchecked) and the word. Each agent is asked once per session, in the background, and again after `r` or `F5`, so loading a key into an agent and refreshing shows it.

A test shows `✓` or `✗` beside the host and its result in the details until the host is edited or removed or the inventory is refreshed. `Esc` cancels a running test. An unknown host key opens a prompt showing its fingerprint: `y` trusts it and tests again, `n` or `Esc` declines. If you have moved on by the time the result arrives (into the filter or a form, say), no prompt interrupts you: the host is marked untrusted, and `t` tests it again to review the key. Editing a form cancels its running test.

The `m` checklist shows every host, dimming those that cannot move with the reason. `Space` marks a host, `a` marks every shown host that can move (again to unmark), and `/` filters with the hosts filter's keys; marks stay when the filter hides them, and `Enter` previews every marked host. `Esc` clears an applied filter, otherwise closes the checklist.

External hosts can be inspected, tested and connected to, but Portico will not edit or remove them until you adopt them with `m` or `portico adopt`.
Use the terminal's normal paste shortcut, commonly `Ctrl+Shift+V`, to paste into the active filter or form field.

### Tunnels tab

The Tunnels tab lists the saved tunnels and then the temporary forwards, newest first, each with what it reaches and its status, and the selected one's details: its command line, the status with its PID and age, warnings, and the end of ssh's log after a failure. The statuses are re-read when you open the tab and every 2 seconds while it is shown, from local state only. Running tunnels keep running after you quit, and the tab says so while any runs.

| Key | Action |
|---|---|
| `↑` / `↓` / `j` / `k` | Move through tunnels |
| `/` | Filter tunnels by name, host or forward |
| `s` | Start the selected tunnel, or stop it when it runs (a running temporary forward is stopped and removed after a confirmation); `Esc` cancels a start that is still connecting |
| `a` | Add a tunnel |
| `e` | Edit the selected tunnel (not while it runs) |
| `x` | Remove the selected tunnel, after a confirmation (not while it runs); a temporary forward is stopped and removed |
| `r` / `F5` | Re-read the tunnels and their status |
| `o` | Show the whole log of a failed tunnel, or its last lines again |
| `w` | Save the selected temporary forward as a tunnel, under a name you confirm |
| `y` | Copy the selected tunnel's local address (through the terminal, OSC 52) |
| `b` | Open `http://` and the selected tunnel's local address in the browser |
| `Esc` | Clear the applied filter |

In the tunnel form, `↑` / `↓` (or `Tab` / `Shift+Tab`) move between fields: name, host, container, kind, bind address, bind port, target host and target port (a dynamic forward has no target). Naming a container shows its backend after it, changed with `Space` or `←` / `→`, makes the tunnel a local forward, hides the target host and makes the target port the port inside the container (see [Container tunnels](#container-tunnels)). While you type a host, a dropdown lists the known hosts that match, as the ProxyJump field does: `↑` / `↓` choose, `Enter` or `Tab` fills in the alias, `Esc` closes the list (a second `Esc` cancels the form), and `Ctrl+Space` opens it before you type. `Space` or `←` / `→` changes the kind, `Enter` saves and `Esc` cancels. Fields only take characters they can hold, errors appear under their field, and a port another saved tunnel uses shows a warning without blocking the save.

### Container tabs

The Docker, Podman and Proxmox tabs each list the containers of one target with their backend. The three share the target, shown on their first line: `Target: this machine` or `Target: <alias>`. Nothing is listed when the TUI starts: this machine's containers are listed the first time you open a container tab, with every backend whose tab is shown at once, in parallel. A backend that is not installed on the target says so in its tab. `c` on the Hosts tab targets the selected host, `h` picks the target with the fuzzy picker (this machine first, then every host), and `L` comes back to this machine; the new target is listed in every container tab shown. A target is listed the first time it is shown and after a failed listing, and otherwise shows the result kept for the session; `r` or `F5` lists again in the tab shown. Only the target shown is ever listed. The right side shows the selected container.

| Key | Action |
|---|---|
| `↑` / `↓` / `j` / `k` | Move through containers |
| `/` | Filter containers on the name shown, the container name, the Compose project or service, or the image, as the hosts filter matches |
| `Enter` | Open a shell in this terminal |
| `n` | Open a shell in a new terminal |
| `f` | Forward a port of the selected container; on this machine, show where its ports are reachable (`y` copies, `b` opens) |
| `u` | Set the user for the selected container's shells (empty means the image's user); it is remembered when a shell opens |
| `h` | Pick the target: type to narrow, `↑` / `↓` choose, `Enter` picks, `Esc` keeps the current one |
| `L` | Show this machine's containers again |
| `r` / `F5` | List again |
| `g` / `s` | Add yourself to the docker group / start docker, shown only when the error offers it |
| `Esc` | Cancel a listing, otherwise clear the applied filter |

The filter edits like the hosts filter: `Enter` applies it and `Esc` cancels the edit. The list's title shows it, a Compose project's header stays only while one of its containers matches, and showing another target clears it.

## Development checks

```sh
scripts/ci-checks.sh fmt
scripts/ci-checks.sh clippy
scripts/ci-checks.sh test
```

The same script also runs `msrv`, `audit`, `deny` and `package`, which is what continuous integration runs, and `desktop`, which lints the desktop panel and tests its JSON parsing against the golden files (it needs `qt6-declarative` and `quickshell`), and `tray`, which formats, lints and tests the macOS and Windows tray app in `desktop/tray/` (it needs nothing beyond Rust). The automated tests use temporary SSH homes, do not connect to remote machines, and must run as a regular user. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Dual-licensed under [MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE), at your option. Contributions are accepted under the same terms.

## Current scope

Portico deliberately does not include container logs or lifecycle, tunnels that start or restart by themselves, key generation, loading keys into an agent, or a daemon. Those features remain deferred until their workflows and integration contracts are clear.
