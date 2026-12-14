---
title: Security and benefits
description: Which security principles this system implements and which benefits it brings you.
---

The goal of this guide is a system that is **secure and flexible** at the same time. Secure does not mean
"unbreakable" here, but: if one component causes trouble, the damage stays small, and you can see what
happened. Flexible means: every component can be replaced, switched over or turned off on its own.

## The security principles

### 1. One user per service

phoenixd, Alby Hub, LNbits and the relay each run under their own Linux user without login, without password
and without `sudo`. The home directories have the permissions `700`, secrets `600`. Whoever takes over a
service only gets what that user may read, and not the data of the other services.

### 2. Expose nothing that is only needed locally

From outside, only SSH (on a custom port) and Caddy (80 and 443) are reachable. phoenixd, Alby Hub, LNbits and
the relay listen on `127.0.0.1`. Alby Hub, which can move money, gets **no** public address. You reach it
through an SSH tunnel.

### 3. Even locally, only those who must may connect

File permissions do not protect against the network. That is why a firewall rule per **user** decides who may
connect to which local port. LNbits, for example, cannot reach the API of phoenixd.

### 4. Login by SSH key only

No password, no root, a custom port, only one allowed user. Fail2ban blocks IP addresses that fail too often.

### 5. The seed stays with phoenixd

Alby Hub only gets the HTTP password of phoenixd, never the seed. LNbits gets **no** password of phoenixd at
all, but pays through an NWC connection with a **budget**.

### 6. Limit the damage

The budget of the NWC connection limits what LNbits can spend. For everything that only needs to read or create
invoices, phoenixd offers a password with restricted rights. As little balance as possible sits on the server,
the rest is in cold storage.

### 7. Services in a sandbox

Systemd takes additional rights away from the services: no access to other home directories, no new
privileges, no writing to the system.

### 8. Extra protection for the web interface

The LNbits admin area sits behind a second password in Caddy. Fail2ban counts failed web logins and blocks
attackers.

### 9. Updates and reboots without manual work

Ubuntu security updates run automatically. After a reboot, all services start on their own in the right order,
and Alby Hub unlocks itself. An explicit reboot test checks this.

### 10. No unnecessary keys on the server

No access keys that may do more than necessary (for example for cloud backups) are stored on the server.
Backups leave the server only encrypted.

## The benefits

- **Flexible:** LNbits is deliberately independent of Alby Hub and the relay. You can switch the funding source
  to phoenixd or another wallet within a minute, without hunting down a dependency error.
- **Replaceable:** Every component has a clear interface. Alby Hub, the relay or the web interface can be
  replaced without rebuilding the rest.
- **Inexpensive:** Everything runs on a small VPS with 2 GB of RAM.
- **Traceable:** Every step has a check. At the end there is a checklist you can repeat after every major
  change.
- **Way back in:** Even with a wrong SSH setting, you can get back onto the server through your provider's web
  console.
- **Your own control:** Seed, channel and data stay with you.

## What the system does not do

:::caution[The remaining risk]
Everything runs on **one** server. A takeover of `root`, a kernel vulnerability or a mistake in the SSH
configuration therefore affects all services. The hardening makes this less likely, it does not make it
impossible. Keep the balance on the server small.
:::

- **Auto-unlock stores the Alby Hub unlock password in plain text.** That is the price for everything running
  again on its own after a reboot. You can do without it and unlock by hand (see
  [Alby Hub](/services/albyhub/#auto-unlock)).
- **Fail2ban only slows down password guessing.** It does not prevent holes in extensions or attacks with a
  valid token.
- **Alby Hub has no public website.** You reach it only through an SSH tunnel from your PC. Technically the
  program cannot be limited to the local address. That is why the firewall blocks the port from outside. If the
  firewall fails, Alby Hub would be visible on the internet.
- **Updates remain your job.** Ubuntu updates itself, phoenixd, Alby Hub, LNbits and the relay do not. The
  chapter [Running updates](/operations/updates/) shows how.

Continue with the [overview and architecture](/start/overview/).
