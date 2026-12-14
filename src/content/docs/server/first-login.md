---
title: First login and updates
description: Log in as root, update the system, set server name and time zone and install the first packages.
---

This step runs **once as `root`**, with the password your provider gave you. After that you only work as your
own admin user.

## Log in

On your PC (terminal, PowerShell on Windows):

```powershell
ssh root@__SERVER_IP__
```

The first time, SSH asks whether you trust the server. Answer with `yes`.

## Update and set up the system

On the server as `root`:

```bash
apt update && apt upgrade -y
```

```bash
hostnamectl set-hostname __HOSTNAME__
timedatectl set-timezone __TIMEZONE__
```

```bash
apt install -y ufw fail2ban unattended-upgrades curl nano
```

If asked about configuration files, keep the existing version.

## Reboot

Reboot the server once now. That activates a new kernel, and the new server name takes effect everywhere:

```bash
reboot
```

Wait about a minute and then log in again as `root`:

```powershell
ssh root@__SERVER_IP__
```

## Check

The prompt now shows `root@__HOSTNAME__` instead of the provider's old name. Then check:

```bash
hostnamectl
timedatectl
```

Your server name (`Static hostname: __HOSTNAME__`) and your time zone must appear.

Continue with [Swap and keyboard layout](/server/swap-keyboard/).
