---
title: Restoring external backups
description: Decrypt an encrypted backup on the PC, upload it to the server and restore LNbits from it.
---

You only need this chapter in an emergency, for example after a failed update, a damaged database or on a **new
server**. It requires the chapters [Nightly backup](/optional/backup/) and
[Saving backups externally](/optional/backup-external/).

The route: the encrypted backup is decrypted on the **PC** (that is where your secret key is), uploaded to the
server via SSH and unpacked there. That way the secret key never gets onto a server.

:::tip[Is the backup still on the server?]
Then you do not need parts 1 and 2. Unpack the archive directly from `/var/backups/phalnx` (part 3) and continue
with part 4.
:::

## 1. Decrypt (on the PC)

On your PC, in the folder with the `.age` file and the key file. Insert the name of **your** file. In the commands
of this chapter, `YYYY-MM-DD_HH-MM` stands for year, month, day, hour and minute of the backup. Replace it
everywhere with the date from your file name, for example `2026-11-22_16-27`. `dir *.age` (PowerShell) or
`ls *.age` (Git Bash) shows the real name:

```bash
age -d -i phalnx-backup-key.txt -o phalnx-YYYY-MM-DD_HH-MM.tar.gz phalnx-YYYY-MM-DD_HH-MM.tar.gz.age
```

If `age` reports that it cannot open `phalnx-backup-key.txt`, the key file is in a different folder. Then give its
full path (`-i "C:\path\to\phalnx-backup-key.txt"`). If it is no longer there, create it again with
`notepad phalnx-backup-key.txt` and paste the content from the password manager.

The decrypted archive is created. It again contains the seed and all passwords in plain text. Delete it as soon as
you no longer need it.

## 2. Upload to the server

On your PC:

```powershell
scp -P __SSH_PORT__ -i $HOME/.ssh/__SSH_KEY__ phalnx-YYYY-MM-DD_HH-MM.tar.gz __ADMIN_USER__@__SERVER_IP__:
```

The file lands in the home directory of `__ADMIN_USER__`. SSH transfers it encrypted.

## 3. Unpack (on the server)

From an uploaded file. Delete it right afterwards:

```bash
sudo mkdir -p /root/restore
sudo tar -xzf ~/phalnx-YYYY-MM-DD_HH-MM.tar.gz -C /root/restore
rm ~/phalnx-YYYY-MM-DD_HH-MM.tar.gz
```

Or from a backup that is on the server (`sudo ls -1 /var/backups/phalnx` shows all):

```bash
sudo mkdir -p /root/restore
sudo tar -xzf /var/backups/phalnx/phalnx-YYYY-MM-DD_HH-MM.tar.gz -C /root/restore
```

The `/root/restore` folder now contains `phoenixd/`, `albyhub/`, `lnbits/`, `caddy/` and `fail2ban/`.

## 4. Restore LNbits

As an example, the LNbits database. First LNbits is stopped:

```bash
sudo systemctl stop lnbits
```

Then the broken database is set aside and the backed-up one is loaded:

```bash
D=/home/ulnbits/lnbits/data
sudo mv $D/database.sqlite3 $D/database.sqlite3.broken
sudo rm -f $D/database.sqlite3-wal $D/database.sqlite3-shm
sudo bash -c "gunzip -c /root/restore/lnbits/database.sqlite3.sql.gz | sqlite3 $D/database.sqlite3"
sudo chown ulnbits:ulnbits $D/database.sqlite3
sudo systemctl start lnbits
```

Then check in the log that LNbits starts:

```bash
sudo journalctl -u lnbits -n 50 --no-pager
```

You restore the extensions (`ext_*.sqlite3`) the same way, each with its file name.

## 5. Clean up

The `/root/restore` folder contains secrets. Delete it, the `.broken` file and, on the PC, the decrypted archive:

```bash
sudo rm -rf /root/restore
sudo rm -f /home/ulnbits/lnbits/data/database.sqlite3.broken
```

:::danger[Do not restore phoenixd from an old backup]
An **old state** of the phoenixd data can make the channel state outdated, and that can lead to losses. The
**seed** is the way to recover: with it you restore phoenixd on a new server. The phoenixd backup mainly serves to
save `seed.dat` and the configuration. Only restore the phoenixd database if you know exactly what you are doing.
:::

## Alby Hub, Caddy and other files

You restore Alby Hub and the configuration files following the same pattern: stop the service, put the file from
`/root/restore` in its place (rebuild databases from the `.sql.gz` file with `sqlite3`), set the owner and start the
service. The `Caddyfile` and the file with the password hash are in `/root/restore/caddy/`. Copy them to
`/etc/caddy/Caddyfile` and `/etc/systemd/system/caddy.service.d/override.conf`, then run
`sudo systemctl daemon-reload` and `sudo systemctl restart caddy`.

The Fail2ban files are in `/root/restore/fail2ban/`, all directly in this one folder. They belong in these places:

```bash
sudo cp /root/restore/fail2ban/jail.local /etc/fail2ban/jail.local
sudo cp /root/restore/fail2ban/lnbits.local /etc/fail2ban/jail.d/lnbits.local
sudo cp /root/restore/fail2ban/lnbits-auth.conf /root/restore/fail2ban/lnbits-admin.conf /etc/fail2ban/filter.d/
sudo systemctl restart fail2ban
```
