---
title: Emergency and troubleshooting
description: What to do if you have locked yourself out, the local relay or Alby Hub fails, or a break-in is suspected.
---

## Locked out: the web console

If you have locked yourself out via SSH (wrong port, wrong key, Fail2ban), you get back onto the server through
the provider's **web console**. It does not run over SSH, so the SSH settings do not apply there.

1. Open the web console in the provider's customer area.
2. Log in as `__ADMIN_USER__` with the **password** (not with the key).
3. Fix the problem, for example:

   ```bash
   sudo nano /etc/ssh/sshd_config.d/00-hardening.conf
   sudo systemctl restart ssh
   ```

   Or lift a Fail2ban ban:

   ```bash
   sudo fail2ban-client unban --all
   ```

:::caution[Type by hand in the web console]
Type user name and password **character by character**. When pasting, keys get lost or changed. If the keyboard
layout is wrong (`z` and `y` swapped), see [Swap and keyboard layout](/server/swap-keyboard/).
:::

Other cases:

- **`Login incorrect`:** typo, wrong layout or the password was changed. The provider's root password does not
  help here, because only `__ADMIN_USER__` may log in.
- **Fail2ban also locks you out via SSH (for example through the `sshd` jail):** unban yourself through the web
  console with `sudo fail2ban-client unban --all`.

## The local relay fails

LNbits reads only **one** `relay=` from the NWC address and does not switch over by itself. If the local relay
fails, you switch it by hand to the official one:

1. In the LNbits NWC address, change `relay=` to the official relay:
   `relay=wss://relay.getalby.com`
2. Save and restart LNbits: `sudo systemctl restart lnbits`.
3. Alby Hub already listens there, because the official relay is in its `RELAY` list.
4. Afterwards repair the local relay and switch the address back.

Test the fallback **once** before you need it: stop the relay (`sudo systemctl stop relay`), set `relay=` in
LNbits to the official one, restart LNbits, pay 100 sats. Then switch back and start the relay again.

## Alby Hub fails: LNbits directly with phoenixd

If **Alby Hub** fails, you can switch LNbits directly to phoenixd as a stopgap. Funding source `PhoenixdWallet`,
address `http://127.0.0.1:9740` and the phoenixd password. The following applies:

:::danger[The NWC limit is gone]
With the full-access password, LNbits (and anyone who takes over LNbits) can do everything again: pay, send and
close the channel. Only use this route briefly.
:::

- Do **not** enter the password in advance. Only fetch it in an emergency from
  `/home/uphoenixd/.phoenix/phoenix.conf` (`sudo cat`).
- The [port rule](/services/port-rules/) must then allow `ulnbits` to use port 9740. This is a **deliberate**
  change: add `ulnbits` to the first line of the nft file and reload with `sudo systemctl reload nft-local`.
- Afterwards go back to NWC as quickly as possible, remove the rule again and delete the password from the LNbits
  configuration.
- Keep as little balance in the channel as possible in the meantime.

## A service does not start

```bash
sudo systemctl status <service> --no-pager
sudo journalctl -u <service> -n 50 --no-pager
```

Typical causes:

- **Typo in the `.service` file or the configuration.** The log names the line.
- **Wrong path in `ExecStart`.** Check that the file exists and belongs to the right user.
- **The sandbox is too strict.** Loosen `ProtectHome` and `BindPaths` as a test and check the log.
- **A user is missing from the port rules.** If a service stops working after the port rules, check whether a
  connection to a port is refused.
- **`Active: activating (auto-restart)`:** The service crashes and systemd restarts it every 5 seconds
  (`RestartSec=5`). The log shows the reason.

## If a break-in is suspected

:::danger[Do not repair]
Do not repair anything on the affected system. React in this order:
:::

1. **Withdraw the balance:** Close the channel and send the money to a Bitcoin address you control (see below).
2. **Rotate keys:** new SSH keys, new passwords, new NWC connections.
3. **Set up the server again** and go through this guide from the start. Only take data from backups you created
   before the suspicion.

### Close the channel and bring the balance to safety

For this you need three values:

| Value | Where from |
|---|---|
| `<channel-id>` | The `channelId` value from `phoenix-cli getinfo` (see [Running updates](/operations/updates/#phoenixd)). You only need the long string. |
| `<bitcoin-address>` | An **on-chain address** (starts with `bc1`, `1` or `3`) from a wallet that **you** control and that is **not** on the server, for example a hardware wallet. Copy it there from the receive section. |
| `<fee>` | The fee in **sat per byte** (sat/vB) for the transaction. [mempool.space](https://mempool.space) shows a current recommendation under "Transaction Fees". A higher number confirms faster, a lower one costs less. |

As `__ADMIN_USER__` you read the **channel ID** like this. It is in the `channels` entry under `channelId`:

```bash
sudo -u uphoenixd -H /home/uphoenixd/phoenixd/phoenix-cli getinfo
```

You run the close command as `__ADMIN_USER__`:

```bash
sudo -u uphoenixd -H /home/uphoenixd/phoenixd/phoenix-cli closechannel --channelId=<channel-id> --address=<bitcoin-address> --feerateSatByte=<fee>
```

Replace the placeholders **including the angle brackets**. An example with dummy values, this is the shape:
`--channelId=f80b…(64 characters) --address=bc1q… --feerateSatByte=10`. phoenixd closes the channel, and the
balance lands on the address after confirmation. Check the address very carefully, a Bitcoin transfer cannot be
reversed.

**The result:** If it works, after the `sudo` password the command prints a single line, a long string of digits
and letters (64 characters):

```text
9f3c…(64 characters, example)
```

That is the **transaction ID** of the close. You can paste it into the search field of a block explorer like
[mempool.space](https://mempool.space) and see the status: first the transaction sits unconfirmed in the mempool,
then the explorer shows the confirmations as soon as a block includes it. Your destination address also appears
there with the amount. Note the ID until the money has arrived. If an error message comes instead of the string,
phoenixd has not closed the channel. Then check channel ID, address and fee and enter the command again.

:::tip[Prepare the command in advance]
In an emergency every minute counts, and you are nervous. So store the command **fully filled in right now** in
the password manager: with your **channel ID**, a **Bitcoin address you hold yourself** (for example a hardware
wallet) and a **fee** that confirms quickly. Then, if it comes to it, you only have to copy, paste and briefly
compare the fee with [mempool.space](https://mempool.space). That way you are prepared and can react quickly.
Check the entry now and then: if the channel ID has changed (for example after a new channel), update it, and
test the address beforehand with a small amount.
:::

If you can no longer get onto the server via SSH, it also works through the provider's **web console**. If you
have backed up the **seed**, you can, if necessary, also restore the balance on a new device with phoenixd.

## Further help

- The [checklist](/operations/checklist/) shows whether the hardening still holds.
- The chapters of this guide each have an "If it does not work" section.
- If you get stuck, an AI can help. How to hand it the error without revealing secrets is described under
  [Help with errors](/start/preparation/#help-with-errors-ask-an-ai).
