---
title: Identities
description: See which SSH keys and agents each host uses and whether they are available, without Portico ever reading a private key.
order: 3
---

`portico show` ends with the identities a host will offer: the agent it uses, then each `IdentityFile` and whether it is available.

```text
Agent: 1Password, ~/.1password/agent.sock, 3 keys
Identity: ~/.ssh/github.pub: in agent (ED25519 SHA256:Zm9vYmFyYmF6cXV4cXV1eGNvcmdlZ3JhdWx0Z2FycGx5 "GitHub")
Identity: ~/.ssh/id_work: missing (no such file)
IdentitiesOnly: yes
```

The TUI shows the same list under a host's details.

## What each state means

| State | Meaning |
|---|---|
| in agent | The host's agent holds the key. Portico matches it by fingerprint, through the `.pub` file. |
| key file | The private key file exists, so ssh can load it, perhaps asking for its passphrase. |
| missing | Neither, with the reason: no such file, or only the public key while the agent does not hold it. |
| unchecked | The path uses a token Portico does not expand, such as `%C`. |

A host without an `IdentityFile` uses OpenSSH's default key files, and only the ones that exist are listed. Without `IdentitiesOnly yes`, ssh also offers the agent's other keys, and `show` names them.

## Keys in 1Password and other agents

Point `IdentityFile` at the public key, and the agent does the rest:

```sh
portico edit github --identity ~/.ssh/github.pub
```

Portico uses the agent the host names with `IdentityAgent`, or the one in `SSH_AUTH_SOCK`. It asks each agent once per command and waits at most 3 seconds, so an agent that is locked is reported as not answering.

## Every key at once

```sh
portico identities
```

This lists each agent Portico knows of with its keys, then every identity file your hosts name or `~/.ssh` holds, whether it is available, and which hosts use it.

## What Portico does with your keys

It never reads a private key, copies one or asks an agent to sign. To show identities it does three things:

- it checks that key files exist;
- it reads public key files with `ssh-keygen -l`;
- it asks agents for their public key list with `ssh-add -l`.

None of this is written to disk.
