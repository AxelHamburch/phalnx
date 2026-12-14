---
title: LNbits
description: Install LNbits under its own user, set it up as a service and connect it to Alby Hub via NWC with a budget.
---

LNbits is the web interface with wallets and extensions. It pays **only via NWC with a budget** and never gets
the password of phoenixd.

The current version is on the [LNbits release page](https://github.com/lnbits/lnbits/releases). The guide
automatically fetches the newest finished version.

## Install

```bash
sudo -u ulnbits -H bash -c 'cd ~ && exec bash'
```

Now in the shell of `ulnbits`:

```bash
cd ~
curl -LsSf https://astral.sh/uv/install.sh | sh
git clone https://github.com/lnbits/lnbits.git
cd lnbits
git checkout $(git tag --sort=-v:refname | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | head -1)
~/.local/bin/uv sync --all-extras
```

`uv` installs itself into `~/.local/bin`. The last command takes a few minutes. Then you create the
configuration:

```bash
cp .env.example .env
chmod 600 .env
mkdir -p data
nano .env
```

Check or set in `.env`:

```ini
LNBITS_ADMIN_UI=true
LNBITS_DATA_FOLDER="./data"
```

You enter the funding source later in the admin interface, not here. With `LNBITS_ADMIN_UI=true` the values from
the database apply after the first start. Then:

```bash
exit
```

## Set up as a service

```bash
sudo nano /etc/systemd/system/lnbits.service
```

```ini title="/etc/systemd/system/lnbits.service"
[Unit]
Description=LNbits
After=network-online.target
Wants=network-online.target

[Service]
User=ulnbits
Group=ulnbits
WorkingDirectory=/home/ulnbits/lnbits
ExecStartPre=/bin/sleep 5
ExecStart=/home/ulnbits/.local/bin/uv run lnbits --host 127.0.0.1 --port 5000
Restart=on-failure
RestartSec=5

NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=tmpfs
BindPaths=/home/ulnbits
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

LNbits **deliberately does not** depend on Alby Hub or the relay. If one fails, LNbits still starts. That way
you can switch the funding source at any time without hunting down a dependency error.

`ExecStartPre=/bin/sleep 5` makes LNbits wait 5 seconds after **every** start, so that phoenixd, the relay and
Alby Hub get a small head start. This also applies to `systemctl start` and `systemctl restart`: the command
only returns after the 5 seconds. If you need more of a head start, increase the number.

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now lnbits
```

### Check

LNbits takes a little longer to start:

```bash
sudo systemctl status lnbits --no-pager
sudo journalctl -u lnbits -n 30 --no-pager
sudo ss -tlnp | grep 5000
```

The last command must show `127.0.0.1:5000`.

## Initial setup through the tunnel

1. Open the tunnel (see [SSH tunnel](/services/tunnel/)) and go to `http://localhost:5000` in the browser.
2. LNbits shows the initial setup. Create an **admin user and a password** (password manager).

## NWC connection from Alby Hub to LNbits

1. You have already created a **sub-wallet** for LNbits in Alby Hub (see
   [Alby Hub](/services/albyhub/#create-a-sub-wallet-for-lnbits)). Its balance limits what LNbits can spend.
   1,000 sats are enough for testing.
2. Take the connection address you stored in the password manager there. It looks like this:
   `nostr+walletconnect://<pubkey>?relay=...&relay=...&secret=...`
3. **Remove all `relay=` parts and insert exactly one**, the local one. The address must then look like this:

   ```text
   nostr+walletconnect://<pubkey>?relay=ws://127.0.0.1:7777&secret=<secret>
   ```
4. In LNbits (`http://localhost:5000`): **Settings → Funding**. Under **Funding source** choose **Nostr Wallet
   Connect** and paste the adjusted address under **Pairing URL**. Then click **Save** and restart the server
   (**Restart Server**), because the funding source only applies after a restart.
5. Reload the page once with a **hard refresh** (for example Ctrl+Shift+R). Now LNbits shows the balance of the
   sub-wallet under **Funding source balance**, for example `1,000 sats`.

### Check

```bash
sudo journalctl -u lnbits -n 50 --no-pager | grep -i nwc
```

`NWCConnection is ready` must appear, with `relay: ws://127.0.0.1:7777`.

The prerequisite is that the channel is open in Alby Hub and the phoenixd wallet is funded (see
[Alby Hub](/services/albyhub/#fund-alby-hub-open-a-channel)). Then a test with small amounts: create a wallet in
LNbits, **receive 100 sats** and **send 100 sats**. If both work, the chain phoenixd, Alby Hub, relay and LNbits
is fine.

For the case that the local relay or Alby Hub fails, the emergency route is in the chapter
[Emergency and troubleshooting](/operations/emergency/).

## Set the base URL to your own domain

Since version 1.7, LNbits uses this setting to compare whether an address points to the **own server**. The
default is `http://127.0.0.1:5000/` (internal). That does not match your public domain. Then LNbits blocks all
requests that go from your server to your own domain. For example, a wallet on your server cannot pay a payment
link that is also on your server. In that case LNbits reports `Requests to this server are not allowed.` (error
400).

1. With the tunnel open (see [SSH tunnel](/services/tunnel/)), go to `http://localhost:5000` in the browser and
   log in with the super user.
2. Open **Settings → Security**. In the section **Server Management** there is the field **Base URL of the
   server**.
3. Replace `http://127.0.0.1:5000/` with your domain with `https://`, without a path after it:

   ```text
   https://__DOMAIN__/
   ```
4. Click **Save** and reload the page once afterwards. The note **Outbound request protection** below the field
   now names your domain instead of `127.0.0.1`.

The domain does not need to be reachable yet. The value is only text that LNbits compares addresses with. You
set up the A record and the certificate in the chapter [Caddy](/services/caddy/).

### Check

```bash
sudo journalctl -u lnbits -f --since "2 hour ago"
```

Look for `Baseurl: https://__DOMAIN__/`. LNbits writes this line at startup, so after a restart. With `Ctrl+C`
you stop the display.

## Check the extension sources

LNbits fetches extensions, for example **Bolt Cards**, from a source. On a fresh installation the official
source is already configured. If you have changed sources or added your own, it may be missing. Then the
extensions are missing from the list as well.

1. With the tunnel open, go to `http://localhost:5000` and log in with the super user.
2. Open **Settings → Extensions**. In the section **Extension Sources** there is the field **Source URL** with
   the configured sources.
3. The official source must be among them:

   ```text
   https://raw.githubusercontent.com/lnbits/lnbits-extensions/main/extensions.json
   ```

   If it is missing, click the **+** to the right of **Source URL**, paste the address and confirm.
4. For the ZapBox and NFC tag login you need two more sources. They provide extensions that are not in the
   official list. Add them the same way with the **+**:

   **ZapBox** (fork of bitcoinSwitch) ([GitHub: zapbox_extension](https://github.com/AxelHamburch/zapbox_extension)):

   ```text
   https://raw.githubusercontent.com/AxelHamburch/zapbox_extension/main/extensions.json
   ```

   **TagID** (fork of boltcards) ([GitHub: tagid_extension](https://github.com/AxelHamburch/tagid_extension)):

   ```text
   https://raw.githubusercontent.com/AxelHamburch/tagid_extension/main/extensions.json
   ```

   If you do not need these extensions, leave the sources out.
5. Click **Save** and then **Restart server**. LNbits caches the list for one hour. If the extensions do not
   appear right away, reload the page and wait a moment.

:::caution[Only trusted sources]
An extension runs on your server. So apart from the official source, only add sources you trust.
:::

Continue with [Caddy](/services/caddy/).
