---
title: Neustart-Test
description: Einmal ausdrücklich neu starten und prüfen, ob alle Dienste in der richtigen Reihenfolge von allein wieder laufen.
---

Der Server kann jederzeit neu starten: nach einem Kernel-Update, durch Wartung des Anbieters oder nach einem
Absturz. Dann muss **alles von allein wieder laufen**. Das testest du einmal ausdrücklich, bevor du dem System
Geld anvertraust.

## Neu starten

```bash
sudo reboot
```

Warte etwa eine Minute und melde dich wieder an. Dann prüfst du:

```bash
systemctl is-active phoenixd relay albyhub lnbits caddy nft-local fail2ban
```

Jede Zeile muss `active` zeigen. Das gilt auch für `nft-local` (Port-Regeln) und `fail2ban`. Dann prüfst du, ob sich
LNbits von allein wieder mit Alby Hub verbunden hat:

```bash
sudo journalctl -u lnbits -b --no-pager | grep -i nwc
```

`-b` zeigt nur den aktuellen Start. Am Ende muss eine Zeile stehen wie:

```text
SUCCESS | Backend NWCWallet connected and with a balance of 1006000 msat.
```

Die Zahl ist das Guthaben der Finanzierungsquelle in **Millisats** (1.000 msat = 1 Sat). Die Zeile davor muss
`NWCConnection is ready. relay: ws://127.0.0.1:7777` heißen. Fehlt die Verbindung oder gibt es Zeitüberschreitungen,
waren Relay oder Alby Hub noch nicht bereit, oder die NWC-Adresse stimmt nicht.

## Was zu prüfen ist

- **Alby Hub entsperrt sich selbst.** Öffne es über den Tunnel. Ist es gesperrt, fehlt Auto-Unlock (siehe
  [Alby Hub](/de/services/albyhub/#auto-unlock)).
- **Optional: LNbits zahlt ohne Eingriff.** Sende 100 Sats aus LNbits. Klappt das, ist die Reihenfolge richtig
  und die NWC-Verbindung baut sich nach dem Neustart selbst wieder auf.

## Wenn LNbits nicht zahlen kann

LNbits startet unabhängig von Alby Hub und vom Relay. War die Finanzierungsquelle beim Start noch nicht
erreichbar, kann LNbits zunächst eine Fehlermeldung zeigen. Wie sich LNbits dabei verhält, hängt von der
Version ab. Ob beim Neustart etwas schiefgelaufen ist, siehst du im Log der letzten zwei Stunden:

```bash
sudo journalctl -u lnbits -f --since "2 hour ago"
```

`-f` zeigt neue Zeilen laufend an. Mit Strg+C beendest du die Anzeige. Hilft Abwarten nicht, startest du LNbits
neu:

```bash
sudo systemctl restart lnbits
```

Tritt das bei jedem Neustart auf, erhöhe die Wartezeit `ExecStartPre=/bin/sleep 5` in
`lnbits.service` (siehe [LNbits](/de/services/lnbits/)).

## Danach

- Gehe die [Prüfliste](/de/operations/checklist/) durch.
- Mache beim Anbieter einen **Snapshot** als Ausgangspunkt. Ein Snapshot enthält auch Geheimnisse. Bewahre
  ihn nicht ungeschützt auf.
