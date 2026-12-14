---
title: Saving backups externally
description: Encrypt the nightly backup with age and download it to your own PC so that it survives a server failure.
---

This chapter is **optional** and builds on the [nightly backup](/optional/backup/). The backups there are on the
server itself. If it is lost, they are gone with it. Here you encrypt them and download them **to your PC** (or from
there to an external drive or a cloud storage).

That is what the **age** program is for. The principle: only the **public** key is on the server. It can encrypt but
not decrypt. Only you have the **secret** key, on your PC. Even someone who takes over the server cannot read the
backups you have already downloaded.

Once a public key is entered on the server, the script additionally creates the encrypted copy every night. It is
kept in `/var/backups/phalnx-export`, separate from the unencrypted backup, and here too the last 14 are kept.

## 1. Install age

On the server:

```bash
sudo apt install -y age
```

On your PC (one of the lines, depending on your system):

```text
Windows (PowerShell):  winget install FiloSottile.age
macOS:                 brew install age
Linux (Debian/Ubuntu): sudo apt install age
```

:::caution[On Windows: reopen the terminal]
After installation `winget` reports "Path environment variable modified; restart your shell". That means: the
**already open** terminal does not know `age` yet, and `age --version` reports "The term 'age' is not recognized as
the name of a cmdlet …". Close the PowerShell window and open a **new** one. If you work in a terminal in VS Code,
close **VS Code completely** and start it again. Only then does the new path apply.
:::

Check it afterwards with:

```bash
age --version
```

A version number appears (for example `v1.3.2`). If `winget` is not available, you find downloads on the
[age page](https://github.com/FiloSottile/age/releases).

:::note[The versions may differ]
On the server Ubuntu 24.04 installs `age` in version **1.1.1**, on Windows `winget` fetches a newer one (for example
1.3.2). That is fine: the file format is the same across all versions, and a file the server encrypts is decrypted
by your PC without problems. Create the key with the normal `age-keygen` and **without** new options like `-pq`,
because the older version on the server does not know them. Whether a line appears with or without a `v` in front is
just a different notation.
:::

## 2. Create a key pair on the PC

On your PC, in a folder of your choice:

```bash
age-keygen -o phalnx-backup-key.txt
```

A line `Public key: age1…` appears. That is the **public** key. The file `phalnx-backup-key.txt` contains the
**secret** key (`AGE-SECRET-KEY-…`).

Display the file **once** to back up the secret key. In the same folder where you ran `age-keygen`. In PowerShell
the editor opens it:

```powershell
notepad phalnx-backup-key.txt
```

In Git Bash you show it in the terminal:

```bash
cat phalnx-backup-key.txt
```

The file has three lines. The `AGE-SECRET-KEY-…` line is the secret key. Copy it, preferably the whole file, into
the password manager.

:::danger[Without the secret key the backups are worthless]
Store the **content** of `phalnx-backup-key.txt` in the password manager and put a copy in a second place (paper or
an encrypted USB stick). If you lose it, **nobody** can decrypt the backups. **Never** put the file on the server and
never pass it on.
:::

## 3. Put the public key on the server

On the server. Replace `<age1…>` including the brackets with your `Public key` line:

```bash
echo "<age1…>" | sudo tee /etc/phalnx-backup.recipient
sudo chmod 644 /etc/phalnx-backup.recipient
```

The public key is not a secret.

## 4. Extend the script

The script from the chapter [Nightly backup](/optional/backup/#the-script) does not create an encrypted copy yet.
You add it with two commands, without editing anything by hand. First check whether the extension is already in:

```bash
sudo grep -c phalnx-export /usr/local/sbin/phalnx-backup
```

With **`1` or more** it is already in, then skip to step 5. With **`0`** do the following. The first command deletes
the last line of the script:

```bash
sudo sed -i '/^echo "Backup done/d' /usr/local/sbin/phalnx-backup
```

The second appends the new function together with the last line. Copy it **completely**, from the first `sudo` to
the standalone `EOF`:

```bash
sudo tee -a /usr/local/sbin/phalnx-backup > /dev/null <<'EOF'
# Optional: encrypted copy for downloading (only if a recipient key is entered)
RECIPIENT_FILE=/etc/phalnx-backup.recipient
EXPORT=/var/backups/phalnx-export
EXPORT_OWNER=__ADMIN_USER__
if [ -s "$RECIPIENT_FILE" ]; then
  install -d -m 700 -o "$EXPORT_OWNER" -g "$EXPORT_OWNER" "$EXPORT"
  age -R "$RECIPIENT_FILE" -o "$EXPORT/$NAME.tar.gz.age.part" "$DEST/$NAME.tar.gz"
  chown "$EXPORT_OWNER:$EXPORT_OWNER" "$EXPORT/$NAME.tar.gz.age.part"
  mv "$EXPORT/$NAME.tar.gz.age.part" "$EXPORT/$NAME.tar.gz.age"
  ls -1 "$EXPORT"/phalnx-*.tar.gz.age | sort | head -n -"$KEEP" | xargs -r rm -f --
  echo "Encrypted copy: $EXPORT/$NAME.tar.gz.age"
fi

echo "Backup done: $NAME.tar.gz"
EOF
```

Then check again with the `grep` command from above. Now `1` or more must appear.

## 5. Trigger and check the backup

On the server:

```bash
sudo systemctl start phalnx-backup.service
sudo ls -lh /var/backups/phalnx-export
```

A file `phalnx-<date>_<time>.tar.gz.age` must appear that belongs to you (`__ADMIN_USER__`). If
`No such file or directory` comes instead, the script did not create an encrypted copy. See the table "If it does
not work" below.

## 6. Download to the PC

On your PC. One command fetches **all** encrypted backups into the current folder (the `*` is resolved on the
server, hence the quotes):

```powershell
scp -P __SSH_PORT__ -i $HOME/.ssh/__SSH_KEY__ "__ADMIN_USER__@__SERVER_IP__:/var/backups/phalnx-export/*.age" .
```

The files are encrypted, you may store them on an external drive or in a cloud storage. If you want the encrypted
copy uploaded to an AWS bucket automatically every night, the chapter [Saving backups in AWS](/optional/backup-aws/)
shows how.

How to play a backup back is described in the chapter [Restoring external backups](/optional/backup-restore/).

## If it does not work

| Problem | Cause and fix |
|---|---|
| `/var/backups/phalnx-export` is missing although the backup ran | The script skipped the encrypted copy. Check 1. the script version: `sudo grep -c phalnx-export /usr/local/sbin/phalnx-backup` (must show at least `1`, otherwise run the two commands from step 4), 2. the key: `sudo cat /etc/phalnx-backup.recipient` (one line `age1…`, not empty), 3. `age`: `age --version` on the server |
| `age: command not found` on the server | `sudo apt install -y age` |
| `age --version` reports an error on Windows | Reopen the terminal, see the box in step 1 |
| `scp` reports `Permission denied` | Check port (`-P`, capital P), key and user. They are the same details as for `ssh`. |
| `scp` finds no file | There is no encrypted copy yet. Trigger the backup (step 5) and check `sudo ls -lh /var/backups/phalnx-export`. |
