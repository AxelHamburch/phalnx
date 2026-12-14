---
title: Admin user
description: Create your own user for logging in and for sudo, separate from the service users.
---

From now on you no longer log in as `root`, but as your own admin user. It is the **only** user allowed to log
in via SSH and use `sudo`. The services (phoenixd, Alby Hub and so on) later get their own users that can never
log in.

## Create the user

On the server as `root`:

```bash
adduser __ADMIN_USER__
```

Choose a **strong, long password** (password manager). Leave the questions about name and phone empty.

```bash
usermod -aG sudo __ADMIN_USER__
```

## What the password is needed for

You need the password for two things:

- for `sudo`,
- for logging in through your provider's **web console**. That is the terminal in the browser that you open in
  the provider's customer area if you can no longer log in via SSH (emergency access).

It is **not** needed for the normal SSH login, only the key counts there. But because the web console does not
run over SSH, this password is its only protection. So choose a long password with letters and digits. Exotic
special characters make typing in the web console harder (see
[Swap and keyboard layout](/server/swap-keyboard/)).

## Check

```bash
id __ADMIN_USER__
```

The output looks similar to this:

```text
uid=1000(__ADMIN_USER__) gid=1000(__ADMIN_USER__) groups=1000(__ADMIN_USER__),27(sudo),100(users)
```

What matters is that `27(sudo)` appears after `groups=`. The number before the bracket is the numeric group ID,
the name is in the bracket. If `sudo` is missing, repeat `usermod -aG sudo __ADMIN_USER__`.

Continue with the [SSH key](/server/ssh-keys/).
