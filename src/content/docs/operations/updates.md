---
title: Running updates
description: Check versions and update the components that do not update themselves. With a backup, a way back and a test after every step.
---

Ubuntu updates itself (see [Automatic updates](/server/auto-updates/)). **phoenixd, Alby Hub, LNbits and the
relay do not.** You installed them by hand, so you also update them by hand. This chapter shows for each
component how to check the installed version, find the newest one and update.

:::caution[Ground rules for every update]
1. **Read the release notes** before you update. Especially for new major versions.
2. **One component after the other.** After each update, test a small payment before you move on to the next.
3. **Back up first** (copy the data directory) and keep the old state so you can go back.
4. **Do not update in the middle of a payment** and not while a channel has activity.
:::

## Overview

| Component | Installed version | Newest version | Updates itself |
|---|---|---|---|
| Ubuntu and packages | `apt list --upgradable` | `sudo apt update` | yes (security updates) |
| Caddy | `caddy version` | `apt policy caddy`, [release page](https://github.com/caddyserver/caddy/releases) | no, via `apt` |
| Fail2ban | `fail2ban-client --version` | `apt policy fail2ban` | no, via `apt` |
| phoenixd | see below | [release page](https://github.com/ACINQ/phoenixd/releases) | no |
| Alby Hub | see below | [release page](https://github.com/getAlby/hub/releases) | no |
| Relay (strfry) | see below | [tags page](https://github.com/hoytech/strfry/tags) | no |
| LNbits | see below | [release page](https://github.com/lnbits/lnbits/releases) | no |

## Look up the newest version

Check **before every update** whether there is a newer version at all. That saves you the effort. This block
queries all components at once. Copy it and paste it on the server:

```bash
echo "== phoenixd =="
curl -s https://api.github.com/repos/ACINQ/phoenixd/releases/latest | grep '"tag_name"'
echo "== Alby Hub =="
curl -s https://api.github.com/repos/getAlby/hub/releases/latest | grep '"tag_name"'
echo "== LNbits =="
curl -s https://api.github.com/repos/lnbits/lnbits/releases/latest | grep '"tag_name"'
echo "== Relay (strfry) =="
git ls-remote --tags --sort=-v:refname https://github.com/hoytech/strfry.git | head -3
echo "== Caddy =="
apt-cache policy caddy | grep -E "Installed|Candidate"
```

Under each heading is the newest version. For phoenixd, Alby Hub and LNbits it is the `"tag_name"` line, for
strfry the top line (`refs/tags/1.1.3` means version 1.1.3, tags with `beta` are pre-releases). For Caddy you
compare `Installed` with `Candidate`. strfry does not publish releases, only tags. That is why the command
queries the tags there.

The installed version is shown by the command for each component further below. You can also see the newest
version in the browser:

- phoenixd: [github.com/ACINQ/phoenixd/releases](https://github.com/ACINQ/phoenixd/releases)
- Alby Hub: [github.com/getAlby/hub/releases](https://github.com/getAlby/hub/releases)
- LNbits: [github.com/lnbits/lnbits/releases](https://github.com/lnbits/lnbits/releases)
- Relay (strfry): [github.com/hoytech/strfry/tags](https://github.com/hoytech/strfry/tags)
- Caddy: [github.com/caddyserver/caddy/releases](https://github.com/caddyserver/caddy/releases)

For Caddy, `Candidate` is what counts, because that is the version `apt` really installs. A new version often
appears on the release page a few days earlier than in the package archive.

## Ubuntu and the packages

Security updates and the reboot run **automatically**, see [Automatic updates](/server/auto-updates/). You only
need to do it by hand to react **quickly**, for example to an urgent security update. One command does
everything:

```bash
sudo apt update && apt list --upgradable && sudo apt upgrade
```

If a reboot is needed afterwards (`*** System restart required ***` at login), reboot the server at a suitable
time:

```bash
sudo reboot
```

After the reboot the usual rule applies: all services must run on their own, see
[Reboot test](/operations/reboot-test/).

**Is the automation working?** Show when packages were last updated and when the server was last rebooted:

```bash
grep -E "^Start-Date" /var/log/apt/history.log | tail -n 3; last -x reboot | head -n 3
```

The first output shows the last update runs, the second the last reboots. Both should match the times from
[Automatic updates](/server/auto-updates/). If the last update run was weeks ago, the automation is not working
properly.

## Caddy

```bash
caddy version
```

Check whether there is a newer version. The "Candidate" line shows the available version:

```bash
sudo apt update && apt policy caddy
```

If "Installed" equals "Candidate", you are up to date. Otherwise:

```bash
sudo apt install --only-upgrade caddy
```

Then check the site in the browser and `sudo systemctl status caddy --no-pager`. The Caddyfile is kept.

## phoenixd

phoenixd holds the seed and the channel. Update it with particular care.

**Check the version:**

```bash
sudo -u uphoenixd -H /home/uphoenixd/phoenixd/phoenix-cli getinfo
```

The newest version is on the [release page](https://github.com/ACINQ/phoenixd/releases). The output contains
the version (`version`, the number before the dash is the release version) and important data about your
channel:

```json
{
    "nodeId": "03aa…(node ID)",
    "channels": [
        {
            "state": "Normal",
            "channelId": "f80b…(channel ID)",
            "balanceSat": 10000,
            "inboundLiquiditySat": 2000000,
            "capacitySat": 2010000,
            "fundingTxId": "a6c7…(transaction ID)"
        }
    ],
    "chain": "mainnet",
    "blockHeight": 900000,
    "version": "0.9.3-66420de"
}
```

The values here are examples.

- `version`: the installed phoenixd version. Compare the number before the dash with the release page.
- `state`: `Normal` means the channel is open and working.
- `balanceSat`: your balance in the channel, i.e. what you can spend.
- `inboundLiquiditySat`: how much you can still receive.
- `capacitySat`: the total size of the channel.
- `blockHeight`: the state of the Bitcoin blockchain that phoenixd knows.

**Update:**

```bash
sudo systemctl stop phoenixd
```

```bash
sudo -u uphoenixd -H bash -c 'cd ~ && exec bash'
```

In the shell of `uphoenixd`. Enter the new version under **My values**:

```bash
cd ~
VERSION=__VERSION_PHOENIXD__
wget https://github.com/ACINQ/phoenixd/releases/download/v$VERSION/phoenixd-$VERSION-linux-x64.zip
wget https://github.com/ACINQ/phoenixd/releases/download/v$VERSION/SHA256SUMS.asc
sha256sum -c --ignore-missing SHA256SUMS.asc
```

`OK` must appear. Then you swap the program files. The folder with seed and data (`~/.phoenix`) stays
**untouched**. You keep the old state. `rm -rf phoenixd-alt` first deletes the one from the previous update
if it is still there:

```bash
rm -rf phoenixd-alt
mv phoenixd phoenixd-alt
unzip phoenixd-$VERSION-linux-x64.zip
mv phoenixd-$VERSION-linux-x64 phoenixd
rm phoenixd-$VERSION-linux-x64.zip SHA256SUMS.asc
exit
```

```bash
sudo systemctl start phoenixd
```

**Check:**

```bash
sudo systemctl status phoenixd --no-pager
sudo -u uphoenixd -H /home/uphoenixd/phoenixd/phoenix-cli getinfo
```

Then send a small payment. If everything works, delete `phoenixd-alt` after a few days.

**Back to the old state:** `sudo systemctl stop phoenixd`, then as `uphoenixd` `rm -r phoenixd` and
`mv phoenixd-alt phoenixd`, then `sudo systemctl start phoenixd`.

## Alby Hub

**Check the version:**

```bash
curl -s http://127.0.0.1:8029/api/info | grep -o '"version":"[^"]*"'
```

The newest version is on the [release page](https://github.com/getAlby/hub/releases). Only update if it is
higher.

**Update.** First stop Alby Hub and back up the data:

```bash
sudo systemctl stop albyhub
```

```bash
sudo -u ualbyhub cp -a /home/ualbyhub/data /home/ualbyhub/data-backup-$(date +%F-%H%M)
```

The folder gets the date and time in its name, for example `data-backup-2026-12-28-1335`. That keeps every backup
separate.

The backup contains secrets. It stays on the server in the home directory (`700`) and does not belong in an
unprotected backup. Then download the new version:

```bash
sudo -u ualbyhub -H bash -c 'cd ~ && exec bash'
```

```bash
cd ~
wget https://github.com/getAlby/hub/releases/latest/download/albyhub-Server-Linux-x86_64.tar.bz2
rm -rf albyhub-alt
mv albyhub albyhub-alt
mkdir albyhub
tar -xjf albyhub-Server-Linux-x86_64.tar.bz2 -C albyhub
rm albyhub-Server-Linux-x86_64.tar.bz2
ls albyhub
exit
```

`rm -rf albyhub-alt` deletes the old state from the previous update if it is still there. Otherwise `mv` fails.
`ls albyhub` must show `bin` and `lib`. Your data (`~/data`) and `albyhub.env` stay unchanged.

```bash
sudo systemctl start albyhub
```

**Check:**

```bash
sudo systemctl status albyhub --no-pager
```

It must say `active (running)`. Then check the version again:

```bash
curl -s http://127.0.0.1:8029/api/info | grep -o '"version":"[^"]*"'
```

It must now show the new version. If there is no output, Alby Hub is still starting: wait a moment and repeat.
You show errors in the log like this:

```bash
sudo journalctl -u albyhub --since "10 min ago" --no-pager | grep -iE "error|fatal|panic"
```

There should be **no** output. Then open Alby Hub through the tunnel. Without a password prompt (auto-unlock)
and with a visible balance it is fine. Send a small payment from LNbits. New versions of Alby Hub can migrate the
database. That is why the backup beforehand matters.

**Back to the old state:** `sudo systemctl stop albyhub`, then delete `albyhub`, rename `albyhub-alt` back to
`albyhub` and restore the newest backup (`data-backup-…`) if the database has changed.

## Relay (strfry)

**Check the version:**

```bash
sudo -u urelay git -C /home/urelay/strfry describe --tags
```

First check on the [strfry tags page](https://github.com/hoytech/strfry/tags) whether there is a newer version.
The update is only worth it if a higher number than the installed one is listed there.

:::note[This takes a while]
Compiling strfry (`make`) takes **several minutes**, on a small server even longer. Wait until the prompt comes
back and do not abort.
:::

**Update.** The relay stores nothing important. Connections drop briefly:

```bash
sudo -u urelay -H bash -c 'cd ~/strfry && exec bash'
```

```bash
git fetch --tags
git checkout $(git describe --tags $(git rev-list --tags --max-count=1))
git submodule update --init
make -j1
ls -la strfry
exit
```

`make -j1` needs the swap from the chapter [Swap and keyboard layout](/server/swap-keyboard/). Then restart the
relay:

```bash
sudo systemctl restart relay
```

**Check:**

```bash
sudo ss -tlnp | grep 7777
sudo ss -tnp | grep 7777
```

`127.0.0.1:7777` and an `ESTAB` connection to `albyhub` must appear. If necessary, restart Alby Hub and LNbits so
that they reconnect.

## LNbits

**Check the version:**

```bash
sudo -u ulnbits git -C /home/ulnbits/lnbits describe --tags
```

The LNbits admin interface also shows the version. The newest version is on the
[release page](https://github.com/lnbits/lnbits/releases).

**Update.** First back up the data:

```bash
sudo systemctl stop lnbits
```

```bash
sudo -u ulnbits cp -a /home/ulnbits/lnbits/data /home/ulnbits/lnbits/data-backup-$(date +%F-%H%M)
```

The backup contains secrets and stays on the server. Then:

```bash
sudo -u ulnbits -H bash -c 'cd ~/lnbits && exec bash'
```

This fetches the newest finished version (without pre-releases):

```bash
git fetch --tags
git checkout $(git tag --sort=-v:refname | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | head -1)
~/.local/bin/uv sync --all-extras
exit
```

If you want a **specific** version, replace the `git checkout` line with `git checkout v1.7.1` (your version
number with a `v` in front).

```bash
sudo systemctl start lnbits
```

**Check:**

```bash
sudo journalctl -u lnbits -n 50 --no-pager
sudo journalctl -u lnbits -n 50 --no-pager | grep -i nwc
```

The second line shows whether the funding source (NWC) is running. There are two more commands for watching.
Follow along live, starting with the events of the last two hours (stop with **Ctrl+C**):

```bash
sudo journalctl -u lnbits -f --since "2 hour ago"
```

Look at a specific time range (the date is an example, insert your range):

```bash
sudo journalctl -u lnbits --since "2026-11-14 05:00:00" --until "2026-11-14 08:00:00"
```

Open LNbits and send 100 sats. Also check whether your **extensions** still work, because they have to match the
version.

### Extensions after an update

LNbits updates installed extensions by itself, at startup and by default every 24 hours. If LNbits loads new
files while running, the address of the interface stays the same (LNbits only appends the start time of the
server). The browser can then keep using the **old** file together with the new page (from a tab that is still
open or from its cache). LNbits sends no validity information with these files, so this is not certain, but after
reinstalling the same version it is likely. It shows up, for example, as a frozen page or as an error like
`… is not a function` in the browser console (`F12`).

You fix it like this:

1. Restart LNbits: `sudo systemctl restart lnbits` or **Restart server** in the admin area.
2. **Hard-reload** the page once (`Ctrl+Shift+R`).

The settings for this are in the admin area under **Settings → Extensions**: **Update extensions on startup** and
**Extension update interval (hours)**. With `0` there are no more scheduled updates, only at startup.

**Back to the old state:** `sudo systemctl stop lnbits`, as `ulnbits` in the `lnbits` folder go back with
`git checkout v<old version>`, run `uv sync --all-extras` and restore the newest backup (`data-backup-…`) if the database has changed.

## Clean up backups after the update

An update leaves old program states (`phoenixd-alt`, `albyhub-alt`) and copies of the data (`data-backup-…`)
behind. They contain the same secrets as the originals. Once everything has been running safely for a few days
and you **do not want to go back** anymore, delete them. First show what exists:

```bash
sudo bash -c 'ls -d /home/uphoenixd/phoenixd-alt /home/ualbyhub/albyhub-alt /home/ualbyhub/data-backup* /home/ulnbits/lnbits/data-backup*'
```

`ls` reports folders that do not exist as errors. That is fine, you did not create them during this update.
Then delete everything at once, including **all** data backups:

```bash
sudo rm -rf /home/uphoenixd/phoenixd-alt
sudo rm -rf /home/ualbyhub/albyhub-alt
sudo bash -c 'rm -rf /home/ualbyhub/data-backup*'
sudo bash -c 'rm -rf /home/ulnbits/lnbits/data-backup*'
```

:::caution[Do not delete too early]
Afterwards there is **no way back** to the old state. Only delete once the update check has passed and the
service has been running without errors for a few days. The `~/.phoenix` folder with the seed is **not** part of
this and stays untouched. The commands only delete the folders named. The asterisk stands for everything
that starts with `data-backup`.
:::

## How often

| What | How often |
|---|---|
| Ubuntu packages | automatic. By hand only when it is urgent, and now and then a check that the automation runs |
| Caddy and Fail2ban | with the Ubuntu packages |
| phoenixd, Alby Hub, LNbits, relay | with every new version that is security relevant, otherwise every few weeks. Follow the release pages. |

After major changes, repeat the [checklist](/operations/checklist/).
