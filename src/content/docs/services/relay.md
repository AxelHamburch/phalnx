---
title: Local relay (strfry)
description: Build your own Nostr relay just for the server, so that Alby Hub and LNbits talk via NWC without a detour through the internet.
---

## Why your own relay

Alby Hub and LNbits talk via **NWC**. For this both need a Nostr relay that carries the messages. By default
that is `wss://relay.getalby.com`. If it fails, LNbits cannot pay, even though both services are running.

Your **own relay just for `127.0.0.1`** avoids this. It cannot be reached from outside (no spam, no Caddy, no
attack surface) and needs no detour through the internet. If the server fails, everything is gone anyway.

How the software handles this:

- Alby Hub accepts **several relays, separated by commas** in the variable `RELAY`. The default is
  `wss://relay.getalby.com,wss://relay2.getalby.com`.
- Alby Hub listens on **all** configured relays and answers on all of them.
- In newly created NWC connections it writes **all** relays as `relay=` parameters. Apps usually only take the
  **first** one.
- LNbits reads **only the first `relay=`** from the NWC address. There is no automatic failover.

| Who | Relay |
|---|---|
| Alby Hub (listens and answers) | both: the official ones **and** the local one |
| external apps (phone and so on) | the official one, it comes first in `RELAY` |
| **LNbits** | the **local relay** as default |
| LNbits when there is a problem | change `relay=` in the NWC address by hand to the official one |

## Build

The software is **strfry**, a small, fast relay. You build it from source. Install the packages as
`__ADMIN_USER__`:

```bash
sudo apt install -y git g++ make libssl-dev zlib1g-dev liblmdb-dev libflatbuffers-dev \
  libsecp256k1-dev libzstd-dev libyaml-perl libtemplate-perl libregexp-grammars-perl
```

The compiler needs a lot of memory. For this the swap file from the chapter
[Swap and keyboard layout](/server/swap-keyboard/) must be set up. Check (`Swap` must show `2.0Gi`):

```bash
free -h
```

```bash
sudo -u urelay -H bash -c 'cd ~ && exec bash'
```

`make -j1` builds with one compiler at a time, which needs the least memory:

```bash
cd ~
git clone https://github.com/hoytech/strfry.git
cd strfry
git checkout $(git describe --tags --abbrev=0)
git submodule update --init
make setup-golpe
make -j1
ls -la strfry
```

This takes a few minutes. The output consists of many compiler calls, those are not errors. You recognize a
problem by `Killed`, `error:` or `Error 1`. At the end `ls -la strfry` shows the finished file (about 150 MB).

:::note
If the build aborts with `Killed signal terminated program cc1plus`, memory is missing. Check the swap. You do
not have to start over: just repeat `cd ~/strfry`, `make -j1` and `ls -la strfry`.
:::

## Configuration

Still in the shell of `urelay`:

```bash
cp ~/strfry/strfry.conf ~/strfry.conf
mkdir -p ~/strfry-db
nano ~/strfry.conf
```

Search for `db =` with **Ctrl+W** and set the absolute path:

```ini
db = "/home/urelay/strfry-db/"
```

Under `relay { ... }` everything is already correct (`bind = "127.0.0.1"` and `port = 7777`). Check it, but
change nothing. Exit with **Ctrl+X** and save with **Y** and Enter. Then:

```bash
exit
```

## Set up as a service

```bash
sudo nano /etc/systemd/system/relay.service
```

```ini title="/etc/systemd/system/relay.service"
[Unit]
Description=Local NWC relay (strfry)
After=network.target

[Service]
User=urelay
Group=urelay
WorkingDirectory=/home/urelay
ExecStart=/home/urelay/strfry/strfry --config=/home/urelay/strfry.conf relay
Restart=on-failure
RestartSec=5
LimitNOFILE=1000000

NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=tmpfs
BindPaths=/home/urelay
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

strfry needs `LimitNOFILE` because it may open many files at startup (`nofiles` in the configuration). If it is
missing, strfry aborts with a message about `nofiles`.

The lines from `NoNewPrivileges` to `UMask` are the **sandbox**, the same as for phoenixd, Alby Hub and LNbits.
If the relay does not start with it, look up the reason with `sudo journalctl -u relay -n 50 --no-pager` and
loosen `CapabilityBoundingSet=` and `AmbientCapabilities=` first.

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now relay
```

### Check

```bash
sudo systemctl status relay --no-pager
sudo ss -tlnp | grep 7777
```

`127.0.0.1:7777` must appear, not `0.0.0.0`.

## Point Alby Hub to the local relay

```bash
sudo -u ualbyhub nano /home/ualbyhub/albyhub.env
```

Add the line, the official relays first, the local one last:

```ini
RELAY=wss://relay.getalby.com,wss://relay2.getalby.com,ws://127.0.0.1:7777
```

```bash
sudo systemctl restart albyhub
```

Then check:

```bash
sudo journalctl -u albyhub -n 100 --no-pager | grep -i relay
```

The line `Starting Alby Hub` must show all three relays under `relay_urls`, the local one last:

```text
"relay_urls":["wss://relay.getalby.com","wss://relay2.getalby.com","ws://127.0.0.1:7777"]
```

That only means they are **configured**. Whether Alby Hub really reaches the local relay is shown by the
connection to port 7777. There must be a line with `ESTAB` containing `albyhub` and `strfry`:

```bash
sudo ss -tnp | grep 7777
```

If the local relay is missing from `relay_urls`, `RELAY` is not entered correctly in `albyhub.env` (typo or
spaces around the `=`).

Continue with [LNbits](/services/lnbits/).
