/**
 * Die Anwendungen von Phalnx mit Kurzbeschreibung (Kachel) und Begründung (Popup und Übersichtsseite).
 * Eine Quelle für die Startseite (`AppCards.astro`) und die Seite `start/applications`, in beiden Sprachen.
 */
export interface AppText {
	/** Ein Satz für die Kachel */
	short: string;
	/** Absätze für Popup und Übersichtsseite (einfaches Markdown: **fett** und [Text](https://…)) */
	paragraphs: string[];
}

export interface AppInfo {
	id: string;
	name: string;
	icon: string;
	/** Kapitel mit der Anleitung, ohne Sprachpräfix */
	link: string;
	en: AppText;
	de: AppText;
}

export const APPS: AppInfo[] = [
	{
		id: 'phoenixd',
		name: 'phoenixd',
		icon: 'rocket',
		link: '/services/phoenixd/',
		en: {
			short: 'The Lightning node. Holds the seed and the channel and is the only service that owns the seed.',
			paragraphs: [
				'phoenixd and its provider ACINQ are proven and robust. You only need to keep the **seed** and store it safely, then you can always get back to your money.',
				'You only have to keep phoenixd up to date. Everything else around securing the Lightning data, such as the Static Channel Backup (SCB), is handled by ACINQ. For this ACINQ charges fees, which are stated transparently.',
				'**Fees of phoenixd (ACINQ):** Sending via Lightning costs 0.4 % + 4 sat, receiving is free. When new liquidity is needed, 1 % + mining fees apply. Details: [Auto Liquidity](https://phoenix.acinq.co/server/auto-liquidity) · [Fee table (FAQ)](https://phoenix.acinq.co/faq). As of 14 Nov 2026. The figures may change, the linked pages are authoritative.',
			],
		},
		de: {
			short: 'Der Lightning-Knoten. Hält Seed und Kanal und bleibt als einziger Dienst im Besitz des Seeds.',
			paragraphs: [
				'phoenixd und der Anbieter ACINQ sind erprobt und robust. Du musst dir nur den **Seed** merken und sicher aufbewahren, dann kommst du immer wieder an dein Geld.',
				'Du musst nur dafür sorgen, dass phoenixd aktuell bleibt. Alles andere rund um die Sicherung der Lightning-Daten, etwa das Static Channel Backup (SCB), übernimmt ACINQ. Dafür verlangt ACINQ Gebühren, die transparent angegeben sind.',
				'**Gebühren von phoenixd (ACINQ):** Senden per Lightning kostet 0,4 % + 4 sat, Empfangen ist kostenlos. Wenn neue Liquidität nötig ist, fallen 1 % + Mining-Gebühren an. Details: [Auto Liquidity](https://phoenix.acinq.co/server/auto-liquidity) · [Gebührentabelle (FAQ)](https://phoenix.acinq.co/faq). Stand: 14.11.2026. Die Zahlen können sich ändern, maßgeblich sind die verlinkten Seiten.',
			],
		},
	},
	{
		id: 'albyhub',
		name: 'Alby Hub',
		icon: 'setting',
		link: '/services/albyhub/',
		en: {
			short: 'Manages the wallet, hands out NWC connections with a budget and is reachable only through an SSH tunnel.',
			paragraphs: [
				'Alby specializes in offering Lightning payments as a service. Alby Hub provides access to a funding source that you supply or choose yourself. Here that is phoenixd. Applications such as LNbits or wallet apps access it via **Nostr Wallet Connect (NWC)**.',
				'With the Alby Extension and an Alby web account you get more features, such as Lightning addresses, Nostr login, Nostr internet identifiers (NIP-05) or regular status e-mails about the wallet.',
				'The admin interface of Alby Hub is reachable only through an SSH tunnel. Alby Hub therefore has **no public attack surface**.',
			],
		},
		de: {
			short: 'Verwaltet das Wallet, vergibt NWC-Verbindungen mit Budget und ist nur über einen SSH-Tunnel erreichbar.',
			paragraphs: [
				'Alby hat sich darauf spezialisiert, Lightning-Zahlungen als Dienst anzubieten. Alby Hub vermittelt den Zugriff auf eine Finanzierungsquelle, die du selbst bereitstellst oder auswählst. Hier ist das phoenixd. Anwendungen wie LNbits oder Wallet-Apps greifen über **Nostr Wallet Connect (NWC)** darauf zu.',
				'Mit der Alby Extension und einem Alby-Web-Account kommen weitere Funktionen dazu, etwa Lightning-Adressen, Nostr-Login, Nostr-Internet-Identifikation (NIP-05) oder regelmäßige Status-E-Mails zum Wallet.',
				'Die Admin-Oberfläche von Alby Hub ist nur über einen SSH-Tunnel erreichbar. Alby Hub hat damit **keine öffentliche Angriffsfläche**.',
			],
		},
	},
	{
		id: 'relay',
		name: 'Nostr-Relay',
		icon: 'random',
		link: '/services/relay/',
		en: {
			short: 'The local bridge between Alby Hub and LNbits. Not reachable from outside.',
			paragraphs: [
				'The Nostr relay is the simple link between Alby Hub and LNbits. Only precisely defined data can be exchanged across this bridge.',
				'The relay cannot be reached from outside and talks only to Alby Hub and LNbits. The interface is therefore clearly limited: a compromised side has **no direct access** to the other application.',
			],
		},
		de: {
			short: 'Die lokale Brücke zwischen Alby Hub und LNbits. Von außen nicht erreichbar.',
			paragraphs: [
				'Das Nostr-Relay ist das einfache Bindeglied zwischen Alby Hub und LNbits. Über diese Brücke können nur genau festgelegte Daten ausgetauscht werden.',
				'Das Relay ist von außen nicht erreichbar und spricht nur mit Alby Hub und LNbits. Die Schnittstelle ist damit klar begrenzt: Eine kompromittierte Seite hat **keinen direkten Zugriff** auf die andere Anwendung.',
			],
		},
	},
	{
		id: 'lnbits',
		name: 'LNbits',
		icon: 'open-book',
		link: '/services/lnbits/',
		en: {
			short: 'The web interface with wallets and extensions. Pays only via NWC within a limit.',
			paragraphs: [
				'LNbits is the core of Phalnx: a powerful wallet and account system that can be extended almost at will through extensions. LNbits needs a funding source. Here it comes via the path Nostr relay → Alby Hub → phoenixd.',
				'Because LNbits is a very complex application due to its many extensions, it can never be ruled out that an attacker exploits a bug to steal money. To limit the damage and to detect an incident earlier, Alby Hub sits in between.',
				'In Alby Hub you set the **maximum balance** and the **maximum amount of payments per period**. This gives LNbits a funding source you control, without exposing the entire balance of the phoenixd wallet.',
			],
		},
		de: {
			short: 'Die Weboberfläche mit Wallets und Erweiterungen. Zahlt nur über NWC mit Limit.',
			paragraphs: [
				'LNbits ist das Kernstück von Phalnx: ein mächtiges Wallet- und Kontensystem, das sich durch Extensions fast beliebig erweitern lässt. LNbits braucht eine Finanzierungsquelle. Sie kommt hier über den Weg Nostr-Relay → Alby Hub → phoenixd.',
				'Weil LNbits durch die vielen Erweiterungen eine sehr komplexe Anwendung ist, lässt sich nie ausschließen, dass ein Angreifer einen Fehler ausnutzt, um Geld zu stehlen. Um das Ausmaß zu begrenzen und einen Vorfall früher zu erkennen, ist Alby Hub dazwischengeschaltet.',
				'In Alby Hub legst du das **maximale Guthaben** und die **maximale Zahlungsmenge pro Zeiteinheit** fest. So bekommt LNbits eine von dir regelbare Finanzierungsquelle, ohne dass das gesamte Guthaben der phoenixd-Wallet offenliegt.',
			],
		},
	},
	{
		id: 'caddy',
		name: 'Caddy',
		icon: 'seti:lock',
		link: '/services/caddy/',
		en: {
			short: 'Reverse proxy with automatic HTTPS and an extra password for the admin area.',
			paragraphs: [
				'Caddy is a proxy server that forwards requests from the web to the applications on the VPS. With Phalnx that is only LNbits. Caddy also takes care of HTTPS, additionally logs the web traffic and protects the admin panel with its own password.',
				'The super user admin panel of LNbits looks like that of a normal user at first, but has additional tabs for settings and user management. Caddy recognizes these requests and asks for a password first. Only then does it grant access for the session.',
				'**Recommendation:** Always open the super user account in your browser’s **incognito mode**. That way you cannot forget to log out, and you can work with another user in the normal browser at the same time.',
			],
		},
		de: {
			short: 'Reverse Proxy mit automatischem HTTPS und zusätzlichem Passwortschutz für den Admin-Bereich.',
			paragraphs: [
				'Caddy ist ein Proxy-Server, der Anfragen aus dem Web an die Anwendungen auf dem VPS weiterleitet. Bei Phalnx ist das nur LNbits. Caddy sorgt außerdem für HTTPS, protokolliert den Webverkehr zusätzlich und schützt das Admin-Panel mit einem eigenen Passwort.',
				'Das Super-User-Admin-Panel von LNbits sieht zunächst aus wie das eines normalen Nutzers, hat aber zusätzliche Registerkarten für Einstellungen und Nutzerverwaltung. Caddy erkennt diese Aufrufe und fragt zuerst nach einem Passwort. Erst danach gibt es den Zugriff für die Sitzung frei.',
				'**Empfehlung:** Rufe das Super-User-Konto immer im **Inkognito-Modus** des Browsers auf. Das verhindert, dass du vergisst dich abzumelden, und du kannst zusätzlich im normalen Browser mit einem anderen Nutzer arbeiten.',
			],
		},
	},
];

/** Ersetzt **fett** durch <strong> (die Texte stammen aus dieser Datei, nicht von Nutzern). */
export function inline(text: string): string {
	return text
		.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
		.replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
}
