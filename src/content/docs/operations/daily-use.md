---
title: Daily use
description: The commands for day-to-day operation at a glance, from logging in through status and logs to changing Caddy.
---

This page is meant for looking things up. It holds the commands you need again and again in operation and
quickly forget.

- [Getting onto the server](#getting-onto-the-server)
- [Alby Hub through the tunnel](#alby-hub-through-the-tunnel)
- [Quick check: is everything running?](#quick-check-is-everything-running)
- [Controlling services](#controlling-services)
- [Viewing logs](#viewing-logs)
- [Changing Caddy](#changing-caddy)
- [SSH logins and bans](#ssh-logins-and-bans)
- [State of the server](#state-of-the-server)
- [Regularly](#regularly)
- [Snapshots](#snapshots)
- [When changing SSH or the firewall](#when-changing-ssh-or-the-firewall)

## Getting onto the server

With the short name from the `.ssh\config` file (see [Short name on your PC](/server/ssh-hardening/#handy-a-short-name-on-your-pc)):

```powershell
ssh __HOSTNAME__
```

Without the short name, with all details:

```powershell
ssh -p __SSH_PORT__ -i $HOME/.ssh/__SSH_KEY__ __ADMIN_USER__@__SERVER_IP__
```

If neither works, you get onto the server through the provider's **web console**, see
[Locked out](/operations/emergency/#locked-out-the-web-console).

## Alby Hub through the tunnel

Alby Hub cannot be reached from outside. You open it through an SSH tunnel. For that, start in a **separate
window** on your PC:

```powershell
ssh -N -L 8029:127.0.0.1:8029 __HOSTNAME__
```

The window stays empty and must remain open. As long as it is open, you reach Alby Hub in the browser at
`http://localhost:8029`.

**Ctrl+C** closes the tunnel. If you entered the tunnels as `LocalForward` in `.ssh\config`, `ssh __HOSTNAME__`
already opens them. A second tunnel then reports `Address already in use`. More on this in the chapter
[SSH tunnel](/services/tunnel/).

## Quick check: is everything running?

```bash
systemctl is-active phoenixd relay albyhub lnbits caddy fail2ban nft-local
```

Seven times `active` means good. If `failed` or `activating` appears anywhere, look at that service with the
commands below.

**Errors of the last hour** in all services, at most five lines each:

```bash
for d in phoenixd relay albyhub lnbits caddy; do echo "== $d =="; sudo journalctl -u $d --since "1 hour ago" --no-pager | grep -iE "error|fatal|panic" | grep -v " 404: " | tail -n 5; done
```

If nothing appears under a service, there were no errors. The command hides lines like
`ERROR | 404: /administrator/ 404: Not Found`. LNbits writes them when bots search your domain for admin pages
of other systems (Joomla, Typo3 and others). This happens to every public domain and is harmless.

## Controlling services

| Service | Name for the commands |
|---|---|
| phoenixd | `phoenixd` |
| Local relay (strfry) | `relay` |
| Alby Hub | `albyhub` |
| LNbits | `lnbits` |
| Caddy | `caddy` |
| Fail2ban | `fail2ban` |
| Port rules | `nft-local` |

Insert the name instead of `<service>`:

| Task | Command |
|---|---|
| Status | `sudo systemctl status <service> --no-pager` |
| Restart | `sudo systemctl restart <service>` |
| Stop | `sudo systemctl stop <service>` |
| Start | `sudo systemctl start <service>` |
| Start at boot | `sudo systemctl enable <service>` |
| After changing a `.service` file | `sudo systemctl daemon-reload`, then restart |

Good to know:

- If you start everything by hand, keep the order: `phoenixd`, `relay`, `albyhub`, `lnbits`.
- LNbits waits 5 seconds at every start. That is why the command only returns afterwards.
- You change Caddy with `reload` instead of `restart`, see [Changing Caddy](#changing-caddy).
- After a change, reload the port rules with `sudo systemctl reload nft-local`.

## Viewing logs

The last 50 lines of a service:

```bash
sudo journalctl -u <service> -n 50 --no-pager
```

Follow live, stop with **Ctrl+C**:

```bash
sudo journalctl -u <service> -f
```

Errors since the last server start, from all services:

```bash
sudo journalctl -p err -b --no-pager | tail -20
```

### Looking at a time range

With `--since` (from) and `--until` (to) you narrow the log down to date and time. Replace the example values
with your range, the format is `YYYY-MM-DD HH:MM`:

```bash
sudo journalctl -u <service> --since "2026-12-14 18:00" --until "2026-12-14 19:30" --no-pager
```

Without `--until` it goes up to now. Instead of a date, both also understand values like `"today"`,
`"yesterday"`, `"30 min ago"` or `"2 hours ago"`. Without `-u <service>` you see all services in the same time
range. That helps when you do not know where an error comes from. If the output is long, append `| tail -n 50` or
leave out `--no-pager` and scroll with the arrow keys (quit with `q`).

### Checking the system time

The times in the log and for `--since` are the **local time of the server**. Which one that is, shows:

```bash
timedatectl
```

Three lines matter: `Local time` is the server's clock, `Time zone` must show `__TIMEZONE__` and
`System clock synchronized` must be `yes`. If the time zone is wrong, set it as in
[First login](/server/first-login/). A wrong clock does not only make the log useless. Certificates and
Lightning also need the correct time.

Depending on the service there are particularities:

**phoenixd and LNbits:** The commands above are enough. The chapter
[Running updates](/operations/updates/#lnbits) shows the LNbits history over time.

**Alby Hub:** It writes one line for every request from the interface. You filter them out:

```bash
sudo journalctl -u albyhub -n 200 --no-pager | grep -v "handled API request" | tail -n 30
```

**Relay:** It writes one line for every connection. Only look into it for a concrete problem.

**Caddy:** The journal shows start, certificates and configuration errors:

```bash
sudo journalctl -u caddy -n 50 --no-pager
```

The requests to LNbits are in a separate file. This command shows the last 20 as IP address, method, address and
status code:

```bash
sudo tail -n 20 /var/log/caddy/access.log | sed -E 's/.*"remote_ip":"([^"]*)".*"method":"([^"]*)".*"uri":"([^"]*)".*"status":([0-9]+).*/\1 \2 \3 \4/'
```

**Fail2ban:** Bans and unbans:

```bash
sudo tail -n 30 /var/log/fail2ban.log
```

## Changing Caddy

1. Create a backup:

   ```bash
   sudo cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak
   ```

2. Edit, save with Ctrl+X, Y, Enter:

   ```bash
   sudo nano /etc/caddy/Caddyfile
   ```

3. Validate. The command inserts a throwaway hash for the check, you do not need your real hash for it. At the
   end it must say `Valid configuration`:

   ```bash
   sudo -u caddy env LNBITS_ADMIN_HASH="$(caddy hash-password --plaintext test)" caddy validate --config /etc/caddy/Caddyfile
   ```

4. Apply, without the site going down briefly:

   ```bash
   sudo systemctl reload caddy
   ```

   No output means fine. If `Job for caddy.service failed` appears, the **old** configuration keeps running. The
   reason is shown by `sudo journalctl -u caddy -n 20 --no-pager`. Fix the file or restore the backup with
   `sudo cp /etc/caddy/Caddyfile.bak /etc/caddy/Caddyfile`.

`reload` only reloads the Caddyfile. You need a **restart** with `sudo systemctl restart caddy` after an update of
Caddy and after a new password hash in `sudo systemctl edit caddy` (run `sudo systemctl daemon-reload` first). If
the Caddyfile is faulty at the restart, Caddy does not start and LNbits is offline. So check with step 3 first.

The warning `Caddyfile input is not formatted` is not an error. If you want to get rid of it:
`sudo caddy fmt --overwrite /etc/caddy/Caddyfile`.

## SSH logins and bans

**Who has logged in?** This is the most important question. Every line is a successful login, every tunnel too.
Unknown IP addresses are a warning sign:

```bash
sudo journalctl -u ssh --since "7 days ago" --no-pager | grep "Accepted"
```

**How many attacks were there?** Fail2ban counts failed attempts ("Total failed") and bans ("Total banned"):

```bash
sudo fail2ban-client status sshd
```

**The attempts in detail**, from the last day:

```bash
sudo journalctl -u ssh --since "1 day ago" --no-pager | grep -E "Invalid user|preauth" | tail -n 20
```

Because passwords are switched off, `Failed password` never appears there. Bots show up as `Invalid user` or with
`[preauth]`. Only a few reach your own SSH port, so a short or empty output is normal. Lines with
`banner exchange: … invalid format` come from port scanners that do not speak SSH at all. They are harmless.

**Managing bans:**

| Task | Command |
|---|---|
| Show all jails | `sudo fail2ban-client status` |
| Unban an IP for SSH | `sudo fail2ban-client set sshd unbanip <IP>` |
| Unban an IP for LNbits | `sudo fail2ban-client set lnbits-auth unbanip <IP>` (or `lnbits-admin`) |
| Lift all bans | `sudo fail2ban-client unban --all` |

More on this in [Fail2ban for LNbits](/services/fail2ban-web/#unban-and-monitor).

## State of the server

| Question | Command |
|---|---|
| Is the disk full? | `df -h /` |
| Is there enough memory? | `free -h` |
| How long has the server been running, how high is the load? | `uptime` |

### Which ports are open?

```bash
sudo ss -tlnp
```

The **Local Address** column shows for whom a port is open:

- **`0.0.0.0`, `*` or `[::]`** in front of the port means: open to the internet. Only your SSH port
  (`__SSH_PORT__`) and Caddy's 80 and 443 may be like that.
- **`127.0.0.…`** means: reachable only from the server itself. That is how it must be for all others:

| Port | Service |
|---|---|
| `127.0.0.1:5000` | LNbits |
| `127.0.0.1:8029` | Alby Hub |
| `127.0.0.1:9740` | phoenixd |
| `127.0.0.1:7777` | Relay |
| `127.0.0.53:53`, `127.0.0.54:53` | Ubuntu's DNS, part of the system |

If a service from the table is on `0.0.0.0`, it would be reachable from the internet as soon as the firewall has a
gap. Then check its configuration.

### Is a reboot pending after updates?

```bash
ls /var/run/reboot-required
```

`No such file or directory` is the good answer: no reboot is pending. If the file exists, the automation reboots
the server at `__REBOOT_TIME__`, see [Automatic updates](/server/auto-updates/).

### Watching live with htop

```bash
htop
```

It continuously shows processors, memory, swap and the processes using the most. With `F6` you sort (for
example by `PERCENT_MEM`), with `q` you quit. If the program is missing, install it with
`sudo apt install -y htop`.

Do not be surprised if LNbits or phoenixd appear many times in the list. The green lines are **threads** of one
process, they share the same memory. **Shift+H** hides them, then every program appears only once. **F5** turns
on the tree view. There you see, for example, that LNbits consists of two processes: a supervisor that restarts
it when needed, and below it the actual web server.

## Regularly

- **Ubuntu updates** run automatically. Now and then check that the automation is working, see
  [Running updates](/operations/updates/#ubuntu-and-the-packages).
- **Watch for new versions** of phoenixd, Alby Hub, LNbits and the relay and update according to the release
  notes.
- **After major changes:** repeat the [checklist](/operations/checklist/).
- **Look at the bans:** `sudo fail2ban-client status sshd` and the web jails. See
  [Fail2ban for LNbits](/services/fail2ban-web/).
- **Before an event** with many users on the same Wi-Fi: exempt the Wi-Fi's IP with
  `sudo fail2ban-client set lnbits-auth addignoreip <IP>` or turn off the login lock with
  `sudo fail2ban-client stop lnbits-auth`. Turn it back on afterwards with `sudo fail2ban-client reload`. See
  [Temporarily turn off the login lock](/services/fail2ban-web/#at-an-event-temporarily-turn-off-the-login-lock).

## Snapshots

Take a **snapshot** at the provider after the basic hardening (before installing the services) and after every
major change. A snapshot also contains secrets. Do not keep it unprotected.

## When changing SSH or the firewall

Before every change to SSH or the firewall, keep **a second window** with a logged-in session open. If something
goes wrong, you can still get in there. In addition, the provider's web console remains available to you.
