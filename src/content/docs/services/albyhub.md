---
title: Alby Hub
description: Install Alby Hub under its own user, connect it to phoenixd, set it up through the tunnel and enable auto-unlock.
---

Alby Hub controls phoenixd and hands out **NWC connections** with a budget. It has no public address. You
open it through the [SSH tunnel](/services/tunnel/).

## Install

To unpack the `.tar.bz2` file, `tar` needs the program `bzip2`. It is missing on a fresh Ubuntu:

```bash
sudo apt install -y bzip2
```

```bash
sudo -u ualbyhub -H bash -c 'cd ~ && exec bash'
```

Now in the shell of `ualbyhub`:

```bash
cd ~
wget https://github.com/getAlby/hub/releases/latest/download/albyhub-Server-Linux-x86_64.tar.bz2
mkdir -p ~/albyhub ~/data
tar -xjf albyhub-Server-Linux-x86_64.tar.bz2 -C ~/albyhub
rm albyhub-Server-Linux-x86_64.tar.bz2
ls ~/albyhub
install -m 600 /dev/null ~/albyhub.env
exit
```

`ls ~/albyhub` must show `bin` and `lib`.

The link contains `latest`, so you always get the newest version. That is handy, but the file name may change.
If the download fails, check on the [release page](https://github.com/getAlby/hub/releases) what the file is
called now.

## Configuration

As `__ADMIN_USER__` you display the full-access password of phoenixd:

```bash
sudo grep '^http-password=' /home/uphoenixd/.phoenix/phoenix.conf
```

Then open Alby Hub's environment file:

```bash
sudo -u ualbyhub nano /home/ualbyhub/albyhub.env
```

```ini
WORK_DIR=/home/ualbyhub/data
PORT=8029
LN_BACKEND_TYPE=PHOENIX
PHOENIXD_ADDRESS=http://127.0.0.1:9740
PHOENIXD_AUTHORIZATION=<http-password from above, only the value>
```

For `PHOENIXD_AUTHORIZATION` you enter **only the value after the `=`**, without `http-password=`, without
quotes and without spaces. Your password appears twice in `phoenix.conf`: `http-password` (full access) and
`http-password-limited-access`. Alby Hub needs the **full-access password**, because it must be able to pay.

The `RELAY` line is only added in the chapter [Local relay](/services/relay/). Until then Alby Hub uses the
official relays.

## Set up as a service

```bash
sudo nano /etc/systemd/system/albyhub.service
```

```ini title="/etc/systemd/system/albyhub.service"
[Unit]
Description=Alby Hub
After=network-online.target phoenixd.service relay.service
Wants=network-online.target phoenixd.service relay.service

[Service]
User=ualbyhub
Group=ualbyhub
WorkingDirectory=/home/ualbyhub
EnvironmentFile=/home/ualbyhub/albyhub.env
Environment=LD_LIBRARY_PATH=/home/ualbyhub/albyhub/lib
ExecStart=/home/ualbyhub/albyhub/bin/albyhub
Restart=on-failure
RestartSec=5

NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=tmpfs
BindPaths=/home/ualbyhub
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

`After=` and `Wants=` make sure that after a reboot Alby Hub only starts once phoenixd and the relay are up.
`relay.service` does not exist yet. Systemd ignores that until the next chapter is done.

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now albyhub
```

## Check

```bash
sudo systemctl status albyhub --no-pager
sudo journalctl -u albyhub -n 30 --no-pager
sudo ss -tlnp | grep 8029
```

You query the installed version locally:

```bash
curl -s http://127.0.0.1:8029/api/info | grep -o '"version":"[^"]*"'
```

Alby Hub listens on port 8029, on **all** network addresses of the server. That is why `ss` shows `*` there
instead of `127.0.0.1`. This cannot be changed in this program. So that nobody gets there from outside anyway,
the firewall does not let the port through. That is why you reach Alby Hub only through the SSH tunnel from
your PC. You check that the port is really closed from outside like this:

```powershell
Test-NetConnection __SERVER_IP__ -Port 8029
```

`TcpTestSucceeded : False` must appear.

## Initial setup through the tunnel

1. Open the tunnel (see [SSH tunnel](/services/tunnel/)) and go to `http://localhost:8029` in the browser.
2. On the welcome page ("Welcome to Alby Hub") choose **Get Started (PHOENIX)**. You do not need to enter
   anything, because Alby Hub detects phoenixd via `LN_BACKEND_TYPE=PHOENIX` and uses it directly. You do not
   need "Advanced Setup".
3. Skip the page "Connect Your Alby Account" with **Maybe later**. Connecting an Alby account is optional and
   shown later in Part D: Optional.
4. At "Create Password" choose an **unlock password**, repeat it and tick "I've secured this password in a safe
   place". It should be long and belongs in the password manager. It cannot be reset. Then click
   **Create Password**.
5. The home page must show the balance of phoenixd, 0 at first.

Alby Hub creates the account on the first visit. Whoever opens the page first becomes the owner. That is you,
because it is only reachable through the tunnel.

:::note[The browser remembers the login]
If you open `http://localhost:8029` through the tunnel again later, you get straight into Alby Hub without a
password prompt. The browser remembers the login. If you do not want that, open the address in an **incognito
window**. Then Alby Hub asks for the password in every new session.
:::

## Fund Alby Hub (open a channel)

At first phoenixd has **no channel**, and without a channel you can neither send nor receive. The channel is
created automatically with the first incoming payment. So you fund the connected phoenixd wallet directly in
Alby Hub (through the tunnel, `http://localhost:8029`):

1. Open **Wallet** on the left and click **Receive**.
2. Enter the amount and a description, for example `phoenix start`, and click **Create Invoice**. Start with
   **no less than 30,000 sats**: opening the channel and its fees already cost more than 20,000 sats (see
   below).
3. Pay the invoice from another wallet. When the payment arrives, Alby Hub shows **Payment Received**.

With this first payment ACINQ opens the channel to your node. For this ACINQ keeps a **fee** for the liquidity
and the transactions to open and later close the channel. It is **a little more than 20,000 sats**. In my test,
about **7,600 sats** of 30,000 sats remained as balance. With high network fees the deduction can be higher.
Then it is advisable to pay in **more than 30,000 sats**. The current terms are on
[phoenix.acinq.co/server](https://phoenix.acinq.co/server). Only pay what you are prepared to spend, and keep
the overall balance small.

On the home page ("Home"), Alby Hub now ticks off the step **1. Receive your first payment** and shows the second
step: **2. Connect your first app**. That is exactly what you need next (see below).

After that it takes **a few minutes** until the channel is finally open. You check the state in the terminal:

```bash
sudo -u uphoenixd -H /home/uphoenixd/phoenixd/phoenix-cli getinfo
```

An entry appears in the list `channels`. If it shows `"state": "Normal"`, the channel is open. `balanceSat` shows
your balance (see the explanation of the fields in the chapter [Running updates](/operations/updates/#phoenixd)).
Only now is the test worthwhile.

**First transactions:** Make a small payment in both directions in Alby Hub, for example **receive** 100 sats
(create an invoice in Alby Hub, pay it from another wallet) and **send** 100 sats (pay an invoice from another
wallet). If both work, phoenixd and Alby Hub are connected correctly. LNbits only comes in the later chapters.

## Create a sub-wallet for LNbits

LNbits does not get access to the whole wallet, but to its own **sub-wallet** with its own balance. This is the
step "Connect your first app" (through the tunnel, `http://localhost:8029`):

1. Open **Sub-wallets** on the left and click **Create Sub-wallet**.
2. As the name, use the name of your LNbits instance, for example `__DOMAIN__`, and click **Create Sub-wallet**.
3. Skip the **Lightning address**, it belongs to an Alby account. But you can already top up the sub-wallet
   with about 1,000 sats via **Top Up**. Then click **Next**.
4. Now comes the important part. Click **Copy Connection Secret** and store the value in the **password
   manager**. Alby Hub shows it **only now** and never again. You do not need the QR code (Reveal QR).
5. Scroll all the way down and click **Finish** so that the connection is saved.

The copied value is the NWC address (`nostr+walletconnect://…`). You adjust it slightly in the chapter
[LNbits](/services/lnbits/#nwc-connection-from-alby-hub-to-lnbits) and enter it there as the funding source.

## Auto-unlock

Without auto-unlock, Alby Hub stays **locked** after every server reboot until you enter the password. Until
then LNbits cannot pay via NWC. With auto-unlock, Alby Hub unlocks itself.

:::caution[The price]
The unlock password is then stored **in plain text** with Alby Hub (according to the source code in the
database). The risk stays small because `/home/ualbyhub` has the permissions `700`, no other user can read the
database and Alby Hub cannot be reached from outside. But it exists.
:::

If you do not want that, leave auto-unlock off and unlock by hand after every reboot. Then set
`Automatic-Reboot "false"` in the [automatic updates](/server/auto-updates/) and reboot yourself.

**Turn it on** (through the tunnel, `http://localhost:8029`):

1. Settings → **Auto Unlock**.
2. Enter the unlock password and activate it.

If it worked, the page shows the button "Disable Auto Unlock" there.

**Check:** Restart Alby Hub and open the interface. **No** password prompt may appear, and the balance must show
right away.

```bash
sudo systemctl restart albyhub
```

Then check the service. It must say `active (running)`:

```bash
sudo systemctl status albyhub --no-pager
```

The Alby Hub log is very long. So only show errors from the last few minutes:

```bash
sudo journalctl -u albyhub --since "10 min ago" --no-pager | grep -iE "error|fatal|panic"
```

**Nothing** should appear. Then the start went cleanly. Now reload `http://localhost:8029`. If the password
prompt still appears, auto-unlock is not active.

Continue with the [local relay](/services/relay/).
