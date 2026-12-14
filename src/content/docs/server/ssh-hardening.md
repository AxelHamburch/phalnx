---
title: SSH hardening and firewall
description: SSH with keys only, without root, on a custom port, and the firewall with the three ports needed.
---

Now SSH gets locked down: keys only, no password, no root, a custom port, one allowed user. Plus the firewall.

All commands as `__ADMIN_USER__` on the server. The window with the root session stays open until all tests
have passed.

## Create the configuration

Instead of changing `sshd_config`, you create a file of your own. The name starts with `00-`, because with SSH
the **first value read** wins. Cloud images often ship a file `50-cloud-init.conf` with
`PasswordAuthentication yes` that would otherwise win.

```bash
sudo nano /etc/ssh/sshd_config.d/00-hardening.conf
```

```ini
Port __SSH_PORT__
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AuthenticationMethods publickey
AllowUsers __ADMIN_USER__
MaxAuthTries 3
LoginGraceTime 30
MaxSessions 3
X11Forwarding no
AllowTcpForwarding no
AllowAgentForwarding no
ClientAliveInterval 300
ClientAliveCountMax 2
```

- `AllowUsers` makes sure that `uphoenixd`, `ualbyhub` and all others can **never** log in via SSH.
- `AllowTcpForwarding no` prevents SSH tunnels. You later allow one specifically for access to Alby Hub
  (chapter [SSH tunnel](/services/tunnel/)).

## Open the firewall before SSH changes the port

Otherwise you lock yourself out:

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow __SSH_PORT__/tcp comment 'SSH'
sudo ufw allow 80/tcp comment 'HTTP (Caddy)'
sudo ufw allow 443/tcp comment 'HTTPS (Caddy)'
```

```bash
sudo ufw enable
```

Confirm with `y`. The running SSH session stays connected. Then:

```bash
sudo ufw status verbose
```

## Check the configuration

```bash
sudo sshd -t
```

No output means everything is fine. Then you see what SSH would actually use:

```bash
sudo sshd -T | grep -E '^(port|permitrootlogin|passwordauthentication|allowusers|authenticationmethods) '
```

The output must look like this (with your values for port and user):

```text
port __SSH_PORT__
permitrootlogin no
passwordauthentication no
allowusers __ADMIN_USER__
authenticationmethods publickey
```

## Restart SSH (Ubuntu 24.04)

On Ubuntu 24.04, SSH is started via `ssh.socket`, and the socket sets the port. A `Port` in the configuration
is then not enough. That is why you turn the socket off:

```bash
sudo systemctl disable --now ssh.socket
sudo systemctl enable --now ssh.service
sudo systemctl restart ssh
```

Check which port SSH listens on:

```bash
sudo ss -tlnp | grep sshd
```

`:__SSH_PORT__` must appear, not `:22`.

## Tests (new window, keep the old one open)

On your PC:

```powershell
ssh -p __SSH_PORT__ -i $HOME/.ssh/__SSH_KEY__ __ADMIN_USER__@__SERVER_IP__
```

This **must work**. The next two must **fail**:

```powershell
ssh -p __SSH_PORT__ root@__SERVER_IP__
```

Expected: `Permission denied (publickey)`.

```powershell
ssh -p __SSH_PORT__ -o PubkeyAuthentication=no __ADMIN_USER__@__SERVER_IP__
```

Expected: fails, **no** password prompt appears.

Only when all three tests turn out as expected do you close the root session.

## Handy: a short name on your PC

So that you do not have to type port, user and key every time, you create an entry in
`C:\Users\<you>\.ssh\config` on your PC. The file has no extension. If it does not exist, create it:

```powershell
if (-not (Test-Path $HOME\.ssh\config)) { New-Item -ItemType File $HOME\.ssh\config -Force }
notepad $HOME\.ssh\config
```

```text
Host __HOSTNAME__
    HostName __SERVER_IP__
    Port __SSH_PORT__
    User __ADMIN_USER__
    IdentityFile ~/.ssh/__SSH_KEY__
```

After that, this is enough:

```powershell
ssh __HOSTNAME__
```

## Emergency: locked out

If you have locked yourself out, open the provider's **web console** and log in as `__ADMIN_USER__` with the
password (the console does not run over SSH). Fix `/etc/ssh/sshd_config.d/00-hardening.conf` and restart SSH:

```bash
sudo systemctl restart ssh
```

More hints are in the chapter [Emergency and troubleshooting](/operations/emergency/).

Continue with [Fail2ban for SSH](/server/fail2ban-ssh/).
