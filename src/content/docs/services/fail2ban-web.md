---
title: Fail2ban for LNbits
description: Count failed logins at the LNbits login and the admin area and block the sending IP addresses.
---

## What it does

Fail2ban reads Caddy's access log (`/var/log/caddy/access.log`). If an IP address fails too often, Fail2ban
blocks it in the firewall for a while (ports 80 and 443). SSH access is not affected. There are two rules
(jails):

| Jail | Counts as a failed attempt | Limit | Ban |
|---|---|---|---|
| `lnbits-auth` | `POST` and `PUT` on `/api/v1/auth...` (login, registration, Nostr, reset) with status 400, 401, 403 or 429 | 10 in 10 minutes | 1 hour, doubled on repetition (at most 1 week) |
| `lnbits-admin` | **wrong** Caddy password on `/admin`, `/users`, `/audit`, `/node/api` | 5 in 10 minutes | 1 hour, doubled on repetition (at most 1 week) |

LNbits itself only locks per account, not per IP, and the Caddy password has no lockout of its own. Fail2ban
closes both gaps. It only slows down password guessing. It does not prevent holes in extensions or attacks with
a valid token.

### LNbits' own lockout (since version 1.7.0)

LNbits protects the login with user name and password itself:

- After **5 failed attempts for one account**, that account is locked, first for 1 minute. Every further failed
  attempt doubles the lock: 2, 4, 8 minutes, at most 15. LNbits then answers with status `429`.
- A successful login resets the counter. Without a new failed attempt it expires after 15 minutes. A restart of
  LNbits also clears it.
- LNbits spreads attempts with **unknown user names** across 256 shared counters, depending on the name. These
  counters apply to everyone, not to one IP. Whoever tries many made-up names gradually gets `429`. Even someone
  mistyping their own user name can happen to hit one of these locked counters.

This makes guessing the password for **one** account practically impossible. Two gaps remain, and
`lnbits-auth` closes them:

- **Strangers can lock an account.** Whoever sends a wrong password for your account 5 times locks you out, no
  matter from which IP.
- **Trying many accounts with the same password.** Per account, the attacker stays below the limit.

LNbits itself blocks **no IP**. Only Fail2ban does that. A `429` from LNbits counts as a failed attempt.

:::note[In everyday use]
Whoever mistypes 10 times at LNbits or enters the Caddy password wrong 5 times is locked out for one hour.
Several people behind **one** public IP (event Wi-Fi, mobile network) share the counters. For events see
[Temporarily turn off the login lock](#at-an-event-temporarily-turn-off-the-login-lock).
:::

### How it is counted

- **Per IP address, not per account.** Fail2ban knows no accounts. It counts all failed attempts of an IP
  together, no matter for which account.
- **Successful logins reset nothing.** They do not match the filter and are skipped. Three failed attempts, then
  a few successful logins, then another failed attempt: that makes four.
- **Every failed attempt counts for 10 minutes** (`findtime`) and then drops out of the count. A ban happens as
  soon as the limit is reached within the last 10 minutes.

## 1. Check the log

The log must contain JSON lines. Each line is very long, so this command shows only the four important details
of the last three requests. If the log is empty, open `https://__DOMAIN__/` once in the browser and repeat the
command:

```bash
sudo tail -n 3 /var/log/caddy/access.log | sed -E 's/.*"remote_ip":"([^"]*)".*"method":"([^"]*)".*"uri":"([^"]*)".*"status":([0-9]+).*/\1 \2 \3 \4/'
```

Each line of the output consists of IP address, method, address and status code, for example:

```text
203.0.113.7 GET /static/js/two-factor.js?v=1794754325 200
```

If you see the long, unchanged JSON line instead, the format does not match. Then do not continue. The filters
assume Caddy's standard JSON format.

## 2. Filter for the login

```bash
sudo nano /etc/fail2ban/filter.d/lnbits-auth.conf
```

```ini title="/etc/fail2ban/filter.d/lnbits-auth.conf"
[Definition]
failregex = ^.*"remote_ip":"<HOST>".*"method":"(?:POST|PUT)".*"uri":"/api/v1/auth(?:/usr|/register|/nostr|/reset|/impersonate)?(?:\?[^"]*)?".*"status":(?:400|401|403|429)\b
ignoreregex =
```

Copy the text **exactly like this**. `<HOST>` is a Fail2ban keyword and stands for the IP address. When reading
each log line, Fail2ban replaces it with the real IP found there and counts its failed attempts. Do **not** enter
an IP of your own there.

## 3. Filter for the Caddy password

```bash
sudo nano /etc/fail2ban/filter.d/lnbits-admin.conf
```

```ini title="/etc/fail2ban/filter.d/lnbits-admin.conf"
[Definition]
failregex = ^.*"remote_ip":"<HOST>".*"uri":"/(?:(?:admin|users|audit)(?:[/?][^"]*)?|node(?:/api/[^"]*)?)".*"Authorization":\["REDACTED"\].*"status":401\b
ignoreregex =
```

This filter only counts requests **with** a password sent. The browser's first request without a password,
which Caddy answers with the password prompt, does not count.

## 4. The two jails

```bash
sudo nano /etc/fail2ban/jail.d/lnbits.local
```

```ini title="/etc/fail2ban/jail.d/lnbits.local"
[lnbits-auth]
enabled  = true
filter   = lnbits-auth
backend  = auto
logpath  = /var/log/caddy/access.log
port     = http,https
maxretry = 10
findtime = 10m
bantime  = 1h

[lnbits-admin]
enabled  = true
filter   = lnbits-admin
backend  = auto
logpath  = /var/log/caddy/access.log
port     = http,https
maxretry = 5
findtime = 10m
bantime  = 1h
```

:::caution[`backend = auto` matters]
`jail.local` (chapter [Fail2ban for SSH](/server/fail2ban-ssh/)) sets `backend = systemd` for all jails. Then
Fail2ban would ignore the log file, and the jails would see nothing. The repeat bans (`bantime.increment` and so
on) and `ignoreip` are inherited by the jails from `jail.local`.
:::

## 5. Dry run, then activate

The filters run against your real log. **Nothing is blocked** in the process:

```bash
sudo fail2ban-regex /var/log/caddy/access.log /etc/fail2ban/filter.d/lnbits-auth.conf
```

```bash
sudo fail2ban-regex /var/log/caddy/access.log /etc/fail2ban/filter.d/lnbits-admin.conf
```

Look at the line `Lines: ... matched`. `0 matched` is **normal** as long as there are no failed logins yet. An
error would be `ERROR` or `Unable to compile regex`.

This is how you confirm the filters:

- **Admin filter:** Open `https://__DOMAIN__/admin`, enter a **wrong** Caddy password and repeat the test. At
  least one match must appear.
- **Login filter:** Send a deliberately wrong login and repeat the test:

  ```bash
  curl -s -o /dev/null -w '%{http_code}\n' -X POST https://__DOMAIN__/api/v1/auth -H 'Content-Type: application/json' -d '{"username":"test","password":"wrong"}'
  ```

  A status of 400, 401, 403 or 429 is expected. Afterwards `lnbits-auth` must show a match. A single attempt
  does not lead to a ban, because the limit is 10.

Activate:

```bash
sudo fail2ban-client reload
```

Then check:

```bash
sudo fail2ban-client status
```

```bash
sudo fail2ban-client status lnbits-auth
sudo fail2ban-client status lnbits-admin
```

`lnbits-auth` and `lnbits-admin` must be in the list. In the individual queries, `File list` must show the log
`/var/log/caddy/access.log`. If it is missing, `backend = auto` is missing.

## 6. Test with your phone (not on Wi-Fi)

Use the mobile network so that your home IP does not get blocked:

1. Open `https://__DOMAIN__/admin` 6 times and enter a wrong Caddy password each time. After that the page no
   longer loads.
2. Check on the server that the phone's IP is blocked: `sudo fail2ban-client status lnbits-admin`.
3. Unblock it again (see below).

## Unban and monitor

If Fail2ban blocks you on the web, **SSH keeps working**, because the rules only affect ports 80 and 443:

```bash
sudo fail2ban-client unban 1.2.3.4
```

More commands:

| Task | Command |
|---|---|
| Unban an IP from one jail | `sudo fail2ban-client set lnbits-admin unbanip 1.2.3.4` |
| Lift all bans | `sudo fail2ban-client unban --all` |
| Follow live | `sudo tail -f /var/log/fail2ban.log` (lines `Found`, `Ban`, `Unban`) |
| Exempt an IP temporarily (until Fail2ban restarts) | `sudo fail2ban-client set lnbits-auth addignoreip 203.0.113.7` |
| Turn off the login lock temporarily (for example for an event) | `sudo fail2ban-client stop lnbits-auth` |
| Turn the login lock back on | `sudo fail2ban-client reload` (or restart Fail2ban or the server) |

To exempt an IP permanently, add it in `/etc/fail2ban/jail.d/lnbits.local` under `ignoreip =` (separated by
spaces), then `sudo fail2ban-client reload`.

## At an event: temporarily turn off the login lock

If many people log in over the same Wi-Fi, a few typos are enough and everyone is blocked. For the duration of
the event you can stop the jail `lnbits-auth`:

```bash
sudo fail2ban-client stop lnbits-auth
```

- The jail no longer counts, and its existing bans are dropped.
- `lnbits-admin` (Caddy password) and `sshd` keep running.
- [LNbits' own lockout](#lnbits-own-lockout-since-version-170) per account stays in place. So the password of an
  account cannot be guessed even without `lnbits-auth`. Whoever mistypes 5 times only waits briefly, and the
  others on the Wi-Fi are not affected.

Turn it back on as soon as the event is over:

```bash
sudo fail2ban-client reload
sudo fail2ban-client status
```

`lnbits-auth` must be back in the list. If you forget, a restart of the server or of Fail2ban turns the jail back
on as well.

If you know the public IP of the event Wi-Fi, this is the finer solution: exempt only this IP, all others keep
being counted (also applies until the next restart of Fail2ban):

```bash
sudo fail2ban-client set lnbits-auth addignoreip <IP of the event Wi-Fi>
```

You find the IP in the log when someone on the Wi-Fi logs in (command from step 1), or on a device on the Wi-Fi
with a page like `https://ifconfig.me`.

## Anomalies

It is a warning sign when `lnbits-admin` triggers. Then someone is trying your Caddy password. Also check in
LNbits whether anything was changed at the same time.

Continue with the [port rules per user](/services/port-rules/).
