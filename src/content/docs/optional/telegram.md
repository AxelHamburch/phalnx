---
title: Notifications via Telegram
description: LNbits reports via Telegram when larger payments come in or go out. That way you actively monitor your instance and can react quickly.
---

This chapter is **optional**. But it is worth it, because you learn right away what happens on your LNbits
instance without checking all the time. LNbits sends you a message when

- a **larger payment comes in** or **goes out**,
- the server **starts or stops**,
- settings were **changed**,
- an account was **credited or debited** by the super user,
- the **balance** between your node and LNbits shifts noticeably.

An unexpected message about a large withdrawal or about changed settings is an early sign of a break-in. Then
follow the [emergency guide](/operations/emergency/).

:::note[Also optional: backup]
The nightly backup of the databases is described in the chapter [Nightly backup](/optional/backup/).
:::

## What you need

- A Telegram account (on the phone or on the PC).
- LNbits is running and you are logged in as **super user** (see [LNbits](/services/lnbits/) and
  [Caddy](/services/caddy/)).

For this the server must talk **outgoing** to `api.telegram.org`. The firewall from this guide allows that,
because it only blocks incoming traffic and the local ports.

:::danger[The token is a secret]
With the bot's token anyone can send messages in your name. Store it in the password manager and never pass it
on, not even to an AI (see [Help with errors](/start/preparation/#help-with-errors-ask-an-ai)).
:::

## 1. Create a bot

1. In Telegram, open the chat with **@BotFather**. That is the official bot for creating new bots. Look for the
   blue checkmark next to the name.
2. Send `/newbot`.
3. Choose a **display name** (for example "My LNbits") and a **user name**. The user name must end in `bot`, for
   example `mylnbits_bot`, and must still be free.
4. BotFather replies with the **token**. It looks like `123456789:AAH…` (a number, a colon, a long string). Save
   it in the password manager.

## 2. Find the chat ID

LNbits has to know **whom** to write to. That is the chat ID of your account.

1. Open the new bot in Telegram (link from BotFather) and send it `/start`. The bot can only write to you once
   **you** have written to it first.
2. Open [t.me/userinfobot](https://t.me/userinfobot) (**@userinfobot**) and write "hello" to it. It replies with
   your **ID**. That is the chat ID, for example `123456789`. Note it in the password manager.

The chat ID is not a secret. The bot, however, is not from Telegram itself. Never give it your token.

## 3. Enter it in LNbits

1. As super user, open the LNbits admin interface (through Caddy with the additional password) and go to
   **Settings → System → Notifications → Telegram Configuration**.
2. Turn on **Enable Telegram**, enter the **Access Token** from BotFather and the **Telegram Chat ID**.
3. Click **Save** and restart the server (**Restart Server**).

When saving and at startup LNbits normally sends a message. If nothing arrives, check the log:

```bash
sudo journalctl -u lnbits --since "10 min ago" --no-pager | grep -i telegram
```

It says what went wrong, for example `chat not found` (wrong chat ID, or you have not written `/start` to the bot
yet) or `ReadTimeout: Timed out waiting for Telegram`. With `ReadTimeout` Telegram does not answer, usually
because of the token (see below).

## 4. Decide what you are notified about

Further down on the same page you set the notifications. These are the values LNbits comes with:

| Notification | Meaning | Suggestion |
|---|---|---|
| **Settings updated** | Settings were saved | leave on. A notification you did not trigger is an alarm. |
| **Server Start/Stop** | LNbits was started or stopped | leave on. Also shows you the reboot after the automatic updates. |
| **Credit / Debit** | The super user credited or debited an account | leave on |
| **Incoming Payments** | Incoming from an amount (default 1,000,000 sats) | set to **10,000 sats**. Micropayments below are hidden. |
| **Outgoing Payments** | Outgoing from an amount (default 1,000,000 sats) | set to **10,000 sats**, as for incoming |
| **Server Status** | Regular status report (default every 24 hours) | set to **168 hours**. One report per week is enough. If it does not arrive, the server may be down. |
| **Balance Delta Changed** | The difference between node balance and LNbits balance has changed (checked every minute) | set to **0** (notification off). You manage the balance in Alby Hub yourself, so the value always differs. |
| **Watchdog Limit** | Reports when the node has clearly less balance than LNbits manages | on, if you want to use it |

The defaults of 1,000,000 sats are far too high for a setup with a small balance, you would never get a
notification. Then save with **Save**.

## 5. Test

The simplest test: click **Save** in the settings. The notification **Settings updated** must appear in
Telegram.

A payment only triggers a notification from 10,000 sats. If you want to test that, briefly set the limit for
outgoing or incoming to 100 sats, pay a little more and then set it back to 10,000 sats.

## If it does not work

| Problem | Cause and fix |
|---|---|
| No message after saving | **Enable Telegram** is off or the token is wrong. Check both. |
| The log shows a Telegram error message (for example `chat not found`) | Wrong chat ID, or you have never written `/start` to the bot. |
| The log shows `ReadTimeout: Timed out waiting for Telegram` | Telegram does not answer. Test the token (see below), get a new one if needed. |
| You want a new token | Send `/revoke` to **@BotFather**. The old token is invalid afterwards. Enter the new one in LNbits. |

### Test the token

This test checks whether Telegram accepts your token. The token stays invisible and does not end up in the
command history:

```bash
read -rs TG
curl -sS -m 15 -w '\n%{http_code} in %{time_total}s\n' "https://api.telegram.org/bot$TG/getMe"
unset TG
```

At the first command you paste the token (nothing appears) and press Enter. Expected is
`{"ok":true,"result":{…}}` in under a second.

- `404 Not Found` or `401 Unauthorized`: the token is wrong or invalid.
- **No answer** (`timed out`, `0 bytes received`): this can also be due to the token. Get a new one from
  **@BotFather** (`/mybots` → choose bot → **API Token** → **Revoke current token**) and test it. In one test
  that solved the problem.

:::tip[If the token has fallen into the wrong hands]
Send `/revoke` to BotFather and enter the new token in LNbits. It costs you nothing, and the old token stops
working immediately.
:::
