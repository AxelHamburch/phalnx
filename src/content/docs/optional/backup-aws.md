---
title: Saving backups in AWS
description: Upload the encrypted backup to an AWS S3 bucket every night, AWS deletes backups older than 14 days automatically.
---

This chapter is **optional** and builds on [Saving backups externally](/optional/backup-external/). There, a copy of
the backup encrypted with **age** is created every night. Here the server additionally uploads this copy to an
**AWS S3 bucket**, right after the nightly backup on disk. Your backup thus also survives the loss of the server,
without you having to download anything by hand.

The sequence every night at 02:00:

1. The script backs up the data to `/var/backups/phalnx` (as in the chapter [Nightly backup](/optional/backup/)).
2. It encrypts the archive with the public age key to `/var/backups/phalnx-export`.
3. It uploads the encrypted file to the bucket.
4. AWS deletes files in the bucket that are **older than 14 days**. A lifecycle rule of the bucket takes care of
   that, the server does not have to do anything for it.

:::note[Why only encrypted files?]
The backup contains the **seed** and all passwords in plain text. That is why **only** the `.age` file goes to AWS.
Only you have the secret key for it. Without a recipient key (step 3 in the chapter
[Saving backups externally](/optional/backup-external/)) the script uploads nothing.
:::

:::caution[Prerequisite]
The chapter [Nightly backup](/optional/backup/) and steps 1 to 5 from
[Saving backups externally](/optional/backup-external/) must be done. So `/var/backups/phalnx-export` with an `.age`
file must exist. You also need an AWS account. This command on the server shows whether you are ready:

```bash
sudo ls /usr/local/sbin/phalnx-backup /etc/phalnx-backup.recipient /var/backups/phalnx-export
```

All three paths must appear, and at least one `.age` file in the `phalnx-export` folder. If `ls` reports
"No such file or directory", first catch up on the missing chapter.
:::

## 1. Create a bucket

In the AWS console under **S3** → **Create bucket**:

- **AWS Region**: a region close to you, for example `eu-central-1` (Frankfurt). **Write down the region code**
  (here `eu-central-1`), preferably together with the bucket name in the password manager. You need it in step 5 and
  later when restoring.
- **Bucket type**: **General purpose**. You do not need "Directory".
- **Bucket namespace**: **Global namespace**. The console recommends the account's regional namespace. Its bucket
  names and ARNs look different, though, and the policy and the commands in this chapter then no longer fit. So stay
  with the global namespace.
- **Bucket name**: a globally unique name, for example `phalnx-backup-<random-number>`. Lowercase letters, digits and
  hyphens are allowed, 3 to 63 characters.
- **Object Ownership**: **ACLs disabled** (recommended). Access works only through the policy from step 3.
- **Block all public access**: **leave it on** (default).
- **Bucket Versioning**: leave it **off** (default). With versioning a "deleted" file would remain as an old version,
  and the rule below would not clean it up.
- **Default encryption**: the default (SSE-S3) is enough. The files are already encrypted with age anyway.

## 2. Lifecycle rule: delete after 14 days

In the bucket under **Management** → **Lifecycle rules** → **Create lifecycle rule**:

- **Lifecycle rule name**: `phalnx-14-days`
- **Choose a rule scope**: **Limit the scope of this rule using one or more filters**
- **Prefix**: `phalnx/` (with the slash at the end, without the bucket name). **Object tags** and **Object size**
  stay empty.
- **Lifecycle rule actions**: tick
  - **Expire current versions of objects**
  - **Delete expired object delete markers or incomplete multipart uploads**
- **Expire current versions of objects**: **Days after object creation** = `14`
- **Delete expired object delete markers or incomplete multipart uploads**: here you **only** tick
  **Incomplete multipart uploads** and enter **`1`** day. The **Delete expired object delete markers** checkbox is
  greyed out as long as "Expire current versions of objects" is active. That is correct, you do not need it (the
  bucket has no versioning).

At the bottom the console shows **Review transition and expiration actions**. It must say **Day 14: Objects
expire**. Save with **Create rule**. The rule is then **Enabled**.

:::note[How exact the 14-day limit is]
AWS checks the rules once a day and only deletes files once they are **at least 14 days** old. So there are usually
14 to 15 backups in the bucket. The deletion can take a few more hours after the period has passed. That is normal.
Locally on the server, independently of this, the last 14 are kept (`KEEP=14`).
:::

## 3. Create a user with minimal permissions

The server gets its own AWS user that may **only upload**. It may **neither delete nor download** anything. If the
server is taken over, the attacker can neither delete nor read your backups in the bucket.

In the AWS console under **IAM** → **Policies** → **Create policy** → **JSON** view. Replace `<bucket>` (including
the brackets) with the name of your bucket:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:AbortMultipartUpload"],
      "Resource": "arn:aws:s3:::<bucket>/phalnx/*"
    },
    {
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::<bucket>",
      "Condition": { "StringLike": { "s3:prefix": ["phalnx/*"] } }
    }
  ]
}
```

Policy name: `phalnx-backup-upload`. Then under **IAM** → **Users** → **Create user**:

- **User name**: `phalnx-backup`
- **Provide user access to the AWS Management Console**: **do not tick it**, the box stays empty. The user only
  needs access keys and no console login. If the box is ticked, untick it.
- **Set permissions**: **Attach policies directly** (the third tile from the left). Search for the policy
  `phalnx-backup-upload` in the list and tick it, then **Next** and create the user.

Then open the user (click on the name), tab **Security credentials** → **Create access key**:

1. **Use case**: **Application running outside AWS**, then **Next**. The yellow notice "Recommended alternative:
   IAM Roles Anywhere" applies to larger environments with certificates. You can ignore it for this server.
2. **Set description tag** (optional): `phalnx server`, then **Create access key**.
3. **Retrieve access keys**: the **Access key ID** and the **Secret access key** appear. You see the secret **only
   now**.

:::danger[Credentials are secrets]
Store both values in the password manager. Do not write them down anywhere else and do not pass them on. The
`phalnx-backup` user may only upload to `phalnx/`. Even so: **never** give it more permissions, least of all delete
permissions.
:::

## 4. Install the AWS CLI on the server

Ubuntu 24.04 no longer ships the program as a package. You use Amazon's official installer. On the server:

```bash
sudo apt install -y curl unzip
curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-$(uname -m).zip" -o /tmp/awscliv2.zip
unzip -q /tmp/awscliv2.zip -d /tmp
sudo /tmp/aws/install
rm -rf /tmp/aws /tmp/awscliv2.zip
```

Check it:

```bash
aws --version
```

A line like `aws-cli/2.x.x …` appears. Nothing more to do now.

You only need an update now and then, for example when AWS publishes a new version. For that you download the
package again and install it with `--update` over the old version:

```bash
curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-$(uname -m).zip" -o /tmp/awscliv2.zip
unzip -q /tmp/awscliv2.zip -d /tmp
sudo /tmp/aws/install --update
rm -rf /tmp/aws /tmp/awscliv2.zip
```

## 5. Store the credentials on the server

A file for `root` only. In each line, replace the part after the `=` with your value:

```bash
sudo nano /etc/phalnx-backup.s3
```

```bash title="/etc/phalnx-backup.s3"
BUCKET=my-bucket-name
AWS_DEFAULT_REGION=eu-central-1
AWS_ACCESS_KEY_ID=AKIAXXXXXXXXXXXXXXXX
AWS_SECRET_ACCESS_KEY=secret-access-key
```

:::note[Where do I find the region?]
`AWS_DEFAULT_REGION` is the **code** of the region in which you created the bucket, here `eu-central-1`. You find it
in the AWS console under **S3** → **Buckets** (General purpose buckets) in the **AWS Region** column. It says, for
example, "Europe (Frankfurt) eu-central-1". You need the **`eu-central-1`** part, not the plain-text name. It is also
on the **Create bucket** page under **General configuration** → **AWS Region**.

**Record the region** together with the bucket name and the access key ID in the password manager. You need it
again when you set up the server anew, download a backup with the AWS CLI on your PC or renew the access key. If the
region is wrong, AWS answers with errors like `301` or "authorization header is malformed".
:::

The four values are **examples**. Insert your own: the name of your bucket, the region of the bucket, the **Access
key ID** and the **Secret access key**. Write them **without quotes, without spaces and without angle brackets**
`<` `>`. The shell reads angle brackets as a redirection, and then reading the file aborts with
`syntax error near unexpected token`.

Set permissions so that only `root` can read it:

```bash
sudo chown root:root /etc/phalnx-backup.s3
sudo chmod 600 /etc/phalnx-backup.s3
```

Check that no brackets are left. The command prints no secrets, only a number, and it must be `0`:

```bash
sudo grep -c '[<>]' /etc/phalnx-backup.s3
```

If this file does not exist or is empty, the script uploads nothing. So to switch it off, deleting the file is
enough.

## 6. Extend the script

As in the chapter [Saving backups externally](/optional/backup-external/#4-extend-the-script), you extend the script
with two commands. First check whether the extension is already in:

```bash
sudo grep -c S3_FILE /usr/local/sbin/phalnx-backup
```

With **`1` or more** it is already in, then skip to step 7. That also applies if an earlier run ended with an error:
the block is then already in the script, and you only fix the cause (for example the file `/etc/phalnx-backup.s3`).
**Never** run the two commands a second time, otherwise the upload runs twice. With **`0`** do the following. The
first command deletes the last line of the script:

```bash
sudo sed -i '/^echo "Backup done/d' /usr/local/sbin/phalnx-backup
```

The second appends the upload together with the last line. Copy it **completely**, from the first `sudo` to the
standalone `EOF`:

```bash
sudo tee -a /usr/local/sbin/phalnx-backup > /dev/null <<'EOF'
# Optional: upload the encrypted copy to an AWS S3 bucket (only if /etc/phalnx-backup.s3 exists)
S3_FILE=/etc/phalnx-backup.s3
S3_FAILED=0
if [ -s "$S3_FILE" ] && [ -e "$EXPORT/$NAME.tar.gz.age" ]; then
  if ( set -a; . "$S3_FILE"; aws s3 cp --only-show-errors "$EXPORT/$NAME.tar.gz.age" "s3://$BUCKET/phalnx/$NAME.tar.gz.age" ); then
    echo "AWS upload done: $NAME.tar.gz.age"
  else
    echo "AWS upload FAILED: $NAME.tar.gz.age" >&2
    S3_FAILED=1
  fi
fi

echo "Backup done: $NAME.tar.gz"
[ "$S3_FAILED" -eq 0 ] || exit 1
EOF
```

Then check again with the `grep` command from above. Now `1` or more must appear.

If the upload fails (for example because of a network disruption), the backup on disk is still complete. The
script reports the error in the log and ends with an error status. Then `systemctl status phalnx-backup` shows the
backup as **failed**, and you see it when checking.

:::note[Order in the script]
The upload block belongs **after** the block with the encrypted copy, because it uses `$EXPORT`. If you ran the
steps in the order described, this is automatically right.
:::

## 7. Trigger and check

On the server:

```bash
sudo systemctl start phalnx-backup.service
sudo journalctl -u phalnx-backup -n 20 --no-pager
```

The log must say **`AWS upload done: phalnx-<date>_<time>.tar.gz.age`** and then `Backup done`. Whether the file
really is in the bucket is shown by this command (the user may list):

```bash
sudo bash -c 'set -a; . /etc/phalnx-backup.s3; aws s3 ls "s3://$BUCKET/phalnx/" --human-readable'
```

A line with the file and its size appears. You check whether the lifecycle rule applies in the AWS console:

1. **S3** → **Buckets** → open your bucket.
2. Click on the **`phalnx/`** folder.
3. Click on the **name** of a file (not on the box in front of it).
4. In the **Properties** tab scroll down to the **Object management overview**. It shows the rules that apply to
   this file. On the right under **Management configurations** is the **Expiry rule** with `phalnx-14-days` and
   below it the **Expiry date**. On that day AWS deletes the file.

The date is about 14 to 15 days after the upload, because AWS rounds up to the start of the next day. If the entry
is missing, check under **Management** → **Lifecycle rules** whether the rule is **Enabled** and has the prefix
`phalnx/`.

:::note[About bucket versioning]
In the "Bucket properties" section the console shows a yellow box and recommends enabling **Bucket Versioning**.
**Leave it off.** With versioning every deleted file would remain as an old version, the rule from step 2 would not
clean it up, and the bucket would keep growing. The timestamp in the file name already protects you from
overwriting.
:::

## 8. Fetch a backup back from AWS

The `phalnx-backup` user may not download. That is intentional. To fetch a backup back you use the AWS console with
your normal account: in the bucket under `phalnx/` choose the `.tar.gz.age` file you want and click **Download**.
Alternatively with the AWS CLI on your PC, if you have set up your own profile with read permissions there:

```bash
aws s3 cp s3://my-bucket-name/phalnx/phalnx-YYYY-MM-DD_HH-MM.tar.gz.age .
```

How to decrypt the file and play it back is described in the chapter
[Restoring external backups](/optional/backup-restore/), from part 1.

## If it does not work

| Problem | Cause and fix |
|---|---|
| The log has no `AWS upload …` | The script skipped the upload. Check 1. the script version: `sudo grep -c S3_FILE /usr/local/sbin/phalnx-backup` (at least `1`, otherwise step 6), 2. the file: `sudo cat /etc/phalnx-backup.s3` (not empty), 3. the encrypted copy: `sudo ls /var/backups/phalnx-export` |
| `aws: command not found` | The CLI is missing or not in `root`'s path. Check with `sudo which aws` and repeat step 4. |
| `AccessDenied` when uploading | The policy does not fit. Check whether the bucket name is right in both lines, whether `/phalnx/*` is at the end and whether the policy is attached to the user. |
| The log shows `/etc/phalnx-backup.s3: line 2: syntax error near unexpected token` and then `Unable to locate credentials` | The file still contains angle brackets `<` `>` or quotes or spaces around the values. Open it with `sudo nano /etc/phalnx-backup.s3` and write the values plainly after the `=`. Check with `sudo grep -c '[<>]' /etc/phalnx-backup.s3` (must be `0`). |
| The log shows `AWS upload done` twice | The upload block is in the script twice (`sudo grep -c S3_FILE /usr/local/sbin/phalnx-backup` shows `6` instead of `3`). Open the script with `sudo nano /usr/local/sbin/phalnx-backup`, delete one of the two identical blocks at the end (from `S3_FILE=` to `fi`) and keep the last two lines exactly once. |
| `InvalidAccessKeyId` or `SignatureDoesNotMatch` | A value in `/etc/phalnx-backup.s3` is wrong, often a space or one character too many or too few. If necessary, create a new access key for the user. |
| `The authorization header is malformed` or redirect (`301`) | The region in `AWS_DEFAULT_REGION` does not match the bucket. It is in the bucket list of the S3 console. |
| `Could not connect to the endpoint URL` | The server does not reach AWS. Check the connection with `curl -sI https://s3.amazonaws.com` and the [firewall](/server/ssh-hardening/) (outgoing is normally all open). |
| Old files remain in the bucket | Check whether the rule is **Enabled** and has the prefix `phalnx/`, and whether versioning is off. The deletion takes up to a day after the period has passed. |

Back to the overview: [Nightly backup](/optional/backup/).
