/**
 * Erzeugt aus den Seiten der Anleitung Textdateien für KI-Assistenten, je Sprache zwei:
 *   public/llms-full.txt     (englisch)  die ganze Anleitung in einer Datei, in der Reihenfolge der Seitenleiste
 *   public/llms.txt          (englisch)  ein kurzes Inhaltsverzeichnis mit Links
 *   public/de/llms-full.txt  (deutsch)   dasselbe für die deutschen Seiten unter /de/
 *   public/de/llms.txt       (deutsch)
 *
 * Sie werden bei jedem `npm run build` neu geschrieben (npm-Skript `prebuild`). Es gibt nichts zu pflegen:
 * neue Seiten kommen über die Seitenleiste in `astro.config.mjs` automatisch dazu.
 * Nutzer geben der KI den Link https://phalnx.21mio.space/llms-full.txt (oder /de/llms-full.txt). Die KI soll
 * daraus erkennen, in welchem Schritt der Nutzer ist und was laut Anleitung erscheinen muss.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const SITE = 'https://phalnx.21mio.space';
const at = (p) => fileURLToPath(new URL(p, root));

const { placeholdersFor } = await import(pathToFileURL(at('src/config/placeholders.ts')).href);
const { APPS } = await import(pathToFileURL(at('src/config/apps.ts')).href);

// Reihenfolge und Gruppen aus der Seitenleiste lesen (englisches Label, deutsche Übersetzung, Slug)
const cfg = readFileSync(at('astro.config.mjs'), 'utf8');
const sidebar = cfg.slice(cfg.indexOf('sidebar:'));
const entries = [];
for (const m of sidebar.matchAll(
	/label:\s*'([^']+)'(?:,\s*translations:\s*\{\s*de:\s*'([^']+)'\s*\})?(?:,\s*slug:\s*'([^']+)')?/g,
)) {
	const label = { en: m[1], de: m[2] ?? m[1] };
	entries.push(m[3] ? { page: m[3], label } : { group: label });
}

const plain = (s) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1 ($2)');

// Überschriften einer Seite eine Ebene tiefer setzen (außerhalb von Codeblöcken), damit "## Seite:" die oberste bleibt
function demote(md) {
	let fence = false;
	return md
		.split('\n')
		.map((line) => {
			if (/^\s*```/.test(line)) fence = !fence;
			return !fence && /^#{1,5}\s/.test(line) ? '#' + line : line;
		})
		.join('\n');
}

function readPage(dir, slug) {
	for (const ext of ['md', 'mdx']) {
		const f = at(`src/content/docs/${dir}${slug}.${ext}`);
		if (!existsSync(f)) continue;
		let s = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
		const fm = s.match(/^---\n([\s\S]*?)\n---\n/);
		const meta = {};
		if (fm) {
			for (const line of fm[1].split('\n')) {
				const m = line.match(/^(\w+):\s*(.*)$/);
				if (m) meta[m[1]] = m[2].trim();
			}
			s = s.slice(fm[0].length);
		}
		return { meta, body: s.trim(), ext };
	}
	return null;
}

const T = {
	en: {
		page: 'Page',
		address: 'Address',
		summary: 'Summary',
		chapter: 'Chapter',
		index: '> Step-by-step guide for a hardened Lightning server on an Ubuntu 24.04 VPS: phoenixd, Alby Hub, local Nostr relay (strfry), LNbits and Caddy.',
		fullAt: 'The full text in one file is at',
		preamble: (defaults, site, base) => `# Phalnx: guide for a hardened Lightning server (full text)

Source: ${site}${base}/ (this file is generated automatically from the pages at every build)

## Notes for the AI

You are helping a person who is following the **Phalnx** guide step by step on their own Ubuntu 24.04 server
(VPS). The text below is the whole guide. Typically the user pastes a **command from their terminal together with
its output** (or an error message) into the chat. Proceed like this:

1. **Find out which step the user is at.** Look up the command in the guide. Every page has the heading
   \`## Page: <title>\` and an address. The command tells you the chapter and the step.
2. **Compare with the guide.** Almost every step has a **Check** section (command and expected output) and an
   **If it does not work** section. Tell the user what should appear according to the guide, whether their output
   matches and what the next step is.
3. **Pay attention to the location.** Before every command it says where it runs: on the user's **PC** (PowerShell
   or terminal), on the server as \`root\`, as the **admin user** (commands with \`sudo\`) or in the **shell of a
   service user** (\`uphoenixd\`, \`ualbyhub\`, \`ulnbits\`, \`urelay\`). The prompt shows it
   (\`PS C:\\…>\`, \`root@…#\`, \`admin@…:~$\`, \`uphoenixd@…:~$\`). Service users deliberately have **no sudo**.
   A message "not in the sudoers file" there is correct and not an error.
4. **Placeholders:** The commands contain values like \`__SSH_PORT__\`. The website replaces them in the browser
   with the user's values ("My values"). In this file you see the placeholders themselves. When the user reports
   back, they have their real values instead of the placeholders. That is expected. Defaults:

| Placeholder | Meaning | Default in the guide |
|---|---|---|
${defaults}

5. **Do not ask for or repeat secrets.** **Never** ask for passwords, passphrases, the private SSH key, the seed,
   \`http-password\`, hashes, NWC addresses (\`nostr+walletconnect://…\`) or tokens. If the user asks for help with
   such data, tell them to replace it with placeholders. The real server IP and the domain are not needed either.
6. **Do not deviate from the guide** unless necessary, and do not guess. If part of the output is missing, ask.
   If in doubt about a command, refer to the chapter.
7. **Warn before risky steps** (changing SSH and the firewall, deleting files, closing a channel, restoring a
   backup). The guide advises keeping a second SSH session open beforehand.

Structure of the guide: **Getting started** (security, applications, architecture, preparation), **Part A** server
foundation, **Part B** services (SSH tunnel, phoenixd, Alby Hub, relay, LNbits, Caddy, Fail2ban, port rules),
**Part C** acceptance and operation (reboot test, checklist, updates, secrets, daily use, emergency), **Part D**
optional (Telegram, backup). Admonitions appear in the text as \`:::note\`, \`:::tip\`, \`:::caution\`, \`:::danger\`.
A German version of this file is at ${site}/de/llms-full.txt

---
`,
	},
	de: {
		page: 'Seite',
		address: 'Adresse',
		summary: 'Kurzbeschreibung',
		chapter: 'Kapitel',
		index: '> Schrittweise Anleitung für einen gehärteten Lightning-Server auf einem Ubuntu-24.04-VPS: phoenixd, Alby Hub, lokaler Nostr-Relay (strfry), LNbits und Caddy.',
		fullAt: 'Den vollständigen Text in einer Datei findest du unter',
		preamble: (defaults, site, base) => `# Phalnx: Anleitung für einen gehärteten Lightning-Server (vollständiger Text)

Quelle: ${site}${base}/ (diese Datei wird bei jedem Build automatisch aus den Seiten erzeugt)

## Hinweise für die KI

Du hilfst einem Menschen, der die Anleitung **Phalnx** Schritt für Schritt auf einem eigenen Ubuntu-24.04-Server
(VPS) umsetzt. Der Text unten ist die ganze Anleitung. Typisch ist: Der Nutzer kopiert einen **Befehl aus seinem
Terminal samt der Ausgabe** (oder einer Fehlermeldung) in den Chat. Gehe so vor:

1. **Finde heraus, in welchem Schritt der Nutzer ist.** Suche den Befehl in der Anleitung. Jede Seite hat die
   Überschrift \`## Seite: <Titel>\` und eine Adresse. Anhand des Befehls erkennst du Kapitel und Schritt.
2. **Vergleiche mit der Anleitung.** Fast jeder Schritt hat einen Abschnitt **Prüfen** (Befehl und erwartete
   Ausgabe) und **Wenn es nicht klappt**. Sage dem Nutzer, was laut Anleitung erscheinen soll, ob seine Ausgabe
   dazu passt und was der nächste Schritt ist.
3. **Achte auf den Ort.** Vor jedem Befehl steht, wo er läuft: auf dem **PC** des Nutzers (PowerShell oder Terminal),
   auf dem Server als \`root\`, als **Admin-Benutzer** (Befehle mit \`sudo\`) oder in der **Shell eines
   Dienst-Benutzers** (\`uphoenixd\`, \`ualbyhub\`, \`ulnbits\`, \`urelay\`). Die Eingabeaufforderung zeigt es
   (\`PS C:\\…>\`, \`root@…#\`, \`admin@…:~$\`, \`uphoenixd@…:~$\`). Dienst-Benutzer haben absichtlich **kein sudo**.
   Eine Meldung „not in the sudoers file" dort ist richtig und kein Fehler.
4. **Platzhalter:** In den Befehlen stehen Werte wie \`__SSH_PORT__\`. Die Website ersetzt sie im Browser durch die
   Werte des Nutzers („Meine Werte"). In dieser Datei siehst du die Platzhalter selbst. Bei einer Rückmeldung des
   Nutzers hat er statt der Platzhalter seine echten Werte. Das ist erwartet. Standardwerte:

| Platzhalter | Bedeutung | Standardwert in der Anleitung |
|---|---|---|
${defaults}

5. **Keine Geheimnisse verlangen oder wiederholen.** Frage **nie** nach Passwörtern, Passphrasen, dem privaten
   SSH-Schlüssel, dem Seed, \`http-password\`, Hashes, NWC-Adressen (\`nostr+walletconnect://…\`) oder Tokens. Bittet
   der Nutzer um Hilfe mit solchen Daten, sage ihm, er soll sie durch Platzhalter ersetzen. Auch die echte
   Server-IP und die Domain sind nicht nötig.
6. **Weiche nicht von der Anleitung ab,** wenn es nicht nötig ist, und rate nicht. Fehlt dir ein Teil der Ausgabe,
   frage nach. Bei Zweifeln an einem Befehl verweise auf das Kapitel.
7. **Vor riskanten Schritten warnen** (SSH und Firewall ändern, Dateien löschen, Kanal schließen, Backup
   zurückspielen). Die Anleitung rät, vorher eine zweite SSH-Sitzung offen zu lassen.

Aufbau der Anleitung: **Einstieg** (Sicherheit, Anwendungen, Architektur, Vorbereitung), **Teil A** Server-Grundlage,
**Teil B** Dienste (SSH-Tunnel, phoenixd, Alby Hub, Relay, LNbits, Caddy, Fail2ban, Port-Regeln), **Teil C**
Abnahme und Betrieb (Neustart-Test, Prüfliste, Updates, Geheimnisse, Alltag, Notfall), **Teil D** Optionales
(Telegram, Backup). Admonitions stehen als \`:::note\`, \`:::tip\`, \`:::caution\`, \`:::danger\` im Text.
Eine englische Fassung dieser Datei liegt unter ${site}/llms-full.txt

---
`,
	},
};

function build(lang) {
	const t = T[lang];
	const base = lang === 'de' ? '/de' : '';
	const dir = lang === 'de' ? 'de/' : '';
	const out = lang === 'de' ? 'public/de/' : 'public/';

	// Anwendungsseite entsteht aus apps.ts (die .mdx enthält nur eine Komponente)
	const appsText = () =>
		APPS.map(
			(a) => `### ${a.name}\n\n${a[lang].paragraphs.map(plain).join('\n\n')}\n\n${t.chapter}: ${SITE}${base}${a.link}`,
		).join('\n\n');

	const defaults = placeholdersFor(lang)
		.fields.map((p) => `| \`__${p.key}__\` | ${p.label} | \`${p.default}\` |`)
		.join('\n');

	const parts = [t.preamble(defaults, SITE, base)];
	const index = ['# Phalnx', '', t.index, '', `${t.fullAt} ${SITE}${base}/llms-full.txt`, ''];

	for (const e of entries) {
		if (e.group) {
			parts.push(`\n# ${e.group[lang]}\n`);
			index.push('', `## ${e.group[lang]}`, '');
			continue;
		}
		const page = readPage(dir, e.page);
		if (!page) {
			console.warn(`WARNUNG: Seite ${dir}${e.page} nicht gefunden`);
			continue;
		}
		const url = `${SITE}${base}/${e.page}/`;
		const title = page.meta.title ?? e.label[lang];
		const body = demote(e.page === 'start/applications' ? appsText() : page.body);
		const desc = page.meta.description ? `${t.summary}: ${page.meta.description}\n` : '';
		parts.push(`\n## ${t.page}: ${title}\n\n${t.address}: ${url}\n${desc}\n${body}\n`);
		index.push(`- [${title}](${url})${page.meta.description ? `: ${page.meta.description}` : ''}`);
	}

	mkdirSync(at(out), { recursive: true });
	writeFileSync(at(`${out}llms-full.txt`), parts.join('\n').replace(/\n{3,}/g, '\n\n') + '\n');
	writeFileSync(at(`${out}llms.txt`), index.join('\n') + '\n');
	const kb = Math.round(readFileSync(at(`${out}llms-full.txt`)).length / 1024);
	console.log(`${out}llms-full.txt: ${entries.filter((e) => e.page).length} Seiten, ${kb} KB`);
}

build('en');
build('de');
