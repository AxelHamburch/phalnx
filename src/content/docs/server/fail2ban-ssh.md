---
title: Fail2ban for SSH
description: Fail2ban blocks IP addresses that try too many failed SSH logins.
---

Fail2ban reads the login attempts and blocks an IP address in the firewall if it fails too often. Here you
first set up the protection for SSH. The protection for the web interface comes later in the chapter
[Fail2ban for LNbits](/services/fail2ban-web/).

## Configuration

```bash
sudo nano /etc/fail2ban/jail.local
```

```ini
[DEFAULT]
backend  = systemd
banaction = nftables
bantime  = 1h
findtime = 10m
maxretry = 5
bantime.increment = true
bantime.factor    = 2
bantime.maxtime   = 1w
ignoreip = 127.0.0.1/8 ::1

[sshd]
enabled  = true
port     = __SSH_PORT__
maxretry = 3
```

- A ban first lasts one hour and doubles on repetition, up to one week.
- `port` must be **your** SSH port, otherwise the jail blocks the wrong port.
- `backend = systemd` reads the journal. Jails that read a log file later need their own `backend = auto`.

## Start

```bash
sudo systemctl enable fail2ban
sudo systemctl restart fail2ban
```

Fail2ban has been running since the installation, but still with the default values (port 22). Only the
restart reads your `jail.local`.

## Check

Fail2ban needs a moment until it is ready. Enter the commands afterwards:

```bash
sudo fail2ban-client status sshd
```

```bash
sudo nft list table inet f2b-table | grep dport
```

The second command must show your SSH port. If you get "Failed to access socket", the service was not ready
yet. Repeat the command after a few seconds.

### Test whether a ban takes effect

Only with a test IP, **not** with your own:

```bash
sudo fail2ban-client set sshd banip 203.0.113.7
```

```bash
sudo fail2ban-client set sshd unbanip 203.0.113.7
```

Both commands answer with `1`.

## If you lock yourself out

Only your PC checks the passphrase of your key, the server never sees it. A typo there does not count. Only
logins that reach the server and fail count as failed attempts: a wrong user (for example `root`), a wrong key
or many keys in the SSH agent that are tried one after another. After 3 such attempts in 10 minutes your IP is
blocked for one hour, and SSH no longer responds.

Then you log in through the provider's **web console** (see
[Emergency and troubleshooting](/operations/emergency/)) and lift the ban:

```bash
sudo fail2ban-client status sshd
sudo fail2ban-client set sshd unbanip <your IP>
```

Your IP is listed under `Banned IP list`. If you do not know it, lift all bans:
`sudo fail2ban-client unban --all`.

Continue with the [automatic updates](/server/auto-updates/).
