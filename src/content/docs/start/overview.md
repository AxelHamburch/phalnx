---
title: Overview and architecture
description: How the components work together, which names and ports are used and in which order everything starts.
---

## The components

The diagram shows the VPS with its zones. Arrows are allowed connections. Where there is no arrow, two
components cannot talk to each other.

```mermaid
%%{init: {"flowchart": {"padding": 16, "nodeSpacing": 30, "rankSpacing": 55, "subGraphTitleMargin": {"top": 6, "bottom": 14}}}}%%
flowchart TB
  V["Visitor<br/>browser"]
  A["Admin PC<br/>SSH connection"]

  subgraph PUB["Publicly reachable"]
    direction LR
    C["Caddy<br/>port 80 and 443"]
    S["sshd<br/>SSH port, keys only"]
  end

  subgraph INT["Local only, one user per service"]
    direction LR
    L["LNbits<br/>127.0.0.1:5000"]
    H["Alby Hub<br/>port 8029, blocked from outside"]
    R["Relay (strfry)<br/>127.0.0.1:7777"]
  end

  subgraph SAFE["Vault"]
    P["phoenixd<br/>127.0.0.1:9740<br/>holds the seed"]
  end

  AC["ACINQ node<br/>only channel partner"]
  LN["Lightning Network"]

  V -->|HTTPS| C
  A -->|SSH| S
  C -->|reverse proxy| L
  S -.->|tunnel| H
  L -->|NWC| R
  H -->|NWC| R
  H -->|HTTP API with password| P
  P -->|one channel, outgoing| AC
  AC -->|forwards| LN

  classDef public fill:#fde68a,stroke:#b45309,color:#1f2937
  classDef internal fill:#bfdbfe,stroke:#1d4ed8,color:#1f2937
  classDef safe fill:#bbf7d0,stroke:#15803d,color:#1f2937
  classDef outside fill:#e5e7eb,stroke:#6b7280,color:#1f2937
  class C,S public
  class L,R,H internal
  class P safe
  class V,A,AC,LN outside
  style PUB fill:#fffbeb,stroke:#b45309,color:#1f2937
  style INT fill:#eff6ff,stroke:#1d4ed8,color:#1f2937
  style SAFE fill:#f0fdf4,stroke:#15803d,color:#1f2937
```

**Colors:** Yellow is publicly reachable, blue runs only locally on the server, green is the vault with the
seed. Dashed lines run **through the SSH tunnel**. So you never reach Alby Hub through a website on the
internet.

phoenixd does **not** talk to the Lightning Network itself. It has exactly **one channel to the node of
ACINQ**, the provider of phoenixd, and ACINQ forwards payments. Your node is therefore a **hidden** (private)
node: it is not publicly announced in the network and accepts no connections from outside.

### How a payment works

When someone pays an invoice in LNbits, LNbits never talks to phoenixd directly. The request goes through the
relay to Alby Hub, and only Alby Hub may talk to phoenixd.

```mermaid
sequenceDiagram
  autonumber
  actor User as User in LNbits
  participant L as LNbits
  participant R as Relay
  participant H as Alby Hub
  participant P as phoenixd
  participant N as ACINQ node

  User->>L: Pay invoice
  L->>R: NWC request (encrypted)
  R->>H: Pass on request
  H->>H: Check the connection's budget
  H->>P: Trigger payment (HTTP API)
  P->>N: Send payment
  Note over N: forwards into the Lightning Network
  N-->>P: Confirmation
  P-->>H: Result
  H-->>R: NWC response (encrypted)
  R-->>L: Pass on response
  L-->>User: Paid
```

The **budget** in step 4 limits the damage: whoever takes over LNbits can only spend as much as the NWC
connection allows.

### The components in detail

| Component | Task |
|---|---|
| **phoenixd** | The Lightning node. Holds seed and channel. |
| **Alby Hub** | Controls phoenixd and hands out NWC connections with a budget. Reachable only through an SSH tunnel. |
| **Relay (strfry)** | Forwards the NWC messages locally, without a detour through the internet. |
| **LNbits** | Web interface with wallets and extensions. Pays only via NWC, with a budget. |
| **Caddy** | Makes only LNbits public, with HTTPS and password protection for the admin area. |

Alby Hub and LNbits **never** talk to each other directly. Both connect outgoing to the relay. LNbits sends an
encrypted request to the relay, the relay passes it on to Alby Hub, and the answer travels back the same way.
The relay cannot read the content.

## Names and defaults

You can change the names in the table. You set admin user, server name and SSH port via **My values**, the
service users stay fixed in this guide.

| What | Name | Purpose |
|---|---|---|
| Server | `__HOSTNAME__` | Host name |
| Admin user | `__ADMIN_USER__` | The only user who logs in via SSH and may use `sudo` |
| Service user 1 | `uphoenixd` | Only for **phoenixd** (holds the seed) |
| Service user 2 | `ualbyhub` | Only for **Alby Hub** |
| Service user 3 | `ulnbits` | Only for **LNbits** |
| Service user 4 | `urelay` | Only for the **local relay** |
| SSH port | `__SSH_PORT__` | Instead of 22 |

The prefix `u` stands for "user of the service". The admin user must always be separate from the service
users.

## Ports

| Port | Address | Program | Reachable for |
|---|---|---|---|
| `__SSH_PORT__` | all | sshd | everyone (with key) |
| 80, 443 | all | Caddy | everyone |
| 9740 | 127.0.0.1 | phoenixd | `ualbyhub`, `uphoenixd` |
| 8029 | blocked from outside by the firewall | Alby Hub | `ualbyhub`, admin only through the SSH tunnel |
| 5000 | 127.0.0.1 | LNbits | `ulnbits`, `caddy` |
| 7777 | 127.0.0.1 | Relay | `urelay`, `ualbyhub`, `ulnbits` |

phoenixd itself connects **outgoing** to the ACINQ node (port 9735) and keeps its one channel there. You do not
need to open anything on the server for this. The firewall allows outgoing traffic anyway. You only need a rule
if you restrict outgoing connections yourself.

## Order after a reboot

```text
phoenixd  →  relay  →  albyhub        lnbits (5 seconds later, without dependency)
```

Alby Hub starts only once phoenixd and the relay are up. LNbits **deliberately does not** depend on them. That
way the funding source can be switched at any time without a stopped service blocking LNbits. A fixed wait of 5
seconds gives the others a small head start.

## The decision: one server for everything

phoenixd, Alby Hub, LNbits and the relay run on the same server. That saves costs. The remaining risk (a root
takeover, kernel vulnerability or SSH mistake affects everything) exists just the same on a server with only
Alby Hub. It is kept small with little balance and the hardening in this guide.

## The path through the guide

1. **Part A** sets up the server and hardens it.
2. **Part B** installs the services in the order phoenixd, Alby Hub, relay, LNbits, Caddy.
3. **Part C** checks everything, shows updates and emergencies.
4. **Part D** is optional: Telegram notifications, the nightly backup, off-site storage and restore.

Why Caddy comes last: Alby Hub and LNbits create the admin account on the **first visit**. Whoever opens the
page first becomes admin. That is why you do the initial setup through the SSH tunnel, before anything is
public.

Continue with the [preparation](/start/preparation/).
