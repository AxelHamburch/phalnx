---
title: Port rules per user
description: A firewall rule that allows local connections to the service ports only for specific users.
---

## Why

File permissions do not protect against the network: every user on the server can connect to `127.0.0.1:9740`
(phoenixd). So whoever breaks into LNbits (user `ulnbits`) could query the phoenixd API. With a firewall rule
that looks at the **user** who opens the connection, the connection never gets established in the first place.

Who may connect where (in addition to `root`):

| Port | Service | may connect |
|---|---|---|
| 9740 | phoenixd | `uphoenixd`, `ualbyhub` |
| 8029 | Alby Hub | `ualbyhub`, `__ADMIN_USER__` (for the tunnel) |
| 5000 | LNbits | `ulnbits`, `caddy` |
| 7777 | Relay | `urelay`, `ualbyhub`, `ulnbits` |

All users now exist, including `caddy`. That is the prerequisite, because the names are resolved when loading.

## The rule set

```bash
sudo nano /etc/nftables-local.conf
```

```text title="/etc/nftables-local.conf"
add table inet local
delete table inet local
table inet local {
  chain output {
    type filter hook output priority 0; policy accept;
    oifname "lo" tcp dport 9740 meta skuid != { "root", "uphoenixd", "ualbyhub" } reject with tcp reset
    oifname "lo" tcp dport 8029 meta skuid != { "root", "__ADMIN_USER__", "ualbyhub" } reject with tcp reset
    oifname "lo" tcp dport 5000 meta skuid != { "root", "caddy", "ulnbits" } reject with tcp reset
    oifname "lo" tcp dport 7777 meta skuid != { "root", "ualbyhub", "ulnbits", "urelay" } reject with tcp reset
  }
}
```

Each line means: "Connections to this port over the local interface (`lo`) are refused, unless they come from
one of the listed users."

- The first two lines (`add` and `delete`) make sure that the file can be reloaded as often as you like.
- The rules are in a **table of their own** (`local`), so they do not interfere with `ufw` and Fail2ban. You do
  **not** use the default file `/etc/nftables.conf` with the service `nftables.service`. It starts with
  `flush ruleset` and would delete the tables of `ufw` and Fail2ban.
- `__ADMIN_USER__` is deliberately **not** listed for port 5000. The initial LNbits setup through the tunnel is
  done, after that you reach LNbits only through Caddy. If you need a tunnel to LNbits again later, add
  `"__ADMIN_USER__"` to this line and reload the rules (`sudo systemctl reload nft-local`).

## Load at boot

So that the rules are loaded again after every reboot, you create a systemd service of your own:

```bash
sudo nano /etc/systemd/system/nft-local.service
```

```ini title="/etc/systemd/system/nft-local.service"
[Unit]
Description=Local port rules per user
After=network.target ufw.service
Before=phoenixd.service

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/usr/sbin/nft -f /etc/nftables-local.conf
ExecReload=/usr/sbin/nft -f /etc/nftables-local.conf

[Install]
WantedBy=multi-user.target
```

`Type=oneshot` means: the service loads the rules once and is then done. `RemainAfterExit=yes` makes it count as
"active" afterwards. `Before=phoenixd.service` makes sure the rules are in place before the first services
start. With `reload` you load the file again after a change (`ExecReload`).

Check the file first. No output means everything is fine. An error like `Could not resolve user` means that a
user (for example `caddy`) does not exist yet:

```bash
sudo nft -c -f /etc/nftables-local.conf
```

Then create and start the service:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now nft-local
```

Show the rules. The four lines must be visible:

```bash
sudo nft list table inet local
```

## Check

With `ulnbits` as a probe. `-m 3` gives up after 3 seconds:

```bash
sudo -u ulnbits curl -s -m 3 -o /dev/null -w '%{http_code}\n' http://127.0.0.1:9740/getinfo
```

This must **fail**: connection refused, output `000`.

```bash
sudo -u ualbyhub curl -s -m 3 -o /dev/null -w '%{http_code}\n' http://127.0.0.1:9740/getinfo
```

This must **answer**: `401` (connected, but without a password).

Then reopen the tunnel, in a **separate window** on your PC (see [SSH tunnel](/services/tunnel/)):

```bash
ssh -N -L 8029:127.0.0.1:8029 __HOSTNAME__
```

The window stays empty and open. Go to `http://localhost:8029` in the browser. Alby Hub must load. If it no
longer loads, the tunnel connection does not arrive as `__ADMIN_USER__`.

:::note[Limit of the rule]
The rule only protects connections via `localhost`. As `root` (that is, if `root` is taken over) it does not
help. If a service stops working after the rule, check with `sudo journalctl -u <service> -n 50` whether a
connection to a port is refused.
:::

That completes Part B. Continue with the [reboot test](/operations/reboot-test/).
