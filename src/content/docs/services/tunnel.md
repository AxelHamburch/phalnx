---
title: SSH tunnel
description: Reach Alby Hub and the initial setup of LNbits through an SSH tunnel, without opening a port.
---

## What a tunnel is

Alby Hub and LNbits cannot be reached from outside. So the browser on your PC cannot get there directly. An SSH
tunnel forwards a port on your PC through the existing SSH connection to the server:

```text
Browser → localhost:8029 (PC) ══ SSH connection ══> 127.0.0.1:8029 (server) → Alby Hub
```

To Alby Hub it looks as if the request came from the server itself. The traffic is encrypted by SSH, and no
port has to be opened. That is why Alby Hub, which can move money, needs no public address.

## 1. Allow the tunnel on the server (once)

The SSH hardening contains `AllowTcpForwarding no`, which blocks tunnels. You set it to "local only" and allow
only the targets Alby Hub and LNbits:

```bash
sudo nano /etc/ssh/sshd_config.d/00-hardening.conf
```

Replace the line `AllowTcpForwarding no` with:

```ini
AllowTcpForwarding local
PermitOpen 127.0.0.1:8029 127.0.0.1:5000
```

- `local` allows only tunnels from the PC to the server, none in the other direction.
- `PermitOpen` limits the targets to Alby Hub (8029) and LNbits (5000). A tunnel to other ports is refused.

```bash
sudo sshd -t && sudo systemctl restart ssh
```

`sshd -t` must print nothing. Your running session stays connected.

## 2. Open the tunnel (on your PC)

In a **separate window** (PowerShell or Git Bash):

```bash
ssh -N -L 8029:127.0.0.1:8029 -L 5000:127.0.0.1:5000 __HOSTNAME__
```

- `-L 8029:127.0.0.1:8029` means: "port 8029 on my PC → port 8029 on the server."
- `-N` starts no shell, only the tunnels are kept open. The window stays **empty**, that is normal. It only
  asks for the passphrase of your key.
- The window must **stay open** as long as you need the tunnel. You close it with **Ctrl+C**.

The short name `__HOSTNAME__` comes from the `.ssh\config` file (see [SSH hardening](/server/ssh-hardening/)).

## 3. Open in the browser

As long as the tunnel window is open, you reach these addresses in your PC's browser:

- Alby Hub: `http://localhost:8029`
- LNbits: `http://localhost:5000`

:::note[Reachable only after the installation]
The tunnel only forwards. Something must be running behind the ports. You install Alby Hub and LNbits only in
the next chapters. Until then the browser shows "connection refused" or "page not reachable". That is normal
and not an error. Try the addresses as soon as the respective chapter is done.
:::

## Optional: add the tunnel to `.ssh\config`

Then `ssh -N __HOSTNAME__` is enough:

```text
Host __HOSTNAME__
    HostName __SERVER_IP__
    Port __SSH_PORT__
    User __ADMIN_USER__
    IdentityFile ~/.ssh/__SSH_KEY__
    LocalForward 8029 127.0.0.1:8029
    LocalForward 5000 127.0.0.1:5000
```

With this entry, a normal `ssh __HOSTNAME__` opens the tunnels as well.

## If it does not work

- `channel 2: open failed: administratively prohibited`: `AllowTcpForwarding` or `PermitOpen` is wrong, or the
  port is not in `PermitOpen`.
- `bind [127.0.0.1]:8029: Address already in use`: Something on your PC is already using this port, usually an
  old tunnel. Close the old window.
- The page does not load: Is the service running? `sudo systemctl status albyhub --no-pager`.

:::note
On the server, the tunnel connection comes from the user `__ADMIN_USER__`. That is why this user is listed in
the [port rules](/services/port-rules/) for port 8029.
:::

Continue with [phoenixd](/services/phoenixd/).
