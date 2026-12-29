---
title: Adopt and export
description: Move hosts from your own SSH config into Portico and back, with an exact preview of both files before anything changes.
order: 6
---

Portico never edits a host in your own SSH files. To edit one in Portico, **adopt** it: its block moves into `~/.ssh/portico/config`, comments included. **Export** moves it back.

`ssh <alias>` behaves exactly the same before and after.

## Adopt a host

```sh
portico adopt bastion
```

Portico shows both files first, line by line, and asks:

```diff
~/.ssh/portico/config
  +3: # Office gateway
  +4: Host bastion
  +5:     HostName bastion.example.com
  +6:     User deploy
  +7:     IdentityFile ~/.ssh/id_ed25519
  +8: 

~/.ssh/config
  -2: # Office gateway
  -3: Host bastion
  -4:     HostName bastion.example.com
  -5:     User deploy
  -6:     IdentityFile ~/.ssh/id_ed25519
  -7: 
Adopt 1 host? [y/N]
```

Without a name, `portico adopt` opens a checklist: `Space` marks a host, `a` marks all, `/` filters, `Enter` goes on. In the TUI, press `m` on a host.

`--all` takes every host that can move, and `--yes` skips the question. A script has to pass `--yes`, with names or `--all`.

## Which hosts can move

Only simple blocks, where nothing can change by moving them:

- one plain alias, declared once;
- only `HostName`, `User`, `Port`, `IdentityFile` and `ProxyJump`;
- in a file you own and can write;
- and OpenSSH reports the same effective configuration after the move.

Every other host is listed with the reason it can't be adopted.

## Move hosts back

```sh
portico export bastion
portico export --all
```

They go into `~/.ssh/config`, below the Portico include and any global options that follow it, with the same preview and the same options.

## If something goes wrong

Each file is backed up beside the original while the move runs, and the backup is deleted once it has succeeded. If anything fails, both files are restored. If your configuration changed after the preview, nothing is written and you run the command again.
