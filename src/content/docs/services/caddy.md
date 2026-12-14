---
title: Caddy
description: Set up Caddy as a reverse proxy with automatic HTTPS for LNbits and protect the admin area with an extra password.
---

Caddy makes **only LNbits** public, with an automatic HTTPS certificate. The LNbits admin area additionally sits
behind a second password. There is deliberately no entry for Alby Hub.

:::tip[Set up the domain in good time]
Set up the domain and the A record (see below) ideally **before this chapter**, for example right at the
beginning of the guide. The change only becomes visible everywhere with a delay, which can take a few hours.
If you only start here, you otherwise have to wait until Caddy can get its certificate.
:::

## DNS

At your domain provider you create an **A record**: `__DOMAIN__` → `__SERVER_IP__`. On your PC you check:

```powershell
Resolve-DnsName __DOMAIN__
```

`Resolve-DnsName` only exists in PowerShell. In any terminal (PowerShell, `cmd`, Git Bash) you can use
`nslookup __DOMAIN__` instead, on macOS and Linux `dig +short __DOMAIN__`.

The output must show the server IP. Only continue then, otherwise Caddy does not get a certificate.

:::tip[New or changed IP: it can take a while]
If you have only just set the A record or changed the IP, it takes a while until **your** PC sees the new IP.
What matters first is that an online check like [dnschecker.org](https://dnschecker.org) shows the **correct
IP** worldwide. Then the record is correct, and you do not need to change anything.

Your PC, your router or your provider keep the old value until its **TTL** has expired. You set the TTL at your
domain provider. Depending on the value this takes up to a few hours. In the output of `Resolve-DnsName`, the
`TTL` column shows the remaining time in seconds. Until then the browser ends up at the **old** server and
reports, for example, `ERR_SSL_PROTOCOL_ERROR` or an error `503`.

Check whether a public DNS server already knows the new IP:

```powershell
Resolve-DnsName __DOMAIN__ -Server 1.1.1.1
```

If the new IP comes back there, everything is fine, only your PC is still stuck on its cache. You can wait or
work around it:

- **Test without waiting:** This command uses the new IP directly and shows whether Caddy and LNbits answer.
  `200` must come back:

  ```bash
  curl -s -o /dev/null -w '%{http_code}\n' --resolve __DOMAIN__:443:__SERVER_IP__ https://__DOMAIN__/
  ```

- **Clear the PC's cache:** `ipconfig /flushdns` in a PowerShell **with administrator rights**. If the TTL keeps
  counting down afterwards, the old value is in the router or at the provider.
- **Tie the browser to Cloudflare:** In Chrome, under Settings → Privacy and security → Security, turn on
  **Use secure DNS** and choose Cloudflare (1.1.1.1). Then the browser asks there directly and sees the new IP.
- **For the next move:** Lower the TTL at your domain provider to a small value a few hours in advance, if it
  allows that.
:::

## Install (official package)

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy
```

```bash
sudo install -d -o caddy -g caddy -m 750 /var/log/caddy
```

This creates the user `caddy`. The [port rules](/services/port-rules/) need it.

## Password for the admin area

Choose a **new** password (not the LNbits password) and create the hash:

```bash
caddy hash-password
```

The hash starts with `$2a$`.

:::caution[Open "My values" now]
Copy the hash and open **My values** in the header. Enter it there in the field **Password hash for Caddy**.
Only then do the following commands on this page contain your real hash instead of the placeholder
`PASTE_HASH_HERE`. Otherwise Caddy does not start. For security reasons the hash is **not stored**. If you
reload the page, enter it again.
:::

You enter it as an environment variable so that it is not in the Caddyfile:

```bash
sudo systemctl edit caddy
```

Paste above the line "Lines below this comment will be discarded". Your hash is filled in from **My values**:

```ini
[Service]
Environment="LNBITS_ADMIN_HASH=__CADDY_HASH__"
```

```bash
sudo systemctl daemon-reload
```

:::caution
This must happen **before** the new Caddyfile. If the variable is empty at startup, Caddy does not start and all
sites are offline.
:::

## Caddyfile

```bash
sudo nano /etc/caddy/Caddyfile
```

Replace the **entire content**. You set the values via **My values**. `__CADDY_USER__` is the user name of the
extra password prompt in front of the admin area, the same in all three blocks. It is not the LNbits login.

```text
(accesslog) {
    log {
        output file /var/log/caddy/access.log {
            roll_size 50MiB
            roll_keep 10
            roll_keep_for 720h
        }
        format filter {
            fields {
                request>uri query {
                    replace api-key REDACTED
                    replace usr REDACTED
                    replace wal REDACTED
                }
            }
        }
    }
}

__DOMAIN__ {
    import accesslog

    # Admin area: extra password
    @lnbits_admin {
        path /admin /admin/* /users /users/* /audit /audit/* /node /node/api/*
    }
    @lnbits_ext_install {
        method POST
        path /api/v1/extension /api/v1/extension/builder*
    }
    @lnbits_ext_admin {
        method PUT DELETE POST
        path_regexp ^/api/v1/extension/(wasm/.+|[^/]+/(activate|deactivate|permissions|db)|[^/]+)$
    }
    basic_auth @lnbits_admin bcrypt "LNbits Admin" {
        __CADDY_USER__ {$LNBITS_ADMIN_HASH}
    }
    basic_auth @lnbits_ext_install bcrypt "LNbits Admin" {
        __CADDY_USER__ {$LNBITS_ADMIN_HASH}
    }
    basic_auth @lnbits_ext_admin bcrypt "LNbits Admin" {
        __CADDY_USER__ {$LNBITS_ADMIN_HASH}
    }

    handle /api/v1/payments/sse* {
        reverse_proxy 127.0.0.1:5000 {
            header_up X-Forwarded-Host __DOMAIN__
            transport http {
                keepalive off
                compression off
            }
        }
    }

    handle {
        reverse_proxy 127.0.0.1:5000 {
            header_up X-Forwarded-Host __DOMAIN__
        }
    }
}
```

What the admin protection covers:

- Settings, backup, restart (`/admin`)
- User management (`/users`) and audit log (`/audit`)
- Node interface including **closing the channel** (`/node`)
- **Installing, uninstalling, globally enabling and disabling** extensions and their permissions

Wallets, payments, LNURL and the extensions for normal users stay open. They never see a password prompt.

## Check the configuration

First you check whether the file is valid. For the check, the command inserts a throwaway hash, you do not need
your real hash here:

```bash
sudo -u caddy env LNBITS_ADMIN_HASH="$(caddy hash-password --plaintext test)" caddy validate --config /etc/caddy/Caddyfile
```

At the end it must say `Valid configuration`. The warning "Caddyfile input is not formatted" only concerns the
looks and is not an error. Then restart:

```bash
sudo systemctl restart caddy
```

Only at the restart is your real hash from `systemctl edit caddy` used. If Caddy does not start now and the log
says `base64-decoding password: illegal base64 data`, the placeholder `PASTE_HASH_HERE` is still there instead
of your hash. Fix it with `sudo systemctl edit caddy`, then
`sudo systemctl daemon-reload && sudo systemctl restart caddy`.

You apply later changes to the Caddyfile with `reload` instead of `restart`, without downtime. See
[Changing Caddy](/operations/daily-use/#changing-caddy).

## Check

Caddy fetches the certificate on the first start:

```bash
sudo systemctl status caddy --no-pager
```

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://__DOMAIN__/
curl -s -o /dev/null -w '%{http_code}\n' https://__DOMAIN__/admin
```

Expected: `200` for the first address and `401` for `/admin`.

### Test in the browser

Open an **incognito window** so that no old data interferes:

1. Go to `https://__DOMAIN__`. The LNbits login page must appear, with a valid padlock icon.
2. Log in with the **super user** you created during the initial LNbits setup. **No** password prompt from
   Caddy appears, because the login is not part of the protected area.
3. Then click **Settings** or **Users** in LNbits. Now the browser asks for the Caddy password. As user name
   you enter `__CADDY_USER__`, as password the one you created the hash from. Only then does the area open.

If the prompt does not appear for Settings or Users, the admin protection is not active (see below).

### If it does not work

- **The browser shows `ERR_SSL_PROTOCOL_ERROR` or a completely different page:** Usually your PC still
  resolves the domain to the old IP (see the tip in the DNS section). Check with
  `Resolve-DnsName __DOMAIN__ -Server 1.1.1.1`.
- **`502` instead of `200`:** Caddy cannot reach LNbits. Check `sudo systemctl status lnbits --no-pager` and
  `sudo ss -tlnp | grep 5000` (`127.0.0.1:5000` must appear).
- **Caddy does not start (`failed`):** Usually `LNBITS_ADMIN_HASH` is missing. Check
  `sudo systemctl show caddy -p Environment`.
- **Admin paths do not return `401`:** The new Caddyfile is not active. Check with
  `grep -n lnbits_admin /etc/caddy/Caddyfile` and restart Caddy.
- **New password:** Run `caddy hash-password`, replace the hash in `sudo systemctl edit caddy`, then
  `sudo systemctl daemon-reload && sudo systemctl restart caddy`.

Continue with [Fail2ban for LNbits](/services/fail2ban-web/).
