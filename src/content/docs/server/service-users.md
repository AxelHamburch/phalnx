---
title: Service users
description: Create a separate Linux user without login for each service and check the separation.
---

This is the core of the hardening. Every service gets its **own user**. Whoever takes over a service can only
read what that user may read.

## Create the users

```bash
for u in uphoenixd ualbyhub ulnbits urelay; do
  sudo useradd --create-home --home-dir /home/$u --shell /usr/sbin/nologin $u
  sudo passwd -l $u
  sudo chmod 700 /home/$u
done
sudo chmod 700 /home/__ADMIN_USER__
```

What the options do:

- `--shell /usr/sbin/nologin`: no interactive login. `su` and SSH fail as well.
- `passwd -l`: The password is locked. There is no password anyone could guess.
- `chmod 700`: `uphoenixd` cannot read in `/home/ualbyhub` and vice versa. Neither can `__ADMIN_USER__`,
  except with `sudo`.
- None of the service users is in `AllowUsers` or in the `sudo` group.

:::note
`passwd -l` reports "password changed". That only means the password was **locked**. The service users
deliberately have no password.
:::

:::caution
Do **not** add the service users to the `docker` group. Anyone allowed to use `docker` is effectively `root`.
:::

## Working as a service user

To install a service, you open a shell as that user. This works despite `nologin`, because `sudo` starts the
shell directly:

```bash
sudo -u uphoenixd -H bash -c 'cd ~ && exec bash'
```

You leave it with `exit`. A single command also works without a shell:

```bash
sudo -u uphoenixd -H ls -la /home/uphoenixd
```

You always enter both as `__ADMIN_USER__`. In the shell of a service user there is no `sudo` ("not in the
sudoers file"). That is how it should be. Only with `exit` do you get back to `__ADMIN_USER__`.

## Check that the separation works

```bash
sudo -u ulnbits ls /home/uphoenixd /home/ualbyhub /home/urelay /root
sudo -u ualbyhub ls /home/uphoenixd
sudo -u uphoenixd ls /home/ualbyhub
sudo -u ulnbits cat /etc/shadow
```

Every command must end with **Permission denied**. Then:

```bash
id uphoenixd; id ualbyhub; id ulnbits; id urelay
```

Each must show only its own group, no `sudo`, no `docker`.

## What each user gets

| File or port | Owner | Permissions | Who needs it |
|---|---|---|---|
| `/home/uphoenixd/.phoenix` | `uphoenixd` | `700` | only phoenixd |
| `seed.dat` | `uphoenixd` | `600` | only phoenixd, **never** readable for `ualbyhub` |
| `phoenix.conf` (contains `http-password`) | `uphoenixd` | `600` | only phoenixd |
| `/home/ualbyhub/...` | `ualbyhub` | `700` | only Alby Hub |
| `/home/ulnbits/...` | `ulnbits` | `700` | only LNbits |
| `/home/urelay/...` | `urelay` | `700` | only the relay |
| phoenixd API, `127.0.0.1:9740` | local only | only for `ualbyhub` (chapter [Port rules](/services/port-rules/)) | Alby Hub |
| Alby Hub, port 8029 | local only | tunnel from the admin | admin |
| LNbits, `127.0.0.1:5000` | local only | Caddy | Caddy |
| Relay, `127.0.0.1:7777` | local only | Alby Hub, LNbits | Alby Hub, LNbits |

Everything else (passwords, tokens, `.env` files) you create with `chmod 600`. An example you will need later:

```bash
install -m 600 /dev/null /home/ualbyhub/albyhub.env
```

## How Alby Hub reaches phoenixd

Alby Hub needs the **HTTP password** of phoenixd, not the seed. The password is in
`/home/uphoenixd/.phoenix/phoenix.conf`. The file is not readable for `ualbyhub`, so you enter the password
**once by hand** into Alby Hub's environment file.

This password allows paying, sending on-chain and **closing the channel**. Whoever takes over Alby Hub can do
everything with it. That is why:

- **LNbits does not get this password.** It pays only via NWC with a limit.
- phoenixd has a second password, `http-password-limited-access`. It can only read and create invoices, not
  pay, send or close channels. Use it for everything that only needs to receive or show balances.
- You hand out payments with a budget via **NWC with a limit**, not via the full-access password.

That completes Part A. Continue with Part B: the [SSH tunnel](/services/tunnel/).
