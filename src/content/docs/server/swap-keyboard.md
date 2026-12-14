---
title: Swap and keyboard layout
description: A swap file as a safety net for little memory and the right keyboard layout for the web console.
---

## Create a swap file

A small VPS often has only 2 GB of RAM and no swap. When memory runs short, the system then kills programs. For
example, building the relay later aborts with
`g++: fatal error: Killed signal terminated program cc1plus`. That is why you create a swap file now:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

So that it is back after a reboot:

```bash
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

The server should use swap only in an emergency, not regularly:

```bash
echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-swappiness.conf
```

```bash
sudo sysctl --system
```

:::note
`chmod 600` matters. Remnants of memory contents (for example passwords) can end up in swap. Only `root` may
read the file.
:::

### Check

```bash
free -h
```

`Swap` must show `2.0Gi`. With `tail -2 /etc/fstab` you can see that the line for `/swapfile` is at the end
exactly once.

## Keyboard layout for the web console

Your provider's web console (emergency access) uses the server's layout, and by default that is **US**. If you
use a different layout, keys like `z` and `y` are swapped and special characters are in other places. You only
notice this in an emergency, when you cannot log in. That is why you set it to your country's layout
(`__KEYBOARD__`) now:

```bash
sudo sed -i 's/^XKBLAYOUT=.*/XKBLAYOUT="__KEYBOARD__"/' /etc/default/keyboard
cat /etc/default/keyboard
```

The output must contain `XKBLAYOUT="__KEYBOARD__"`. Then apply it:

```bash
sudo setupcon --save
```

Warnings like `Unknown X keysym "dead_belowmacron"` often appear. They are harmless, you can ignore them.

The provider's customer area often has an additional layout setting for the console. It should match the
layout on the server.

:::caution[Type the password in the web console by hand]
When **pasting** through the web console, keys get lost or changed. For example, `/` becomes `7` because the
Shift key is missing. The password then arrives wrong, and you get "Login incorrect". Always type user name and
password character by character on the keyboard.
:::

Continue with the [admin user](/server/admin-user/).
