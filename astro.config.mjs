// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import mermaid from 'astro-mermaid';

// https://astro.build/config
export default defineConfig({
	site: 'https://phalnx.21mio.space',
	integrations: [
		mermaid({ autoTheme: true }),
		starlight({
			title: 'Phalnx',
			favicon: '/favicon.png',
			description:
				'Lightning server on your own VPS: set up and run phoenixd, Alby Hub, LNbits and Caddy securely.',
			// Englisch ist die Standardsprache an der Wurzel (`/`), Deutsch liegt unter `/de/`
			// (Seiten in src/content/docs/de/). Jede Seite gibt es in beiden Sprachen.
			defaultLocale: 'root',
			locales: {
				root: { label: 'English', lang: 'en' },
				de: { label: 'Deutsch', lang: 'de' },
			},
			social: [
				{ icon: 'github', label: 'GitHub', href: 'https://github.com/AxelHamburch/phalnx' },
			],
			components: {
				// Fügt den Knopf „Meine Werte" in die Kopfzeile ein.
				ThemeSelect: './src/components/ThemeSelect.astro',
					// Spenden-Symbol, „build: <Blockhöhe>" und GitHub-Symbol in der Kopfzeile.
					SocialIcons: './src/components/SocialIcons.astro',
			},
			customCss: ['./src/styles/custom.css'],
			sidebar: [
				{
					label: 'Getting started',
					translations: { de: 'Einstieg' },
					items: [
						{ label: 'Security and benefits', translations: { de: 'Sicherheit und Vorteile' }, slug: 'start/security' },
						{ label: 'Why which application?', translations: { de: 'Wozu welche Anwendung?' }, slug: 'start/applications' },
						{ label: 'Overview and architecture', translations: { de: 'Überblick und Architektur' }, slug: 'start/overview' },
						{ label: 'Preparation and usage', translations: { de: 'Vorbereitung und Bedienung' }, slug: 'start/preparation' },
					],
				},
				{
					label: 'Part A: Server foundation',
					translations: { de: 'Teil A: Server-Grundlage' },
					items: [
						{ label: 'First login and updates', translations: { de: 'Erste Anmeldung und Updates' }, slug: 'server/first-login' },
						{ label: 'Swap and keyboard layout', translations: { de: 'Swap und Tastaturlayout' }, slug: 'server/swap-keyboard' },
						{ label: 'Admin user', translations: { de: 'Admin-Benutzer' }, slug: 'server/admin-user' },
						{ label: 'SSH keys', translations: { de: 'SSH-Schlüssel' }, slug: 'server/ssh-keys' },
						{ label: 'SSH hardening and firewall', translations: { de: 'SSH härten und Firewall' }, slug: 'server/ssh-hardening' },
						{ label: 'Fail2ban for SSH', translations: { de: 'Fail2ban für SSH' }, slug: 'server/fail2ban-ssh' },
						{ label: 'Automatic updates', translations: { de: 'Automatische Updates' }, slug: 'server/auto-updates' },
						{ label: 'Service users', translations: { de: 'Dienst-Benutzer' }, slug: 'server/service-users' },
					],
				},
				{
					label: 'Part B: Services',
					translations: { de: 'Teil B: Dienste' },
					items: [
						{ label: 'SSH tunnel', translations: { de: 'SSH-Tunnel' }, slug: 'services/tunnel' },
						{ label: 'phoenixd', slug: 'services/phoenixd' },
						{ label: 'Alby Hub', slug: 'services/albyhub' },
						{ label: 'Local relay (strfry)', translations: { de: 'Lokaler Relay (strfry)' }, slug: 'services/relay' },
						{ label: 'LNbits', slug: 'services/lnbits' },
						{ label: 'Caddy', slug: 'services/caddy' },
						{ label: 'Fail2ban for LNbits', translations: { de: 'Fail2ban für LNbits' }, slug: 'services/fail2ban-web' },
						{ label: 'Port rules per user', translations: { de: 'Port-Regeln pro Benutzer' }, slug: 'services/port-rules' },
					],
				},
				{
					label: 'Part C: Acceptance and operation',
					translations: { de: 'Teil C: Abnahme und Betrieb' },
					items: [
						{ label: 'Reboot test', translations: { de: 'Neustart-Test' }, slug: 'operations/reboot-test' },
						{ label: 'Checklist', translations: { de: 'Prüfliste' }, slug: 'operations/checklist' },
						{ label: 'Running updates', translations: { de: 'Updates durchführen' }, slug: 'operations/updates' },
						{ label: 'Secrets and backups', translations: { de: 'Geheimnisse und Backups' }, slug: 'operations/secrets' },
						{ label: 'Daily use', translations: { de: 'Alltag' }, slug: 'operations/daily-use' },
						{ label: 'Emergency and troubleshooting', translations: { de: 'Notfall und Fehlersuche' }, slug: 'operations/emergency' },
					],
				},
				{
					label: 'Part D: Optional',
					translations: { de: 'Teil D: Optional' },
					items: [
						{ label: 'Telegram notifications', translations: { de: 'Telegram-Benachrichtigungen' }, slug: 'optional/telegram' },
						{ label: 'Nightly backup', translations: { de: 'Nächtliches Backup' }, slug: 'optional/backup' },
						{ label: 'Off-site backups', translations: { de: 'Backups extern sichern' }, slug: 'optional/backup-external' },
						{ label: 'Backups in AWS', translations: { de: 'Backups in AWS sichern' }, slug: 'optional/backup-aws' },
						{ label: 'Restoring off-site backups', translations: { de: 'Externe Backups wiederherstellen' }, slug: 'optional/backup-restore' },
					],
				},
			],
		}),
	],
});
