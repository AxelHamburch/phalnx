---
title: Nightly backup
description: Back up the databases of phoenixd, Alby Hub and LNbits every night, name them by date and time and keep them in a rotating store.
---

This chapter is **optional**, but strongly recommended. Every night at **02:00** a backup is created that is named
by date and time, for example `phalnx-2026-11-14_02-00.tar.gz`. That way you also recognize backups you trigger by
hand. They are kept in the folder **`/var/backups/phalnx`** on the server. The backup saves

- **phoenixd** (`~/.phoenix`, with seed and configuration),
- **Alby Hub** (`~/data` and `albyhub.env`),
- **LNbits** (`~/lnbits/data` with the database and the extensions, plus the `.env`),
- **Caddy** (the `Caddyfile` and the file with the password hash of the admin protection),
- **Fail2ban** (the settings for SSH and the filters and jails for LNbits).

The backups are kept in a **rotating store**: the last 14 are kept (manual backups count too), the oldest one is
deleted each time. That way the storage does not grow endlessly.

:::caution[This does not protect against a server failure]
The backups are **on the server itself**. They help with an operating mistake, a faulty update or a damaged
database. If the server is lost, they are gone with it. They also contain the **seed** and all passwords in
**plain text**. **Never** copy them off the server **unencrypted**. The next chapter
[Saving backups externally](/optional/backup-external/) shows how to get them onto your PC encrypted.
:::

The chapters on this topic:

1. **Nightly backup** (this chapter): set up the backup on the server.
2. [Saving backups externally](/optional/backup-external/): encrypt and download to your own PC.
3. [Saving backups in AWS](/optional/backup-aws/): upload the encrypted copy to an AWS bucket every night.
4. [Restoring external backups](/optional/backup-restore/): play a backup back onto the server.

## How the backup works

- The databases (SQLite) are backed up **while running**, without stopping a service. That is what
  `sqlite3 … .dump` is for, which delivers a **consistent state**. This matters, because a simply copied database
  can be damaged in the middle of a write.
- The database is read as the service's user (`ulnbits` etc.). That way the backup does not create files that
  later get in the service's way.
- All other files (for example `seed.dat`, configuration) are copied.
- The archive belongs to `root` and is readable only by `root` (permissions `600`, folder `700`).
- The finished archive is first created under a temporary name and only renamed at the end. So an aborted backup
  never replaces a good one.

## Preparation

The `sqlite3` program is missing on a fresh Ubuntu:

```bash
sudo apt install -y sqlite3
```

## The script

```bash
sudo nano /usr/local/sbin/phalnx-backup
```

```bash title="/usr/local/sbin/phalnx-backup"
#!/bin/bash
# Nightly backup of phoenixd, Alby Hub and LNbits (rotating store)
set -euo pipefail
umask 077

DEST=/var/backups/phalnx
KEEP=14
NAME="phalnx-$(date +%F_%H-%M)"

mkdir -p "$DEST"
STAGE=$(mktemp -d "$DEST/.stage.XXXXXX")
trap 'rm -rf "$STAGE"' EXIT

# backup_dir <name> <source folder> [<more files> ...]
backup_dir() {
  local name=$1 src=$2
  shift 2
  local out="$STAGE/$name"
  mkdir -p "$out"

  # Copy all files except the databases
  tar -C "$src" --exclude='*.sqlite' --exclude='*.sqlite3' --exclude='*.db' \
      --exclude='*-wal' --exclude='*-shm' -cf - . | tar -C "$out" -xf -

  # Back up databases as a consistent SQL dump (as the owner of the file)
  while IFS= read -r -d '' db; do
    rel=${db#"$src"/}
    mkdir -p "$out/$(dirname "$rel")"
    runuser -u "$(stat -c %U "$db")" -- sqlite3 "$db" .dump | gzip > "$out/$rel.sql.gz"
  done < <(find "$src" -type f \( -name '*.sqlite' -o -name '*.sqlite3' -o -name '*.db' \) -print0)

  # Add single configuration files
  for f in "$@"; do cp -p "$f" "$out/"; done
}

# backup_files <name> <file> [<file> ...]: back up single configuration files
backup_files() {
  local name=$1
  shift
  mkdir -p "$STAGE/$name"
  for f in "$@"; do
    if [ -e "$f" ]; then cp -p "$f" "$STAGE/$name/"; else echo "Missing: $f" >&2; fi
  done
}

backup_dir phoenixd /home/uphoenixd/.phoenix
backup_dir albyhub  /home/ualbyhub/data /home/ualbyhub/albyhub.env
backup_dir lnbits   /home/ulnbits/lnbits/data /home/ulnbits/lnbits/.env
backup_files caddy  /etc/caddy/Caddyfile /etc/systemd/system/caddy.service.d/override.conf
backup_files fail2ban /etc/fail2ban/jail.local /etc/fail2ban/jail.d/lnbits.local \
  /etc/fail2ban/filter.d/lnbits-auth.conf /etc/fail2ban/filter.d/lnbits-admin.conf

# Write the archive under a temporary name, rename only at the end
tar -C "$STAGE" -czf "$DEST/$NAME.tar.gz.part" .
mv "$DEST/$NAME.tar.gz.part" "$DEST/$NAME.tar.gz"

# Rotating store: keep only the newest $KEEP archives
ls -1 "$DEST"/phalnx-*.tar.gz | sort | head -n -"$KEEP" | xargs -r rm -f --

echo "Backup done: $NAME.tar.gz"
```

Set permissions:

```bash
sudo chown root:root /usr/local/sbin/phalnx-backup
sudo chmod 700 /usr/local/sbin/phalnx-backup
```

How many backups are kept is set at the top in `KEEP=14`. Change the number if you want to keep more or fewer days.
If you do not want to back up a service, delete the matching `backup_dir …` or `backup_files …` line. You add more
configuration files the same way in another `backup_files` line. The Fail2ban line only backs up the files created
in this guide. If you have not set up Fail2ban, or only for SSH, leave the line anyway: the script only reports
missing files as `Missing: …` and backs up the rest.

The `override.conf` file is created with `systemctl edit caddy` and contains the hash of the Caddy password. Treat
it like a secret. If a file is missing, the script writes `Missing: …` to the log and backs up the rest.

## Schedule at 02:00

A systemd timer starts the script every night:

```bash
sudo nano /etc/systemd/system/phalnx-backup.service
```

```ini title="/etc/systemd/system/phalnx-backup.service"
[Unit]
Description=Nightly backup of phoenixd, Alby Hub and LNbits

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/phalnx-backup
Nice=10
IOSchedulingClass=idle
```

```bash
sudo nano /etc/systemd/system/phalnx-backup.timer
```

```ini title="/etc/systemd/system/phalnx-backup.timer"
[Unit]
Description=Backup every night at 02:00

[Timer]
OnCalendar=*-*-* 02:00:00
Persistent=true

[Install]
WantedBy=timers.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now phalnx-backup.timer
```

The time applies in the **server's time zone** (see [First login](/server/first-login/)). `Persistent=true`
catches up on a missed backup if the server was off at 02:00. The time is before the
[automatic updates](/server/auto-updates/) (`__UPDATE_TIME__`) and the reboot (`__REBOOT_TIME__`). That way the
backup is never interrupted by a reboot.

## Check

Trigger the backup once by hand:

```bash
sudo systemctl start phalnx-backup.service
```

Depending on the amount of data this takes a few seconds. Then you see the result:

```bash
sudo ls -lh /var/backups/phalnx
```

A file `phalnx-<date>_<time>.tar.gz` with permissions `-rw-------` and owner `root` must appear. The result is
always in `/var/backups/phalnx`. The folder belongs to `root` and is locked for others (`700`). That is why every
command there needs `sudo`, and a wildcard like `*` only works inside `sudo bash -c '…'`. The content shows that all
services are included and the databases were backed up too:

```bash
sudo bash -c 'tar -tzf "$(ls -1 /var/backups/phalnx/phalnx-*.tar.gz | tail -n 1)" | grep -E "sql.gz|seed|.env|Caddyfile"'
```

Under `phoenixd/`, `albyhub/` and `lnbits/` you should see at least one file ending in `.sql.gz` each, plus
`seed.dat` for phoenixd, `Caddyfile` for Caddy and `jail.local` for Fail2ban. The command takes the newest archive.
The names of the databases depend on the programs. If one is missing, the backup is incomplete.

You check the schedule and last night's run like this:

```bash
systemctl list-timers phalnx-backup.timer
sudo journalctl -u phalnx-backup --since "2 days ago" --no-pager
```

The log must say `Backup done`. If there is an error, the backup is not running. Look the day after the setup and
then now and then, just like the [check of the updates](/operations/updates/#ubuntu-and-the-packages).

## Test a backup

A backup you have never tested is not a backup. Unpack the newest one into a **test folder** and check whether the
LNbits database can be restored. This changes nothing on the running system:

```bash
sudo mkdir -p /root/restore-test
sudo bash -c 'tar -xzf "$(ls -1 /var/backups/phalnx/phalnx-*.tar.gz | tail -n 1)" -C /root/restore-test'
sudo ls /root/restore-test/lnbits
```

```bash
sudo bash -c 'gunzip -c /root/restore-test/lnbits/database.sqlite3.sql.gz | sqlite3 /root/restore-test/test.sqlite3'
sudo sqlite3 /root/restore-test/test.sqlite3 "PRAGMA integrity_check;"
```

`ok` must appear. Then clean up, because the test folder contains secrets:

```bash
sudo rm -rf /root/restore-test
```

## Does the phoenixd backup make sense?

It is useful, but **not for restoring**. The seed is the real way to recover, and you have it in the password
manager and on paper. The backup helps with these things:

- It contains `phoenix.conf` with your settings.
- It contains the **payment history** (the database). You need it for accounting and for tracing things.

The price: the seed is additionally in every backup in plain text. That is one more reason to take the archives off
the server **only encrypted**. If you do not want that, remove the `backup_dir phoenixd …` line from the script.
Then you only back up Alby Hub, LNbits and Caddy. The seed stays in the password manager and on paper.

## If it does not work

| Problem | Cause and fix |
|---|---|
| `sudo ls` does not show the folder or it is empty | The script failed, then there is no archive. The log names the reason: `sudo journalctl -u phalnx-backup -n 30 --no-pager` |
| You want to see the error message directly | Start the script without systemd: `sudo /usr/local/sbin/phalnx-backup`. `sudo bash -x /usr/local/sbin/phalnx-backup` shows more details. |
| `sqlite3: command not found` | The program is missing: `sudo apt install -y sqlite3` |
| `Permission denied` at start | Set permissions (`chmod 700`, `chown root:root`), see the section "The script" |
| `No such file or directory` for a source folder | The service has a different name on your system or is not installed. Adjust the path or delete the line. |
| `Missing: …` in the log | A single file does not exist, the rest is backed up. |

## Keep an eye on space

A backup is as large as the data, times 14. Check the free space now and then:

```bash
df -h /
sudo du -sh /var/backups/phalnx
```

If a database grows large, lower `KEEP`.

Continue with [Saving backups externally](/optional/backup-external/).
