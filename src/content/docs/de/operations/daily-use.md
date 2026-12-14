---
title: Alltag
description: Die Befehle für den laufenden Betrieb auf einen Blick, von der Anmeldung über Status und Logs bis zur Änderung an Caddy.
---

Diese Seite ist zum Nachschlagen gedacht. Hier stehen die Befehle, die du im Betrieb immer wieder brauchst und
schnell vergisst.

- [Auf den Server kommen](#auf-den-server-kommen)
- [Alby Hub über den Tunnel](#alby-hub-über-den-tunnel)
- [Schnellcheck: Läuft alles?](#schnellcheck-läuft-alles)
- [Dienste steuern](#dienste-steuern)
- [Logs ansehen](#logs-ansehen)
- [Caddy ändern](#caddy-ändern)
- [SSH-Anmeldungen und Sperren](#ssh-anmeldungen-und-sperren)
- [Zustand des Servers](#zustand-des-servers)
- [Regelmäßig](#regelmäßig)
- [Snapshots](#snapshots)
- [Beim Ändern von SSH oder Firewall](#beim-ändern-von-ssh-oder-firewall)

## Auf den Server kommen

Mit dem Kurznamen aus der Datei `.ssh\config` (siehe [Kurzname auf dem PC](/de/server/ssh-hardening/#praktisch-kurzname-auf-dem-pc)):

```powershell
ssh __HOSTNAME__
```

Ohne Kurznamen, mit allen Angaben:

```powershell
ssh -p __SSH_PORT__ -i $HOME/.ssh/__SSH_KEY__ __ADMIN_USER__@__SERVER_IP__
```

Geht beides nicht, kommst du über die **Web-Konsole** des Anbieters auf den Server, siehe
[Ausgesperrt](/de/operations/emergency/#ausgesperrt-die-web-konsole).

## Alby Hub über den Tunnel

Alby Hub ist von außen nicht erreichbar. Du öffnest es über einen SSH-Tunnel. Starte dafür in einem **eigenen
Fenster** auf dem PC:

```powershell
ssh -N -L 8029:127.0.0.1:8029 __HOSTNAME__
```

Das Fenster bleibt leer und muss offen bleiben. Solange es offen ist, erreichst du Alby Hub im Browser unter
`http://localhost:8029`.

Mit **Strg+C** schließt du den Tunnel. Hast du die Tunnel als `LocalForward` in `.ssh\config` eingetragen, öffnet
schon `ssh __HOSTNAME__` sie mit. Ein zweiter Tunnel meldet dann `Address already in use`. Mehr dazu im Kapitel
[SSH-Tunnel](/de/services/tunnel/).

## Schnellcheck: Läuft alles?

```bash
systemctl is-active phoenixd relay albyhub lnbits caddy fail2ban nft-local
```

Siebenmal `active` heißt gut. Steht irgendwo `failed` oder `activating`, sieh dir diesen Dienst mit den Befehlen
unten an.

**Fehler der letzten Stunde** in allen Diensten, je höchstens fünf Zeilen:

```bash
for d in phoenixd relay albyhub lnbits caddy; do echo "== $d =="; sudo journalctl -u $d --since "1 hour ago" --no-pager | grep -iE "error|fatal|panic" | grep -v " 404: " | tail -n 5; done
```

Steht unter einem Dienst nichts, gab es keine Fehler. Der Befehl blendet Zeilen wie
`ERROR | 404: /administrator/ 404: Not Found` aus. Die schreibt LNbits, wenn Bots über deine Domain nach
Admin-Seiten anderer Systeme suchen (Joomla, Typo3 und andere). Das passiert jeder öffentlichen Domain und ist
harmlos.

## Dienste steuern

| Dienst | Name für die Befehle |
|---|---|
| phoenixd | `phoenixd` |
| Lokaler Relay (strfry) | `relay` |
| Alby Hub | `albyhub` |
| LNbits | `lnbits` |
| Caddy | `caddy` |
| Fail2ban | `fail2ban` |
| Port-Regeln | `nft-local` |

Setze den Namen statt `<Dienst>` ein:

| Aufgabe | Befehl |
|---|---|
| Status | `sudo systemctl status <Dienst> --no-pager` |
| Neu starten | `sudo systemctl restart <Dienst>` |
| Stoppen | `sudo systemctl stop <Dienst>` |
| Starten | `sudo systemctl start <Dienst>` |
| Beim Booten starten | `sudo systemctl enable <Dienst>` |
| Nach Änderung einer `.service`-Datei | `sudo systemctl daemon-reload`, danach neu starten |

Gut zu wissen:

- Startest du alles von Hand, halte die Reihenfolge ein: `phoenixd`, `relay`, `albyhub`, `lnbits`.
- LNbits wartet bei jedem Start 5 Sekunden. Der Befehl kehrt darum erst danach zurück.
- Caddy änderst du mit `reload` statt `restart`, siehe [Caddy ändern](#caddy-ändern).
- Die Port-Regeln lädst du nach einer Änderung mit `sudo systemctl reload nft-local` neu.

## Logs ansehen

Die letzten 50 Zeilen eines Dienstes:

```bash
sudo journalctl -u <Dienst> -n 50 --no-pager
```

Live mitlesen, beenden mit **Strg+C**:

```bash
sudo journalctl -u <Dienst> -f
```

Fehler seit dem letzten Start des Servers, aus allen Diensten:

```bash
sudo journalctl -p err -b --no-pager | tail -20
```

### Einen Zeitraum ansehen

Mit `--since` (von) und `--until` (bis) grenzt du das Log auf Datum und Uhrzeit ein. Ersetze die Beispielwerte
durch deinen Zeitraum, das Format ist `JJJJ-MM-TT HH:MM`:

```bash
sudo journalctl -u <Dienst> --since "2026-12-14 18:00" --until "2026-12-14 19:30" --no-pager
```

Ohne `--until` geht es bis jetzt. Statt eines Datums verstehen beide auch Angaben wie `"today"`, `"yesterday"`,
`"30 min ago"` oder `"2 hours ago"`. Ohne `-u <Dienst>` siehst du alle Dienste im selben Zeitraum. Das hilft, wenn
du nicht weißt, woher ein Fehler kommt. Ist die Ausgabe lang, hänge `| tail -n 50` an oder lass `--no-pager` weg
und blättere mit den Pfeiltasten (beenden mit `q`).

### Die Systemzeit prüfen

Die Zeiten im Log und bei `--since` sind die **Ortszeit des Servers**. Welche das ist, zeigt:

```bash
timedatectl
```

Wichtig sind drei Zeilen: `Local time` ist die Uhrzeit des Servers, `Time zone` muss `__TIMEZONE__` zeigen und
`System clock synchronized` muss `yes` sein. Stimmt die Zeitzone nicht, stellst du sie wie in
[Erste Anmeldung](/de/server/first-login/) ein. Eine falsche Uhr macht nicht nur das Log unbrauchbar. Auch
Zertifikate und Lightning brauchen die richtige Zeit.

Je nach Dienst gibt es Besonderheiten:

**phoenixd und LNbits:** Die Befehle oben genügen. Den Verlauf von LNbits über die Zeit zeigt das Kapitel
[Updates durchführen](/de/operations/updates/#lnbits).

**Alby Hub:** Er schreibt für jede Anfrage der Oberfläche eine Zeile. Diese filterst du heraus:

```bash
sudo journalctl -u albyhub -n 200 --no-pager | grep -v "handled API request" | tail -n 30
```

**Relay:** Er schreibt für jede Verbindung eine Zeile. Sieh nur bei einem konkreten Problem hinein.

**Caddy:** Das Journal zeigt Start, Zertifikate und Fehler der Konfiguration:

```bash
sudo journalctl -u caddy -n 50 --no-pager
```

Die Zugriffe auf LNbits stehen in einer eigenen Datei. Dieser Befehl zeigt die letzten 20 als IP-Adresse,
Methode, Adresse und Statuscode:

```bash
sudo tail -n 20 /var/log/caddy/access.log | sed -E 's/.*"remote_ip":"([^"]*)".*"method":"([^"]*)".*"uri":"([^"]*)".*"status":([0-9]+).*/\1 \2 \3 \4/'
```

**Fail2ban:** Sperren und Entsperrungen:

```bash
sudo tail -n 30 /var/log/fail2ban.log
```

## Caddy ändern

1. Sicherung anlegen:

   ```bash
   sudo cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak
   ```

2. Bearbeiten, speichern mit Strg+X, Y, Enter:

   ```bash
   sudo nano /etc/caddy/Caddyfile
   ```

3. Prüfen. Der Befehl setzt für die Prüfung einen Wegwerf-Hash ein, deinen echten Hash brauchst du dafür nicht.
   Am Ende muss `Valid configuration` stehen:

   ```bash
   sudo -u caddy env LNBITS_ADMIN_HASH="$(caddy hash-password --plaintext test)" caddy validate --config /etc/caddy/Caddyfile
   ```

4. Übernehmen, ohne dass die Seite kurz ausfällt:

   ```bash
   sudo systemctl reload caddy
   ```

   Keine Ausgabe heißt in Ordnung. Kommt `Job for caddy.service failed`, läuft die **alte** Konfiguration
   weiter. Den Grund zeigt `sudo journalctl -u caddy -n 20 --no-pager`. Korrigiere die Datei oder hole die
   Sicherung zurück mit `sudo cp /etc/caddy/Caddyfile.bak /etc/caddy/Caddyfile`.

`reload` lädt nur das Caddyfile neu. Einen **Neustart** mit `sudo systemctl restart caddy` brauchst du nach einem
Update von Caddy und nach einem neuen Passwort-Hash in `sudo systemctl edit caddy` (vorher
`sudo systemctl daemon-reload`). Ist das Caddyfile beim Neustart fehlerhaft, startet Caddy nicht und LNbits ist
offline. Prüfe darum vorher mit Schritt 3.

Die Warnung `Caddyfile input is not formatted` ist kein Fehler. Wer sie loswerden will:
`sudo caddy fmt --overwrite /etc/caddy/Caddyfile`.

## SSH-Anmeldungen und Sperren

**Wer hat sich angemeldet?** Das ist die wichtigste Frage. Jede Zeile ist eine erfolgreiche Anmeldung, auch jeder
Tunnel. Unbekannte IP-Adressen sind ein Warnzeichen:

```bash
sudo journalctl -u ssh --since "7 days ago" --no-pager | grep "Accepted"
```

**Wie viele Angriffe gab es?** Fail2ban zählt fehlgeschlagene Versuche („Total failed") und Sperren („Total
banned"):

```bash
sudo fail2ban-client status sshd
```

**Die Versuche im Einzelnen**, vom letzten Tag:

```bash
sudo journalctl -u ssh --since "1 day ago" --no-pager | grep -E "Invalid user|preauth" | tail -n 20
```

Weil Passwörter abgeschaltet sind, steht dort nie `Failed password`. Bots erscheinen als `Invalid user` oder mit
`[preauth]`. Auf deinem eigenen SSH-Port kommen nur wenige an, eine kurze oder leere Ausgabe ist darum normal.
Zeilen mit `banner exchange: … invalid format` stammen von Port-Scannern, die gar kein SSH sprechen. Sie sind
harmlos.

**Sperren verwalten:**

| Aufgabe | Befehl |
|---|---|
| Alle Jails anzeigen | `sudo fail2ban-client status` |
| Eine IP für SSH entsperren | `sudo fail2ban-client set sshd unbanip <IP>` |
| Eine IP für LNbits entsperren | `sudo fail2ban-client set lnbits-auth unbanip <IP>` (oder `lnbits-admin`) |
| Alle Sperren aufheben | `sudo fail2ban-client unban --all` |

Mehr dazu in [Fail2ban für LNbits](/de/services/fail2ban-web/#entsperren-und-überwachen).

## Zustand des Servers

| Frage | Befehl |
|---|---|
| Ist die Festplatte voll? | `df -h /` |
| Reicht der Arbeitsspeicher? | `free -h` |
| Wie lange läuft der Server, wie hoch ist die Last? | `uptime` |

### Welche Ports sind offen?

```bash
sudo ss -tlnp
```

Die Spalte **Local Address** zeigt, für wen ein Port offen ist:

- **`0.0.0.0`, `*` oder `[::]`** vor dem Port heißt: offen für das Internet. Das dürfen nur dein SSH-Port
  (`__SSH_PORT__`) sowie 80 und 443 von Caddy sein.
- **`127.0.0.…`** heißt: nur vom Server selbst erreichbar. So muss es bei allen anderen sein:

| Port | Dienst |
|---|---|
| `127.0.0.1:5000` | LNbits |
| `127.0.0.1:8029` | Alby Hub |
| `127.0.0.1:9740` | phoenixd |
| `127.0.0.1:7777` | Relay |
| `127.0.0.53:53`, `127.0.0.54:53` | DNS von Ubuntu, gehört zum System |

Steht ein Dienst aus der Tabelle auf `0.0.0.0`, wäre er aus dem Internet erreichbar, sobald die Firewall eine
Lücke hat. Prüfe dann seine Konfiguration.

### Wartet ein Neustart nach Updates?

```bash
ls /var/run/reboot-required
```

`No such file or directory` ist die gute Antwort: Es wartet kein Neustart. Gibt es die Datei, startet die
Automatik den Server um `__REBOOT_TIME__` neu, siehe [Automatische Updates](/de/server/auto-updates/).

### Live beobachten mit htop

```bash
htop
```

Es zeigt laufend Prozessoren, Arbeitsspeicher, Swap und die Prozesse, die am
meisten verbrauchen. Mit `F6` sortierst du (zum Beispiel nach `PERCENT_MEM`), mit `q` beendest du. Fehlt das
Programm, installierst du es mit `sudo apt install -y htop`.

Wundere dich nicht, wenn LNbits oder phoenixd viele Male in der Liste stehen. Die grünen Zeilen sind **Threads**
eines Prozesses, sie teilen sich denselben Speicher. Mit **Shift+H** blendest du sie aus, dann erscheint jedes
Programm nur einmal. Mit **F5** schaltest du die Baumansicht ein. Dort siehst du zum Beispiel, dass LNbits aus zwei
Prozessen besteht: einer Aufsicht, die bei Bedarf neu startet, und darunter dem eigentlichen Webserver.

## Regelmäßig

- **Ubuntu-Updates** laufen automatisch. Gelegentlich kontrollierst du, ob die Automatik arbeitet, siehe
  [Updates durchführen](/de/operations/updates/#ubuntu-und-die-pakete).
- **Neue Versionen** von phoenixd, Alby Hub, LNbits und Relay beobachten und nach Release-Hinweisen
  aktualisieren.
- **Nach größeren Änderungen:** die [Prüfliste](/de/operations/checklist/) wiederholen.
- **Sperren ansehen:** `sudo fail2ban-client status sshd` und die Web-Jails. Siehe
  [Fail2ban für LNbits](/de/services/fail2ban-web/).
- **Vor einem Event** mit vielen Nutzern im selben WLAN: Nimm die IP des WLANs mit
  `sudo fail2ban-client set lnbits-auth addignoreip <IP>` aus oder schalte die Login-Sperre mit
  `sudo fail2ban-client stop lnbits-auth` ab. Danach wieder einschalten mit `sudo fail2ban-client reload`. Siehe
  [Login-Sperre vorübergehend ausschalten](/de/services/fail2ban-web/#bei-einem-event-login-sperre-vorübergehend-ausschalten).

## Snapshots

Mache beim Anbieter einen **Snapshot** nach der Grundhärtung (vor der Installation der Dienste) und nach jeder
größeren Änderung. Ein Snapshot enthält auch Geheimnisse. Bewahre ihn nicht ungeschützt auf.

## Beim Ändern von SSH oder Firewall

Lass vor jeder Änderung an SSH oder Firewall **ein zweites Fenster** mit einer angemeldeten Sitzung offen.
Geht etwas schief, kommst du dort noch hinein. Zusätzlich bleibt dir die Web-Konsole des Anbieters.
