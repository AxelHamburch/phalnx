---
title: Preparation and usage
description: What you need beforehand and how to work with this guide, including placeholders, terminal and nano.
---

## What you need

- A **VPS with Ubuntu 24.04 LTS** and at least 2 GB of RAM. This guide applies to Ubuntu 24.04 only.
- A **domain** for LNbits where you can set an A record.
- A **computer for the setup** (Windows, macOS or Linux) with a terminal and `ssh`. Windows 10 and 11 include
  PowerShell and `ssh`, macOS and Linux have the terminal. The examples show PowerShell. The same `ssh` commands
  work on macOS and Linux.
- A **password manager** for the passphrase of the SSH key, the admin password and other passwords.
- Some **time and calm**. The guide is built so that you check every step before you continue.

## VPS recommendation

I tested the Phalnx stack on an inexpensive **netcup VPS nano G11.5s** with 2 vCores, 2 GB RAM and 60 GB SSD
for less than 4 euros a month (price at the time of the test, it may change).

[![netcup VPS nano G11.5s: 2 vCores, 2 GB RAM, 60 GB SSD](../../../assets/netcup-vps-nano.png)](https://www.netcup.com/en/?ref=261688)

**My experience with netcup:**

- The data centers are in Europe.
- The technical equipment is very good. I have had no problems so far.
- The customer and control panel looks a bit dated, and provisioning is often not "immediate". You may have to
  accept some waiting time.
- Customer service seems overloaded and responds slowly. That earns netcup bad ratings on review portals.
  Anyone who knows what they want and has set up the server once hardly needs the service and gets an
  unbeatable price-performance ratio.

:::tip[Support Phalnx]
The image and [this link](https://www.netcup.com/en/?ref=261688) lead to netcup with my referral link. If you
order through it, you support this site. The price stays the same for you. Choose
**Server → vServer Lite → VPS nano G11.5s** there. Any other provider with Ubuntu 24.04 and at least 2 GB of RAM
works just as well.
:::

## Before you start

- [ ] Choose Ubuntu version **24.04 LTS** at the provider.
- [ ] Open and try the **web console** (emergency access) in the provider's customer area. It is your way back
      in if you lock yourself out.
- [ ] Create a **firewall** at the provider, if available: incoming only TCP `__SSH_PORT__`, `80` and `443`.
- [ ] Note down the **IP of the server**. In this guide it is called `__SERVER_IP__`.

## Prepare the password manager

During the setup many credentials, addresses and commands come up. Create an entry **login and password list**
in your password manager beforehand and fill it in step by step. That saves you searching and prevents
mistakes. The template uses your values from **My values**:

```text
LNbits domain:           __DOMAIN__
Server IP:               __SERVER_IP__
Server name:             __HOSTNAME__
SSH port:                __SSH_PORT__
Admin user:              __ADMIN_USER__
Admin user password:     ...
SSH passphrase:          ...

Login:                   ssh -p __SSH_PORT__ -i $HOME/.ssh/__SSH_KEY__ __ADMIN_USER__@__SERVER_IP__
Login short:             ssh __HOSTNAME__
phoenixd seed:           ...
Alby Hub password:       ...
Tunnel to Alby Hub:      ssh -N -L 8029:127.0.0.1:8029 __HOSTNAME__
Alby Hub in browser:     http://localhost:8029
LNbits super user:       e.g. SuperUser
LNbits super password:   ...
NWC address from Alby:   nostr+walletconnect://<key>?relay=ws://127.0.0.1:7777&secret=<secret>
LNbits user:             e.g. YourName
LNbits user password:    ...
Caddy user:              __CADDY_USER__
Caddy password:          ...
```

Fill in the fields with `...` as soon as you have completed the respective step. The commands in the list are
`ssh` commands for copying. The line **Login short** works once you have created the entry in `.ssh\config`
(see [SSH tunnel](/services/tunnel/#optional-add-the-tunnel-to-sshconfig)).

Also store the **credentials of your VPS provider** in the password manager.

:::note[Only the credentials for long-term operation]
The list contains only the **important, recurring** logins and passwords for long-term operation. During the
installation you also need **temporary** details, for example the root password from the provider or a
password of phoenixd that you keep briefly to pass it on to the next place. You no longer need such values
afterwards. Delete them as soon as the respective step is done.
:::

:::caution[Seed and NWC address are money]
Anyone who knows the **phoenixd seed** can take your balance. The **NWC address** allows payments within its
budget. Protect the password manager with a strong master password and, if possible, a second factor. Also
write the seed down **on paper** and keep it separately. Do not store it unprotected in a cloud.
:::

### Recommendation: Standard Notes

[Standard Notes](https://standardnotes.com/) works well for this. It is an end-to-end encrypted note app
whose content only you can read. It is easy to use and runs on PC and phone. Any other password manager you
trust works just as well. What matters is that the list is **encrypted** and stored in a place you can reach
even if your PC fails.

## My values

In the header there is the **My values** button. There you enter, for example, your server IP, your SSH port
and your domain. All **highlighted** parts in the commands use these values, and so does the copy button of the
code blocks. The values are stored only in your browser.

An example: the following command first shows the default values. Change port, user or IP in the panel, and
the command (and its copy button) then contains your values.

```bash
ssh -p __SSH_PORT__ __ADMIN_USER__@__SERVER_IP__
```

## Where do you enter the commands?

Before each block it says **where** it runs. That matters, because many errors happen when a command is run in
the wrong place.

| Place | Recognizable by | What belongs here |
|---|---|---|
| **Your PC** (terminal, PowerShell on Windows) | `PS C:\Users\...>` or `$` | `ssh-keygen`, the tunnel, connection test |
| **Server as `root`** | `root@__HOSTNAME__:~#` | Only the very first steps |
| **Server as `__ADMIN_USER__`** | `__ADMIN_USER__@__HOSTNAME__:~$` | Almost all commands with `sudo` |
| **Shell of a service** | `uphoenixd@__HOSTNAME__:~$` | Installing a service. There is **no** `sudo` there |

This is how you open and leave a shell as a service user:

```bash
sudo -u uphoenixd -H bash -c 'cd ~ && exec bash'
```

With `exit` you return to `__ADMIN_USER__`. You always enter commands with `sudo` as `__ADMIN_USER__`,
**never** in the shell of a service. There the system reports "not in the sudoers file". That is how it should
be.

## Copying and pasting commands

- Every code block has a **copy button**. Use it instead of selecting text.
- Commands spread over several lines are often intentional. Where a step has to wait for the previous one, the
  commands are in **separate blocks**. Enter them one after the other.
- If a command contains angle brackets like `<hash>`, replace them **including the brackets** with your value.
  Otherwise Bash reads `<...>` as a redirection and reports `No such file or directory`.

## Editing files with nano

You edit configuration files with `nano`:

| Action | Keys |
|---|---|
| Exit | **Ctrl+X** |
| Save (after Ctrl+X) | **Y**, then **Enter** (on some keyboards "Return") |
| Search | **Ctrl+W** |

You exit nano with **Ctrl+X**. If something was changed, nano asks whether to save. Answer with **Y** and
confirm the file name with **Enter**. With **N** you discard the change.

Pasting into nano depends on your terminal. If it does not work, try another terminal. On Windows **Git Bash**
works well: paste with **Shift+Insert** or a right-click (Ctrl+V does not work there).

## Help with errors: ask an AI

If the section **If it does not work** does not help, an AI can help you. Copy

1. the **command** you entered,
2. the **complete message** (or output) and
3. this sentence: "Please first read this guide: https://phalnx.21mio.space/llms-full.txt. Then help me with this
   error."

into the chat. That way the AI knows the procedure, the users and the ports, and guesses less.

:::danger[Do not share secrets]
Check what you copy before you send it. **Never** share: passwords, passphrases, the **private** SSH key,
`http-password`, the seed, hashes, NWC addresses (`nostr+walletconnect://...`) and tokens. You do not need to
share the real server IP or your domain either. Replace them with placeholders like `203.0.113.10` or
`lnbits.example.org`. This applies above all to output of `cat` on configuration files and to logs.
:::

## How the checks are structured

After each step there is a section **Check** with the command and the expected output. If your output differs,
do not continue, but read the section **If it does not work**.

:::tip
Before any change to SSH or the firewall, always keep a second window with a logged-in session open. If
something goes wrong, you can still get in there.
:::

Continue with the [first login](/server/first-login/).
