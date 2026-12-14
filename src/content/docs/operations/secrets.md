---
title: Secrets and backups
description: How you protect seed, passwords and keys, and how you create backups so they do no harm.
---

The server holds things that can move money. This chapter sums up how you protect them.

## The phoenixd seed

- Back up the **seed offline**: on paper, not on the server, not in a cloud. Whoever has the seed has the money.
- On the server it lives only with `uphoenixd` (`seed.dat`, permissions `600`). No other service gets it.

## Passwords and credentials

- Passwords only in files with `chmod 600`, never in scripts and never in the shell history.
- **Never** put credentials in a chat, in screenshots or in a Git repository.
- All passwords belong in the password manager: admin password, passphrase of the SSH key, unlock password of
  Alby Hub, password of the Caddy admin protection, LNbits admin.
- Check regularly which keys are allowed to log in. Only yours may be in there:

  ```bash
  ls -la ~/.ssh/
  cat ~/.ssh/authorized_keys
  ```

## No unnecessary keys

- **No access keys with full access** on the server, for example for cloud storage. If you need one for
  backups, create a dedicated access that may only write to **one** location (no reading, no deleting). Then a
  thief can neither read nor delete the backups.
- The server holds no keys that may do more than necessary.

## Backups

- **Encrypt backups before they leave the server** (for example with `age` or `gpg`). Otherwise they contain the
  seed and the passwords in plain text. The chapter [Nightly backup](/optional/backup-external/) shows how to do
  this with `age`.
- Above all, back up `phoenixd` (`~/.phoenix`), the data of Alby Hub (`~/data`) and that of LNbits
  (`~/lnbits/data`).
- Do not keep backups you create before an update (see [Running updates](/operations/updates/)) longer than
  necessary. They contain the same secrets as the originals. You find the cleanup command at the end of
  [Running updates](/operations/updates/#clean-up-backups-after-the-update).
- **Snapshots** at the provider also contain secrets. Do not keep them unprotected.

## Little balance on the server

What is not needed lives elsewhere (cold storage). That limits the damage if something does go wrong. The
budget of the LNbits NWC connection serves the same purpose.
