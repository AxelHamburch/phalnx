---
title: Automatic updates
description: Install Ubuntu security updates automatically and reboot the server at night when needed.
---

Ubuntu can install security updates on its own. That closes known holes without you having to think about it.
The services you install yourself (phoenixd, Alby Hub, LNbits, relay) do not update themselves. For those there
is the chapter [Running updates](/operations/updates/).

## Turn it on

```bash
sudo dpkg-reconfigure -plow unattended-upgrades
```

Answer with **Yes**. Then open the settings:

```bash
sudo nano /etc/apt/apt.conf.d/50unattended-upgrades
```

Check that this line is **not** commented out (no `//` in front):

```text
"${distro_id}:${distro_codename}-security";
```

## Fixed times for updates and reboot

By default Ubuntu installs updates **at a random time**, often around 06:00 with a random delay of up to one
hour. If a service like LNbits has to restart afterwards, that happens at an odd time like 06:36, and you do not
know who triggered the restart. That is why you put everything on fixed times:

| Time | What happens |
|---|---|
| `__UPDATE_TIME__` | Ubuntu installs updates, without a random delay. |
| `__REBOOT_TIME__` | If a reboot is needed (for example after a kernel update), the server reboots. |

So a reboot at **this** time always comes from the automatic updates. A reboot at any other time came from
you, from the provider or from a crash.

**1. Put updates on a fixed time, without a random delay:**

```bash
sudo systemctl edit apt-daily-upgrade.timer
```

Enter this there. The empty line `OnCalendar=` matters, it clears the default value:

```ini
[Timer]
OnCalendar=
OnCalendar=*-*-* __UPDATE_TIME__
RandomizedDelaySec=0
```

Save (Ctrl+X, Y, Enter) and check:

```bash
systemctl list-timers apt-daily-upgrade.timer
```

The `NEXT` column must show the time `__UPDATE_TIME__`.

**2. Turn off automatic service restarts by `needrestart`.** After updates (for example to `libc`),
`needrestart` otherwise restarts services like LNbits right away, in the middle of the update window:

```bash
sudo mkdir -p /etc/needrestart/conf.d
echo '$nrconf{restart} = "l";' | sudo tee /etc/needrestart/conf.d/99-no-autorestart.conf
```

`"l"` means: only list, restart nothing. The services keep running. The reboot at `__REBOOT_TIME__` later takes
care of restarting with the new libraries.

**3. Put the reboot on a fixed time.** Open the file in `nano` again:

```bash
sudo nano /etc/apt/apt.conf.d/50unattended-upgrades
```

Go to the end of the file with Ctrl+End and paste these two lines **in `nano`** (not in the terminal):

```text
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "__REBOOT_TIME__";
```

Save (Ctrl+X, Y, Enter). The server only reboots when an update requires it (the file
`/var/run/reboot-required` exists). If there is nothing to do, it stays on.

### When did the server last reboot?

```bash
last -x reboot shutdown | head
```

If it shows a reboot at `__REBOOT_TIME__`, it came from the automatic updates. The update log is in
`/var/log/unattended-upgrades/`.

### Install important and urgent updates right away

The fixed time is for the normal case. If there is an **urgent security hole**, do not wait for the night, but
install the update yourself, **at a time that suits you**:

```bash
sudo apt update && sudo apt upgrade -y
```

Then check whether a reboot is needed:

```bash
ls /var/run/reboot-required
```

If you get `No such file or directory`, **no** reboot is needed. That is the normal case. If the file exists,
reboot:

```bash
sudo reboot
```

After the reboot the file is gone, and the reboot at `__REBOOT_TIME__` is skipped that night. Then check as in
the [reboot test](/operations/reboot-test/) whether everything is running again.

The server can also reboot for other reasons (provider maintenance, crash). That is why **everything must run
again on its own after every reboot**. This needs three things that you set up in the next chapters:

- All services are enabled with `systemctl enable`.
- Alby Hub starts after phoenixd and the relay (`After=` and `Wants=`).
- Alby Hub unlocks itself (auto-unlock, see [Alby Hub](/services/albyhub/#auto-unlock)).

If you do not want to use auto-unlock, set `Automatic-Reboot "false"` and reboot yourself after updates when
you have time.

## Check

The dry run installs nothing, but shows whether the setting works. Otherwise a typo only becomes apparent once
no security updates have been installed for months:

```bash
sudo unattended-upgrade --dry-run --debug 2>&1 | tail -5
```

A line like `No packages found that can be upgraded unattended ...` is fine. The rest of the output does not
matter. With `Traceback` or `Error`, check the file `50unattended-upgrades` for typos.

Continue with the [service users](/server/service-users/).
