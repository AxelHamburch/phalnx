---
title: phoenixd
description: Install phoenixd as the Lightning node under its own user, back up the seed and set it up as a service.
---

phoenixd is the Lightning node. It holds the **seed** and the channel. All other services access it through
its API (local only, port 9740).

The current version is on the [phoenixd release page](https://github.com/ACINQ/phoenixd/releases). Enter it under
**My values** (only the number, without `v`).

## Install

On the server as `__ADMIN_USER__`:

```bash
sudo apt install -y unzip
```

```bash
sudo -u uphoenixd -H bash -c 'cd ~ && exec bash'
```

Now in the shell of `uphoenixd`:

```bash
cd ~
VERSION=__VERSION_PHOENIXD__
wget https://github.com/ACINQ/phoenixd/releases/download/v$VERSION/phoenixd-$VERSION-linux-x64.zip
wget https://github.com/ACINQ/phoenixd/releases/download/v$VERSION/SHA256SUMS.asc
```

`VERSION` contains **only the number**. The `v` is already in the address. With `v0.9.3` you get `vv0.9.3`, and
the download ends with `404 Not Found`.

Verify the checksum:

```bash
sha256sum -c --ignore-missing SHA256SUMS.asc
```

`phoenixd-...zip: OK` must appear. If it shows anything else, stop and do not use the file.

```bash
unzip phoenixd-$VERSION-linux-x64.zip
mv phoenixd-$VERSION-linux-x64 phoenixd
rm phoenixd-$VERSION-linux-x64.zip SHA256SUMS.asc
```

## Start once by hand

This creates the seed and the configuration:

```bash
~/phoenixd/phoenixd --agree-to-terms-of-service
```

Wait until the log says that the server is listening (`listening on http://127.0.0.1:9740`). Then stop it with
**Ctrl+C**.

## Back up the seed

```bash
cat ~/.phoenix/seed.dat
```

These are 12 words. Write them down on **paper** and keep them offline. Do not photograph them, do not put them
in the cloud. Whoever has the words has the money.

## Set and check the permissions

phoenixd usually creates the files correctly already. This is just a safeguard. You are still in the shell of
`uphoenixd` (the prompt starts with `uphoenixd@`), otherwise `~` points to another directory:

```bash
chmod 700 ~/.phoenix
chmod 600 ~/.phoenix/seed.dat ~/.phoenix/phoenix.conf
ls -la ~/.phoenix
```

Correct is:

- `drwx------` for `.` (the `.phoenix` folder) and for `..` (`/home/uphoenixd`)
- `-rw-------` for all files, especially `seed.dat` and `phoenix.conf`
- owner `uphoenixd uphoenixd` everywhere

If there is an `r` anywhere in the rear columns (for example `-rw-r--r--`), others can read along. Then repeat
the `chmod` commands. Then leave the shell:

```bash
exit
```

## Set up as a service

Again as `__ADMIN_USER__`:

```bash
sudo nano /etc/systemd/system/phoenixd.service
```

```ini title="/etc/systemd/system/phoenixd.service"
[Unit]
Description=phoenixd
After=network-online.target
Wants=network-online.target

[Service]
User=uphoenixd
Group=uphoenixd
WorkingDirectory=/home/uphoenixd
ExecStart=/home/uphoenixd/phoenixd/phoenixd --agree-to-terms-of-service
Restart=on-failure
RestartSec=5

NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=tmpfs
BindPaths=/home/uphoenixd
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
LockPersonality=true
CapabilityBoundingSet=
AmbientCapabilities=
UMask=0077

[Install]
WantedBy=multi-user.target
```

The lines from `NoNewPrivileges` to `UMask` are the **sandbox**. `ProtectHome=tmpfs` together with `BindPaths`
makes the service see only its own directory under `/home`. If a service does not work with it, loosen these
two lines first and check with `journalctl -u phoenixd -n 50` what the cause is.

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now phoenixd
```

## Check

```bash
sudo systemctl status phoenixd --no-pager
sudo ss -tlnp | grep 9740
```

The second command must show `127.0.0.1:9740`. Then query the node:

```bash
sudo -u uphoenixd -H /home/uphoenixd/phoenixd/phoenix-cli getinfo
```

`getinfo` shows the node ID, the installed version (`version`) and the block height. A list `channels` is empty
at first. The first channel is created with the first incoming payment. After that it shows the state, balance
and capacity of the channel (details in the chapter [Running updates](/operations/updates/#phoenixd)). Fees
apply. The current terms are on [phoenix.acinq.co/server](https://phoenix.acinq.co/server). Read them before
you send money.

Continue with [Alby Hub](/services/albyhub/).
