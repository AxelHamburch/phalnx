---
title: Checklist
description: A list of commands to check after the setup and after every major change whether the hardening still holds.
---

Each block shows whether one part of the hardening still holds. Enter the commands one after the other and
compare with the expectation below. Repeat the checklist after every major change.

## SSH login

Keys only, no root, only the admin user, your port:

```bash
sudo sshd -T | grep -E '^(port|permitrootlogin|passwordauthentication|allowusers) '
```

Expected: `port __SSH_PORT__`, `permitrootlogin no`, `passwordauthentication no`, `allowusers __ADMIN_USER__`.
This output shows what SSH actually uses. There is nothing more to check here.

:::note
The SSH files may contain several `PasswordAuthentication` lines. With SSH the **first value read** wins, and
your file `00-hardening.conf` is read before the main file. The output of `sshd -T` is always what counts.
:::

## Users

Who has a shell, who is root, who may use `sudo`:

```bash
getent passwd | grep -E '__ADMIN_USER__|bash$'
```

Only `__ADMIN_USER__` and `root` may have a real shell (`/bin/bash`). The service users have
`/usr/sbin/nologin`.

```bash
sudo awk -F: '($3==0){print}' /etc/passwd
getent group sudo
```

Only `root` has UID 0. Only `__ADMIN_USER__` is in the `sudo` group.

## File permissions of the secrets

```bash
sudo find /home -maxdepth 3 \( -name '*.env' -o -name 'seed.dat' -o -name 'phoenix.conf' \) -exec ls -l {} \;
```

All files found must have `-rw-------` (`600`), the owner is the respective service user.

## Ports and firewall

```bash
sudo ss -tulpn
```

On all addresses (`0.0.0.0` or `*`) only `sshd` on `__SSH_PORT__` and `caddy` on 80 and 443 may listen. Ports
9740, 5000 and 7777 listen only on `127.0.0.1`.

- **Alby Hub (8029)** listens on `*:8029` in this version. That is fine as long as the firewall blocks the port
  (the outside test below), but then the protection depends on `ufw` alone.
- Ports 53 (DNS) and 2019 (Caddy administration) are local only.
- That Caddy also shows `udp 443` is normal (HTTP/3). `ufw` only lets TCP in from outside.

```bash
sudo ufw status verbose
```

Expected: `active`, incoming only `__SSH_PORT__`, 80 and 443 are allowed.

From outside, you check on your PC that the service ports are closed:

```powershell
Test-NetConnection __SERVER_IP__ -Port 9740
Test-NetConnection __SERVER_IP__ -Port 8029
```

Both must show `TcpTestSucceeded : False`. As a cross-check, `-Port __SSH_PORT__` must show `True`.

In **Git Bash** (and on Linux) the same test works with built-in tools:

```bash
timeout 3 bash -c '</dev/tcp/__SERVER_IP__/9740' && echo OPEN || echo CLOSED
timeout 3 bash -c '</dev/tcp/__SERVER_IP__/8029' && echo OPEN || echo CLOSED
```

On **macOS** (there is no `timeout` there, but `nc`):

```bash
nc -z -w 3 __SERVER_IP__ 9740 && echo OPEN || echo CLOSED
nc -z -w 3 __SERVER_IP__ 8029 && echo OPEN || echo CLOSED
```

Both lines must show `CLOSED`. As a cross-check, the same command with port `__SSH_PORT__` must show `OPEN`.

## Services and protection

```bash
systemctl is-active fail2ban ufw unattended-upgrades nft-local phoenixd relay albyhub lnbits caddy
```

Every line must be `active`.

```bash
sudo fail2ban-client status
```

The list must contain `sshd`, `lnbits-auth` and `lnbits-admin`.

```bash
sudo journalctl -p err -b --no-pager | tail -20
```

Shows errors since boot. There should be nothing unusual.

Optionally systemd rates how well the sandbox of the services is secured:

```bash
for s in phoenixd relay albyhub lnbits; do sudo systemd-analyze security $s --no-pager | tail -1; done
```

`5.1 MEDIUM` is expected for all four services. Much worse (for example `8.3 EXPOSED`) means: sandbox lines are
missing from the service file.

## Find surprises

Nothing may run that you did not set up yourself. Two commands show hidden schedules and self-created services:

```bash
sudo ls /etc/cron.d /var/spool/cron/crontabs
find /etc/systemd/system -maxdepth 1 -name '*.service' -type f
```

Expected:
- **Cron:** only system entries like `e2scrub_all` and `kernel` in `/etc/cron.d`, the `crontabs` folder is empty.
- **Services:** exactly your five: `albyhub`, `lnbits`, `nft-local`, `phoenixd` and `relay`.

Look at everything else: `sudo cat /etc/cron.d/<name>` or `systemctl cat <name>`.

## Summary of the tests

| Test | Expectation |
|---|---|
| SSH as `root` | refused |
| SSH with password | refused |
| SSH as `uphoenixd` or `ualbyhub` | refused |
| Port 22 | closed |
| 9740, 8029, 5000, 7777 from outside | closed |
| `sudo -u ulnbits curl -m 3 http://127.0.0.1:9740/getinfo` | fails (connection refused) |
| `sudo -u ualbyhub curl -m 3 http://127.0.0.1:9740/getinfo` | `401` |
| `sudo -u ualbyhub ls /home/uphoenixd` | Permission denied |
| `sudo -u ulnbits ls /home/ualbyhub` | Permission denied |
| `sudo ss -tlnp \| grep 7777` | `127.0.0.1:7777` |
| `sudo nft list table inet local` | the four rules are there |
| `sudo ufw status` | active, only `__SSH_PORT__`, 80 and 443 |
| `sudo fail2ban-client status sshd` | running, port `__SSH_PORT__` |

## Keep the result

If you want to compare the results later, save the most important ones to a file:

```bash
{ sudo sshd -T | grep -E '^(port|permitrootlogin|passwordauthentication|allowusers) '; sudo ss -tulpn; sudo ufw status verbose; systemctl is-active fail2ban ufw unattended-upgrades nft-local phoenixd relay albyhub lnbits caddy; } > ~/check_$(date +%F).txt
```

You compare two files with `diff ~/check_<old-date>.txt ~/check_<new-date>.txt`. That way you notice when
something has changed, for example a new open port.
