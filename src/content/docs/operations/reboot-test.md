---
title: Reboot test
description: Reboot once on purpose and check whether all services come back on their own in the right order.
---

The server can reboot at any time: after a kernel update, during provider maintenance or after a crash. Then
**everything must run again on its own**. You test this once on purpose before you trust the system with
money.

## Reboot

```bash
sudo reboot
```

Wait about a minute and log in again. Then check:

```bash
systemctl is-active phoenixd relay albyhub lnbits caddy nft-local fail2ban
```

Every line must show `active`. That also applies to `nft-local` (port rules) and `fail2ban`. Then check whether
LNbits has reconnected to Alby Hub on its own:

```bash
sudo journalctl -u lnbits -b --no-pager | grep -i nwc
```

`-b` shows only the current boot. At the end there must be a line like:

```text
SUCCESS | Backend NWCWallet connected and with a balance of 1006000 msat.
```

The number is the balance of the funding source in **millisats** (1,000 msat = 1 sat). The line before must read
`NWCConnection is ready. relay: ws://127.0.0.1:7777`. If the connection is missing or there are timeouts, the
relay or Alby Hub were not ready yet, or the NWC address is wrong.

## What to check

- **Alby Hub unlocks itself.** Open it through the tunnel. If it is locked, auto-unlock is missing (see
  [Alby Hub](/services/albyhub/#auto-unlock)).
- **Optional: LNbits pays without intervention.** Send 100 sats from LNbits. If that works, the order is right
  and the NWC connection re-establishes itself after the reboot.

## If LNbits cannot pay

LNbits starts independently of Alby Hub and the relay. If the funding source was not reachable yet at startup,
LNbits may show an error message at first. How LNbits behaves here depends on the version. Whether something
went wrong at the reboot, you can see in the log of the last two hours:

```bash
sudo journalctl -u lnbits -f --since "2 hour ago"
```

`-f` keeps showing new lines. With Ctrl+C you stop the display. If waiting does not help, restart LNbits:

```bash
sudo systemctl restart lnbits
```

If this happens at every reboot, increase the wait `ExecStartPre=/bin/sleep 5` in `lnbits.service` (see
[LNbits](/services/lnbits/)).

## Afterwards

- Go through the [checklist](/operations/checklist/).
- Take a **snapshot** at the provider as a starting point. A snapshot also contains secrets. Do not keep it
  unprotected.
