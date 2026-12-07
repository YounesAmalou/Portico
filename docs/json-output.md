# Machine-readable output

Portico's read commands, its settings, and starting and stopping tunnels, print a JSON document when given `--json`. This page is the contract for programs that read it, such as the Linux desktop panel (`desktop/quickshell/`) and the macOS and Windows tray app (`desktop/tray/`): what each command prints, what every field means, how errors look, and what may change between releases. Every example below is printed by Portico's own test suite, so it is exactly what Portico produces (with the home directory shown as `/home/me`).

## Commands

| Command | Document |
|---|---|
| `portico hosts --json` | [The host list](#hosts) |
| `portico show <alias> --json` | [One host's details and identities](#show) |
| `portico identities --json` | [Every agent and identity file](#identities) |
| `portico containers [--on <alias>] [--backend docker\|podman\|proxmox]... --json` | [The running containers of this machine or a host](#containers) |
| `portico settings --json` | [Portico's settings](#settings) |
| `portico tunnels --json` | [The saved tunnels and temporary forwards, and their status](#tunnels) |
| `portico tunnel show <name> --json` | [One tunnel, its command line and its log](#tunnel-show) |
| `portico tunnel start <name>... --json` | [What each start did](#start-and-stop) |
| `portico tunnel stop <name>... --json`, `portico tunnel stop --all --json` | [What each stop did](#start-and-stop) |
| `portico tunnel save <name> [--name <new>] --json` | [The saved tunnel](#tunnel-save) |
| `portico forward [<container>] --on <alias> --port <remote> [--local <port>] [--backend docker\|podman\|proxmox] --json`, `portico forward <container> [--port <remote>] --json` | [The started forward, or where a container of this machine is reachable](#forward) |

Other commands do not accept `--json`. To connect, a consumer runs `portico connect <alias> --new-terminal`, and to open a container's shell `portico shell <id> --on <alias> --new-terminal` (without `--on` for this machine); both report through their exit status only.

## Rules every document follows

- **One document per run, on stdout,** whether the command succeeds or fails: one JSON object, UTF-8, pretty-printed, ending with a newline. Read stdout to its end and parse it once. Whitespace and key order are not part of the contract.
- **`"schema": 1`** is in every document, error documents included. Check it before reading anything else (see [Versioning](#versioning)).
- **Nothing on stderr.** Portico writes nothing there in JSON mode; explanations and warnings are in the document.
- **Never interactive.** No picker, no question and no password prompt, even when run from a terminal: a missing name is a `usage` error, and the ssh that lists a host's containers runs with `BatchMode=yes`.
- **Exit status:** 0 when the command did what was asked, 1 when it failed (including when any tunnel of a `start` or `stop` failed). Exit status 2 with text on stderr is an argument error (an unknown flag, `--json` on a command that does not take it): a bug in the consumer, not a condition to handle.
- **Every documented key is always present.** A value that is unknown or does not apply is `null`, or `[]` for a list. Where an object has variants (a tunnel's `status.state`, an agent's `state`, an error's `kind`), the keys listed for that variant are present and the others are absent.
- **Names** are `snake_case`; enumerated values are lowercase with hyphens (`port-in-use`).
- **Paths** are absolute (never shortened with `~`), except where a value is shown as OpenSSH or the user wrote it (`configured`, `identity_file`, `identity_files`). A path that is not valid UTF-8 is converted lossily.
- **Times** are Unix seconds.
- **Warnings** are objects with a `message`, the line the human output prints after `Warning:`.
- **Free text is one line.** Messages, next steps, reasons, warnings, key comments and the names, images and statuses of containers never contain a newline, a terminal escape sequence or a control character, so any of them can go in a label as it is. Text from ssh, an agent, docker or pct is cleaned the same way.

## Errors

A command that fails prints an error document and exits with status 1:

<!-- golden: error-unknown-host.json -->
```json
{
  "error": {
    "kind": "unknown-host",
    "message": "unknown host: nope",
    "next": []
  },
  "schema": 1
}
```

`message` is one line for people, and `next` the steps that may fix it, in order. When ssh fails in a way Portico has no explanation for, `message` ends with ssh's own last line (`ssh to prod failed: kex_exchange_identification: read: Connection reset`). `kind` says what failed:

| `kind` | When |
|---|---|
| `usage` | A required name is missing, or `portico forward` has no `--port` |
| `unknown-host` | The alias is not in the inventory |
| `unknown-tunnel` | No tunnel has that name |
| `ssh` | ssh could not reach or authenticate to the host, or did not establish a tunnel |
| `docker` | docker failed; `problem` is `not-installed`, `daemon-down`, `permission-denied` or `other` |
| `podman` | podman failed; `problem` is `not-installed`, `permission-denied` or `other` |
| `proxmox` | Proxmox's `pct` failed; `problem` is `not-installed`, `permission-denied` or `other` |
| `settings` | The settings file exists but is not valid; `message` names the file and the line |
| `other` | Anything else, such as an unreadable `~/.ssh/config` or a busy port |

Show `message`; use `kind` to choose an icon or a hint, never parse `message`. A missing name looks like this:

<!-- golden: error-usage.json -->
```json
{
  "error": {
    "kind": "usage",
    "message": "give the name: portico show <alias> --json",
    "next": []
  },
  "schema": 1
}
```

## Hosts

`portico hosts --json` lists every host of the inventory, ordered by alias as `portico hosts` is. It reads the configuration files only: it runs no `ssh` and asks no agent, so it is cheap to run whenever the list is shown.

<!-- golden: hosts.json -->
```json
{
  "hosts": [
    {
      "alias": "bastion",
      "ownership": "external",
      "source": "/home/me/.ssh/config"
    },
    {
      "alias": "bastion",
      "ownership": "external",
      "source": "/home/me/.ssh/config"
    },
    {
      "alias": "legacy",
      "ownership": "external",
      "source": "/home/me/.ssh/config"
    },
    {
      "alias": "prod",
      "ownership": "managed",
      "source": "/home/me/.ssh/portico/config"
    }
  ],
  "schema": 1,
  "warnings": [
    {
      "message": "duplicate alias bastion: /home/me/.ssh/config, /home/me/.ssh/config"
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `hosts[].alias` | The name `ssh <alias>` and every Portico command accept |
| `hosts[].ownership` | `managed` (Portico manages the block) or `external` |
| `hosts[].source` | The file that declares it |
| `warnings[]` | Problems found while reading the configuration, such as a duplicate alias |

## Show

`portico show <alias> --json` gives one host's declared and resolved configuration and its identities.

<!-- golden: show.json -->
```json
{
  "host": {
    "alias": "prod",
    "declared": {
      "hostname": "db.example.com",
      "identity_file": "~/.ssh/id_ed25519",
      "port": null,
      "proxy_jump": "bastion",
      "user": "deploy"
    },
    "identities": {
      "agent": {
        "key_count": 2,
        "provider": "1password",
        "socket": "/home/me/.1password/agent.sock",
        "state": "listed"
      },
      "also_offered": [
        {
          "bits": 256,
          "comment": "work laptop",
          "fingerprint": "SHA256:Zm9vYmFyYmF6cXV4cXV1eGNvcmdlZ3JhdWx0Z2FycGx5",
          "type": "ED25519"
        }
      ],
      "defaults": false,
      "identities": [
        {
          "availability": "in-agent",
          "configured": "/home/me/.ssh/id_ed25519",
          "path": "/home/me/.ssh/id_ed25519",
          "public_key": {
            "bits": 256,
            "comment": "deploy@prod",
            "fingerprint": "SHA256:YmF6cXV4Zm9vYmFycXV1eGNvcmdlZ3JhdWx0Z2FycGx5",
            "type": "ED25519"
          },
          "reason": null
        },
        {
          "availability": "missing",
          "configured": "/home/me/.ssh/old_rsa",
          "path": "/home/me/.ssh/old_rsa",
          "public_key": null,
          "reason": "no such file"
        }
      ],
      "identities_only": false,
      "pkcs11_provider": null
    },
    "ownership": "managed",
    "resolution_error": null,
    "resolved": {
      "hostname": "db.example.com",
      "identity_files": [
        "/home/me/.ssh/id_ed25519",
        "/home/me/.ssh/old_rsa"
      ],
      "port": 22,
      "proxy_jump": "bastion",
      "user": "deploy"
    },
    "source": "/home/me/.ssh/portico/config"
  },
  "schema": 1,
  "warnings": [
    {
      "message": "duplicate alias bastion: /home/me/.ssh/config, /home/me/.ssh/config"
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `host.alias`, `host.ownership`, `host.source` | As in the host list |
| `host.declared` | A managed host's own fields (`hostname`, `user`, `port`, `identity_file`, `proxy_jump`), or `null` for an external host |
| `host.resolved` | What OpenSSH resolves (`ssh -G`): `hostname`, `user`, `port`, `identity_files` (a list) and `proxy_jump`; `null` when resolution failed |
| `host.resolution_error` | OpenSSH's message when resolution failed, otherwise `null` |
| `host.identities` | The identities OpenSSH would offer, below; `null` when resolution failed |
| `warnings[]` | As in the host list |

`host.identities`:

| Field | Meaning |
|---|---|
| `agent.state` | `listed` (with `provider`, `socket`, `key_count`), `unavailable` (with `provider`, `socket`, `reason`), `disabled` (`IdentityAgent none`) or `not-configured` (with `variable`, the unset environment variable) |
| `agent.provider` | `1password`, `gpg-agent`, `gnome-keyring` or `generic`, guessed from the socket path |
| `identities[]` | Each identity file in OpenSSH's order: `configured` (as `ssh -G` printed it), `path` (expanded, or `null`), `public_key` (or `null`), `availability` and `reason` |
| `identities[].availability` | `in-agent`, `key-file` (the private key file exists), `missing` or `unchecked` (the path uses a token Portico does not expand) |
| `identities[].reason` | Why, when the availability alone does not say; otherwise `null` |
| `defaults` | `true` when the list is OpenSSH's built-in default list |
| `identities_only` | OpenSSH's `IdentitiesOnly` |
| `also_offered[]` | The agent's other keys, which ssh also offers; empty with `IdentitiesOnly` or when the agent was not listed |
| `pkcs11_provider` | The configured PKCS#11 provider, or `null` |

A public key is `type`, `bits`, `fingerprint` (SHA-256) and `comment`. Portico never reads a private key; these come from the agent's list and from `.pub` files.

When the host does not resolve, the command still succeeds:

<!-- golden: show-unresolved.json -->
```json
{
  "host": {
    "alias": "legacy",
    "declared": null,
    "identities": null,
    "ownership": "external",
    "resolution_error": "ssh exited with exit status: 255: legacy: line 9: Bad configuration option: frobnicate",
    "resolved": null,
    "source": "/home/me/.ssh/config"
  },
  "schema": 1,
  "warnings": [
    {
      "message": "duplicate alias bastion: /home/me/.ssh/config, /home/me/.ssh/config"
    }
  ]
}
```

**Run `show` only when the user opens a host,** never to prefetch every host: it asks the host's agent for its keys, which can make a locked agent (1Password, for example) show its unlock prompt.

## Identities

`portico identities --json` lists the agents with a socket and their keys, and every identity file the inventory references or `~/.ssh` holds. Like `show`, it asks the agents for their keys.

<!-- golden: identities.json -->
```json
{
  "agents": [
    {
      "environment": false,
      "keys": [
        {
          "bits": 256,
          "comment": "deploy@prod",
          "fingerprint": "SHA256:YmF6cXV4Zm9vYmFycXV1eGNvcmdlZ3JhdWx0Z2FycGx5",
          "type": "ED25519"
        },
        {
          "bits": 256,
          "comment": "work laptop",
          "fingerprint": "SHA256:Zm9vYmFyYmF6cXV4cXV1eGNvcmdlZ3JhdWx0Z2FycGx5",
          "type": "ED25519"
        }
      ],
      "provider": "1password",
      "socket": "/home/me/.1password/agent.sock",
      "state": "listed",
      "used_by": [
        "prod"
      ]
    }
  ],
  "files": [
    {
      "availability": "in-agent",
      "configured": "~/.ssh/id_ed25519",
      "path": "/home/me/.ssh/id_ed25519",
      "public_key": {
        "bits": 256,
        "comment": "deploy@prod",
        "fingerprint": "SHA256:YmF6cXV4Zm9vYmFycXV1eGNvcmdlZ3JhdWx0Z2FycGx5",
        "type": "ED25519"
      },
      "reason": null,
      "used_by": [
        "prod"
      ]
    },
    {
      "availability": "missing",
      "configured": "~/.ssh/old_rsa",
      "path": "/home/me/.ssh/old_rsa",
      "public_key": null,
      "reason": "no such file",
      "used_by": [
        "prod"
      ]
    }
  ],
  "schema": 1,
  "warnings": [
    {
      "message": "legacy: could not resolve: ssh exited with exit status: 255: legacy: line 9: Bad configuration option: frobnicate"
    }
  ]
}
```

`agents[]` have the fields of a host's agent, with `keys[]` (the public keys; empty when `unavailable`) instead of `key_count`, plus `environment` (it is the agent `SSH_AUTH_SOCK` names) and `used_by` (the hosts that use it). On Windows, when `SSH_AUTH_SOCK` is not set, the agent ssh uses by default, the OpenSSH Authentication Agent at `\\.\pipe\openssh-ssh-agent`, is listed with `environment` `false` (the human output labels it `default agent`). `files[]` have the fields of a host's identity plus `used_by`.

## Containers

`portico containers --json` lists the running containers of this machine, and `portico containers --on <alias> --json` those of a host, through `ssh`. The document holds one backend's listing: the first of Docker, Podman (see [Podman containers](#podman-containers)) and Proxmox VE's `pct` (see [Proxmox containers](#proxmox-containers)) installed there. `--backend docker`, `--backend podman` or `--backend proxmox` uses that one, for a target that has several. Repeat `--backend` to choose among some of them: the document is of the first of those installed, in the order given (`--backend podman --backend proxmox` never lists Docker), or, when none is installed, the `not-installed` error of the first one given. (Without `--json`, `portico containers` prints every installed backend's listing.)

<!-- golden: containers-on-host.json -->
```json
{
  "containers": [
    {
      "display_name": "web",
      "id": "4f1c2a9b7d3e",
      "image": "nginx:1.27",
      "name": "shop-web-1",
      "project": "shop",
      "service": "web",
      "status": "Up 3 hours"
    },
    {
      "display_name": "cache",
      "id": "9a8b7c6d5e4f",
      "image": "redis:7",
      "name": "cache",
      "project": null,
      "service": null,
      "status": "Up 5 minutes"
    }
  ],
  "note": null,
  "schema": 1,
  "skipped": 0,
  "target": {
    "alias": "prod",
    "kind": "host"
  },
  "via": null
}
```

| Field | Meaning |
|---|---|
| `target` | `{"kind": "local", "alias": null}` for this machine, `{"kind": "host", "alias": …}` for a host |
| `containers[]` | In the order `portico containers` shows them: grouped by Compose project, then the rest |
| `containers[].id` | What `portico shell <id> [--on <alias>]` opens |
| `containers[].display_name` | The name Portico shows first: the Compose service (numbered when it has several containers), or the container's name |
| `containers[].name`, `.image`, `.status` | Docker's own |
| `containers[].project`, `.service` | The Compose project and service, or `null` |
| `via` | `sg` when docker had to run inside the docker group, otherwise `null` |
| `note` | A remark about `via`, or `null` |
| `skipped` | Lines of docker's output Portico could not read |

On this machine, `target` has no alias:

<!-- golden: containers.json -->
```json
{
  "containers": [
    {
      "display_name": "web",
      "id": "4f1c2a9b7d3e",
      "image": "nginx:1.27",
      "name": "shop-web-1",
      "project": "shop",
      "service": "web",
      "status": "Up 3 hours"
    },
    {
      "display_name": "cache",
      "id": "9a8b7c6d5e4f",
      "image": "redis:7",
      "name": "cache",
      "project": null,
      "service": null,
      "status": "Up 5 minutes"
    }
  ],
  "note": null,
  "schema": 1,
  "skipped": 0,
  "target": {
    "alias": null,
    "kind": "local"
  },
  "via": null
}
```

Containers' commands, mounts, ports and networks are not included. When docker fails, the error says why; if `portico containers` would offer a fix (start the service, join the docker group), JSON mode never runs it, and the last step names the command to run in a terminal:

<!-- golden: containers-docker-down.json -->
```json
{
  "error": {
    "kind": "docker",
    "message": "The Docker daemon is not running on this machine.",
    "next": [
      "Start it with: sudo systemctl start docker",
      "Run portico containers in a terminal to be offered this fix."
    ],
    "problem": "daemon-down"
  },
  "schema": 1
}
```

### Podman containers

Podman's listing is a containers document with one more key, `backend`, like Proxmox's below:

<!-- golden: containers-podman.json -->
```json
{
  "backend": "podman",
  "containers": [
    {
      "display_name": "web",
      "id": "6f1c0a3c9e2b4d5f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f",
      "image": "docker.io/library/nginx:latest",
      "name": "shop_web_1",
      "project": "shop",
      "service": "web",
      "status": "Up 2 hours"
    },
    {
      "display_name": "toolbox",
      "id": "1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b",
      "image": "registry.fedoraproject.org/fedora:41",
      "name": "toolbox",
      "project": null,
      "service": null,
      "status": "Up 5 minutes"
    }
  ],
  "note": null,
  "schema": 1,
  "skipped": 0,
  "target": {
    "alias": null,
    "kind": "local"
  },
  "via": null
}
```

| Field | Meaning |
|---|---|
| `backend` | `podman` |
| `containers[]` | As for Docker: Podman's containers carry the same Compose labels. A pod's infra container is not listed |
| `via` | `null` |
| `note` | When the listing is empty and the ssh user is not root: `Podman lists <user>'s own containers; connect as root to list root's.` Otherwise `null` |
| `skipped` | Entries of `podman ps` Portico could not read |

Podman runs as the ssh user: a rootless user's own containers, or root's when connecting as root. It has no daemon, so `daemon-down` never occurs, and no failure has an offer. A rootless user without subordinate IDs gets the steps to add them:

<!-- golden: containers-podman-missing-subuid.json -->
```json
{
  "error": {
    "kind": "podman",
    "message": "Error: cannot set up namespace using \"/usr/bin/newuidmap\": exit status 1",
    "next": [
      "Give deploy subordinate IDs on this machine: add a range for them to /etc/subuid and /etc/subgid, then run podman system migrate."
    ],
    "problem": "other"
  },
  "schema": 1
}
```

### Proxmox containers

On a Proxmox VE node, the listing is of its running LXC containers, with one more key, `backend`:

<!-- golden: containers-proxmox.json -->
```json
{
  "backend": "proxmox",
  "containers": [
    {
      "display_name": "mail",
      "id": "110",
      "image": null,
      "name": "mail",
      "project": null,
      "service": null,
      "status": "running"
    },
    {
      "display_name": "web",
      "id": "101",
      "image": null,
      "name": "web",
      "project": null,
      "service": null,
      "status": "running"
    }
  ],
  "note": null,
  "schema": 1,
  "skipped": 0,
  "target": {
    "alias": null,
    "kind": "local"
  },
  "via": "sudo"
}
```

| Field | Meaning |
|---|---|
| `backend` | `proxmox`. Docker's documents have no `backend` key: they are unchanged since before Proxmox and Podman, so a document without it is Docker's. This is the one exception to "every documented key is always present" |
| `containers[].id` | The container's VMID, as a string: what `portico shell <id> [--on <alias>] --backend proxmox` opens |
| `containers[].display_name`, `.name` | The container's name in Proxmox (its hostname) |
| `containers[].image` | `null`: a Proxmox container has no image |
| `containers[].project`, `.service` | `null` |
| `containers[].status` | `running`: stopped containers are not listed |
| `via` | `sudo` when `pct` ran through `sudo -n` (the ssh user is not root), otherwise `null` |
| `note` | `null` |
| `skipped` | Rows of `pct list` Portico could not read |

`pct` needs root. Portico runs it directly as root and otherwise through `sudo -n`, which never asks for a password; when neither works, the error says how to give it access, and Portico never changes the node's configuration itself:

<!-- golden: containers-proxmox-denied.json -->
```json
{
  "error": {
    "kind": "proxmox",
    "message": "pct needs root on this machine, and sudo would ask deploy for a password.",
    "next": [
      "Run Portico as root on this machine.",
      "Or let deploy run pct without a password: add \"deploy ALL=(root) NOPASSWD: /usr/sbin/pct\" with visudo on this machine."
    ],
    "problem": "permission-denied"
  },
  "schema": 1
}
```

A Proxmox shell always runs as root inside the container, so `portico shell` refuses `--user` for one.

## Settings

`portico settings --json` prints the preferences Portico reads from its settings file. It touches nothing else. A setting missing from the file, or a missing file, reads as its default, so every tab is `true` then. `exists` says whether the file is there; `path` is where it is or would be.

<!-- golden: settings.json -->
```json
{
  "exists": true,
  "path": "/home/me/.config/portico/settings.toml",
  "schema": 1,
  "tabs": {
    "docker": true,
    "podman": false,
    "proxmox": true,
    "tunnels": true
  },
  "users": [
    {
      "backend": "docker",
      "container": "shop/api",
      "target": {
        "alias": null,
        "kind": "local"
      },
      "user": "deploy"
    }
  ]
}
```

`tabs` has one boolean per tab of the app and the panel: `tunnels`, `docker`, `podman` and `proxmox`; `false` means the tab is hidden. `users` lists the container users Portico remembers (`portico settings forget` removes one), ordered with this machine first, then by host alias, backend and container: each has the `target` (`kind` `local` or `host`, and the host's `alias` or `null`), the `backend`, the `container` and the `user`; it is `[]` when none is remembered. A file that cannot be read as settings gives an error of kind `settings` (exit status 1), and Portico never overwrites it:

<!-- golden: settings-invalid.json -->
```json
{
  "error": {
    "kind": "settings",
    "message": "invalid settings file /home/me/.config/portico/settings.toml: line 1: unclosed table, expected `]`",
    "next": []
  },
  "schema": 1
}
```

`portico settings set <key> <on|off>` changes a setting and does not take `--json`.

## Tunnels

`portico tunnels --json` lists the saved tunnels, in name order, then the temporary forwards started with `portico forward` (or `f` in the TUI), newest first, and their status. It runs no `ssh`.

<!-- golden: tunnels.json -->
```json
{
  "schema": 1,
  "tunnels": [
    {
      "container": null,
      "forward": {
        "bind_address": "127.0.0.1",
        "bind_port": 5433,
        "description": "127.0.0.1:5433 → localhost:80",
        "kind": "local",
        "spec": "127.0.0.1:5433:localhost:80",
        "target_host": "localhost",
        "target_port": 80
      },
      "host": "prod",
      "name": "busy",
      "reaches": "prod",
      "status": {
        "address": "127.0.0.1:5433",
        "by": null,
        "state": "port-in-use"
      },
      "temporary": false,
      "warnings": []
    },
    {
      "container": null,
      "forward": {
        "bind_address": "127.0.0.1",
        "bind_port": 1,
        "description": "127.0.0.1:1 → localhost:5432",
        "kind": "local",
        "spec": "127.0.0.1:1:localhost:5432",
        "target_host": "localhost",
        "target_port": 5432
      },
      "host": "prod",
      "name": "db",
      "reaches": "prod",
      "status": {
        "state": "stopped"
      },
      "temporary": false,
      "warnings": [
        {
          "kind": "collides-with",
          "message": "uses the same port as tunnel socks; only one of them can run at a time",
          "tunnel": "socks"
        }
      ]
    },
    {
      "container": null,
      "forward": {
        "bind_address": null,
        "bind_port": 8080,
        "description": "remote 8080 → localhost:3000",
        "kind": "remote",
        "spec": "8080:localhost:3000",
        "target_host": "localhost",
        "target_port": 3000
      },
      "host": "prod",
      "name": "preview",
      "reaches": "prod",
      "status": {
        "finished": 1781861043,
        "reason": "Error: remote port forwarding failed for listen port 8080",
        "state": "failed"
      },
      "temporary": false,
      "warnings": []
    },
    {
      "container": null,
      "forward": {
        "bind_address": "127.0.0.1",
        "bind_port": 1,
        "description": "socks 127.0.0.1:1",
        "kind": "dynamic",
        "spec": "127.0.0.1:1",
        "target_host": null,
        "target_port": null
      },
      "host": "prod",
      "name": "socks",
      "reaches": "prod",
      "status": {
        "state": "stopped"
      },
      "temporary": false,
      "warnings": [
        {
          "kind": "collides-with",
          "message": "uses the same port as tunnel db; only one of them can run at a time",
          "tunnel": "db"
        }
      ]
    },
    {
      "container": {
        "backend": "docker",
        "port": 80,
        "reference": "shop/web"
      },
      "forward": {
        "bind_address": "127.0.0.1",
        "bind_port": 2,
        "description": "127.0.0.1:2 → shop/web:80",
        "kind": "local",
        "spec": "127.0.0.1:2:shop/web:80",
        "target_host": "shop/web",
        "target_port": 80
      },
      "host": "prod",
      "name": "web",
      "reaches": "shop/web on prod",
      "status": {
        "state": "stopped"
      },
      "temporary": false,
      "warnings": []
    },
    {
      "container": null,
      "forward": {
        "bind_address": "127.0.0.1",
        "bind_port": 8080,
        "description": "127.0.0.1:8080 → 172.18.0.4:80",
        "kind": "local",
        "spec": "127.0.0.1:8080:172.18.0.4:80",
        "target_host": "172.18.0.4",
        "target_port": 80
      },
      "host": "prod",
      "name": "_web-80",
      "reaches": "web on prod",
      "status": {
        "finished": 1781861043,
        "reason": "Connection to prod closed by remote host.",
        "state": "failed"
      },
      "temporary": true,
      "warnings": []
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `name`, `host` | The tunnel's name and the alias it goes through |
| `temporary` | `true` for a temporary forward, which lives only until it is stopped (its name starts with `_`); `false` for a saved tunnel |
| `reaches` | What the tunnel reaches, for showing it: a saved tunnel's host alias, or for a container tunnel its container on the host (`shop/web on prod`); a temporary forward's host (`prod`), container (`web on prod`) or CT (`CT 101 on pve`), or its destination (`172.18.0.4:80`) when Portico rebuilt its record without one |
| `forward.kind` | `local`, `remote` or `dynamic` |
| `forward.bind_address` | The listen address, or `null` for ssh's default (loopback) |
| `forward.bind_port` | The listen port |
| `container` | For a tunnel to a container, `backend` (`docker`, `podman` or `proxmox`), `reference` (its name, `project/service` or CT ID) and `port` (the port inside it); otherwise `null`. The container's address is looked up at each start |
| `forward.target_host`, `forward.target_port` | Where the forward connects, or `null` for a dynamic forward. For a container tunnel, the container's `reference` and the port inside it, even once a start has resolved its address |
| `forward.spec` | The forward in ssh's syntax (the argument of `-L`, `-R` or `-D`). For a saved container tunnel it holds the container's reference in place of the host (`127.0.0.1:8080:shop/api:80`) and is not what ssh is given; a started temporary container forward's holds the address it resolved to |
| `forward.description` | The forward as Portico shows it; for a container tunnel `<listen> → <reference>:<port>` |
| `status` | Below |
| `warnings[]` | `kind` `unknown-host` (with `host`: the alias is no longer known), `collides-with` (with `tunnel`: another tunnel uses the same port) or `nothing-answers` (with `reference`, `port` and `reason`: connections through a running container tunnel fail, as the last connection that ended shows, or as the start found when nothing listened yet and none has gone through since; `reason` is the reason ssh gave, such as `Connection refused` or `Connection timed out`), and `message` |

| `status.state` | Further keys |
|---|---|
| `stopped` | none |
| `running` | `pid`, `started` |
| `failed` | `reason` (one line), `finished` (or `null`) |
| `port-in-use` | `address` (the busy address and port), `by` (the saved tunnel holding it, or `null`) |

## Tunnel show

`portico tunnel show <name> --json` gives one tunnel's report (the same object as in the list), the exact command line `start` runs, and for a failed tunnel the end of ssh's log (otherwise `[]`). A saved container tunnel's command shows its destination as `<reference>` (`127.0.0.1:8080:<shop/api>:80`): the container's address is looked up when it starts.

<!-- golden: tunnel-show.json -->
```json
{
  "command": [
    "ssh",
    "-f",
    "-N",
    "-o",
    "ExitOnForwardFailure=yes",
    "-o",
    "BatchMode=yes",
    "-o",
    "ControlMaster=no",
    "-o",
    "ControlPath=none",
    "-o",
    "RemoteCommand=none",
    "-E",
    "/home/me/.ssh/portico/run/tunnels/preview.log",
    "-R",
    "8080:localhost:3000",
    "--",
    "prod"
  ],
  "log": [
    "Warning: remote port forwarding failed for listen port 8080",
    "Error: remote port forwarding failed for listen port 8080"
  ],
  "schema": 1,
  "tunnel": {
    "container": null,
    "forward": {
      "bind_address": null,
      "bind_port": 8080,
      "description": "remote 8080 → localhost:3000",
      "kind": "remote",
      "spec": "8080:localhost:3000",
      "target_host": "localhost",
      "target_port": 3000
    },
    "host": "prod",
    "name": "preview",
    "reaches": "prod",
    "status": {
      "finished": 1781861043,
      "reason": "Error: remote port forwarding failed for listen port 8080",
      "state": "failed"
    },
    "temporary": false,
    "warnings": []
  }
}
```

## Start and stop

`portico tunnel start <name>... --json` and `portico tunnel stop <name>... --json` report one result per name, in order, each with the tunnel's report as it stands afterwards, so the consumer can redraw without listing again.

<!-- golden: tunnel-start.json -->
```json
{
  "results": [
    {
      "error": {
        "kind": "ssh",
        "message": "the server refused the remote forward on port 8080",
        "next": [
          "the port is in use on the server, or its sshd does not allow remote forwards"
        ]
      },
      "name": "preview",
      "outcome": "failed",
      "pid": null,
      "tunnel": {
        "container": null,
        "forward": {
          "bind_address": null,
          "bind_port": 8080,
          "description": "remote 8080 → localhost:3000",
          "kind": "remote",
          "spec": "8080:localhost:3000",
          "target_host": "localhost",
          "target_port": 3000
        },
        "host": "prod",
        "name": "preview",
        "reaches": "prod",
        "status": {
          "finished": 1781861043,
          "reason": "the server refused the remote forward on port 8080",
          "state": "failed"
        },
        "temporary": false,
        "warnings": []
      },
      "warning": null
    },
    {
      "error": {
        "kind": "unknown-tunnel",
        "message": "no tunnel named nope",
        "next": []
      },
      "name": "nope",
      "outcome": "failed",
      "pid": null,
      "tunnel": null,
      "warning": null
    }
  ],
  "schema": 1
}
```

| Field | Meaning |
|---|---|
| `name` | The tunnel |
| `outcome` | `start`: `started`, `already-running` or `failed`; `stop`: `stopped`, `not-running` or `failed` |
| `pid` | The ssh process for `started` and `already-running`, otherwise `null` |
| `error` | An error object when `outcome` is `failed`, otherwise `null` |
| `tunnel` | The tunnel's report after the action, or `null` when no tunnel has that name |
| `warning` | `start` only: for a `started` container tunnel whose port nothing listens on yet, a message saying connections fail until something does; otherwise `null`. A container tunnel whose container the host cannot reach at all (no answer, no route) is refused before it starts, as a `failed` result |

The exit status is 1 when any result failed. Once names are considered, every failure is a result, even an unreadable tunnels file: each name then fails with that message and `tunnel: null`, while `stop` still stops tunnels Portico has records of. The error document is only for a missing name and for failures before any name is considered. Starting a running tunnel or stopping a stopped one succeeds. On Windows, a Ctrl+C (SIGINT) or SIGTERM during `tunnel start` cancels the start under way: that name, and every name not yet started, fails with the message `SSH operation cancelled`. `stop --all` stops every running tunnel, and reports none when nothing runs:

<!-- golden: tunnel-stop-all.json -->
```json
{
  "results": [],
  "schema": 1
}
```

**Run `start` and `stop` asynchronously.** `start` returns when ssh has established the tunnel or given up, which can take as long as the host's `ConnectTimeout`; `stop` can wait a few seconds for ssh to exit. The document arrives when they finish.

## Tunnel save

`portico tunnel save <name> --json` keeps temporary forward `<name>` as a saved tunnel, named `--name` or by default the temporary name without its leading `_`. A running forward is stopped and the saved tunnel started at once, so connections through it are interrupted for about a second; a failed one is saved without starting. The document gives the saved tunnel's report (the same object as in the list) and a `note`, or `null`:

<!-- golden: tunnel-save.json -->
```json
{
  "note": null,
  "schema": 1,
  "tunnel": {
    "container": null,
    "forward": {
      "bind_address": "127.0.0.1",
      "bind_port": 8080,
      "description": "127.0.0.1:8080 → 172.18.0.4:80",
      "kind": "local",
      "spec": "127.0.0.1:8080:172.18.0.4:80",
      "target_host": "172.18.0.4",
      "target_port": 80
    },
    "host": "prod",
    "name": "web-80",
    "reaches": "prod",
    "status": {
      "state": "stopped"
    },
    "temporary": false,
    "warnings": []
  }
}
```

| Field | Meaning |
|---|---|
| `tunnel` | The saved tunnel's report, after its restart |
| `note` | One line to show once about the saved tunnel, or `null`; none is said now |

The exit status is 1 when the restart failed: the tunnel is saved either way, and its `status` says why it is not running. A name that is not a temporary forward, or a new name already in use, is an error document.

## Forward

`portico forward --on <alias> --port <remote> --json` starts a temporary forward from `127.0.0.1` to port `<remote>` of the host, and with a container name (as `portico shell` takes it), to that port of the container on the host. `--local` chooses the local port; by default it is the remote port when Portico can listen on it, otherwise the next free port above (above the remote port plus 8000 for a port that needs privileges). The document gives the started forward's report:

<!-- golden: forward.json -->
```json
{
  "schema": 1,
  "tunnel": {
    "container": null,
    "forward": {
      "bind_address": "127.0.0.1",
      "bind_port": 5433,
      "description": "127.0.0.1:5433 → localhost:5432",
      "kind": "local",
      "spec": "127.0.0.1:5433:localhost:5432",
      "target_host": "localhost",
      "target_port": 5432
    },
    "host": "prod",
    "name": "_prod-5432",
    "reaches": "prod",
    "status": {
      "pid": 41237,
      "started": 1781860921,
      "state": "running"
    },
    "temporary": true,
    "warnings": []
  }
}
```

Without `--on`, the container is on this machine, which needs no forward: the document lists where each of its ports, or only `--port`, is already reachable (a published port at `127.0.0.1`, and on Linux another port at the container's address):

<!-- golden: forward-here.json -->
```json
{
  "reachable": [
    {
      "address": "127.0.0.1:8080",
      "port": 80
    }
  ],
  "schema": 1
}
```

| Field | Meaning |
|---|---|
| `tunnel` | The started forward's report: `temporary` is `true`, `status.state` `running` |
| `reachable[].port` | The container's port |
| `reachable[].address` | Where this machine reaches it, as `address:port` |

Without `--port` a forward through a host is a `usage` error whose `message` lists the ports the host or container suggests (`--port is required; suggested: 80, 443`), with `next` saying why there are none when they could not be read. A start that fails is an error document of kind `ssh`, and nothing is left behind.

## What is never printed

No key material and no credential: public keys appear only as type, size, fingerprint and comment. No environment variable's value, except the agent socket path. No command line Portico did not build (no `ProxyCommand`, no container command); the one command line printed is the tunnel's own `ssh` invocation. From logs and the output of ssh, agents, docker and pct, only what `portico` prints for people, as one line with terminal control characters removed.

## Versioning

This contract is public: a consumer may be installed separately from Portico and run against another release. Within `schema` 1, a later Portico may:

- add keys to any object (ignore keys you do not know);
- add values to `error.kind`, a warning's `kind`, a backend's `problem` and `via` (treat an unknown value as `other`);
- give `--json` to more commands.

Anything else raises `schema`: removing or renaming a key, changing a value's type or meaning, or adding a value to `status.state`, `outcome`, `availability`, `agent.state`, `ownership`, `target.kind` or `forward.kind`. Portico prints only its current schema. A consumer that finds a `schema` it does not know should say that this Portico is too new (or too old) for it rather than guess.
