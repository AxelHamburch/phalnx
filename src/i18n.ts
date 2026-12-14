/**
 * Texte der Oberfläche in beiden Sprachen.
 *
 * Englisch ist die Standardsprache und liegt an der Wurzel (`/`), Deutsch unter `/de/`.
 * Komponenten holen die Sprache mit `langOf(Astro)`, Browser-Skripte mit `pageLang()`.
 */

export type Lang = 'en' | 'de';

export const UI = {
	en: {
		values: 'My values',
		valuesIntro:
			'Adjust the values. They replace the highlighted parts in all commands and in the copy button. They are stored only in your browser, nothing is sent to a server.',
		reset: 'Reset',
		close: 'Close',
		appMore: 'Why this application? →',
		appChapter: 'Go to the chapter',
		buildTitle: 'Bitcoin block height when this site was built',
		donate: 'Donate sats',
		donateShort: 'Donate',
		donateLead: '<strong>Do you like the guide?</strong><br />Then we are happy about a few sats.',
		donateOpen: 'Open with your Lightning wallet',
		donateQr: (a: string) => `QR code of the Lightning address ${a}, click to open your wallet`,
		copy: 'Copy',
		copied: 'Copied',
		copyFailed: 'Not possible',
		donateHint: 'Lightning address. Scan the code with your Lightning wallet.',
		diagramZoomed: 'Diagram enlarged',
		diagramZoom: 'Enlarge diagram',
		clickToZoom: 'Click to enlarge',
		logoZoomed: 'Logo enlarged',
		zoomIn: 'Zoom in',
		zoomOut: 'Zoom out',
		fit: 'Fit',
	},
	de: {
		values: 'Meine Werte',
		valuesIntro:
			'Passe die Werte an. Sie ersetzen die hervorgehobenen Stellen in allen Befehlen und im Kopier-Knopf. Gespeichert wird nur in deinem Browser, nichts geht an einen Server.',
		reset: 'Zurücksetzen',
		close: 'Schließen',
		appMore: 'Warum diese Anwendung? →',
		appChapter: 'Zum Kapitel',
		buildTitle: 'Bitcoin-Blockhöhe beim Erstellen dieser Seite',
		donate: 'Sats spenden',
		donateShort: 'Spenden',
		donateLead: '<strong>Gefällt dir die Anleitung?</strong><br />Dann freuen wir uns über ein paar Sats.',
		donateOpen: 'Mit der Lightning-Wallet öffnen',
		donateQr: (a: string) => `QR-Code der Lightning-Adresse ${a}, anklicken öffnet die Wallet`,
		copy: 'Kopieren',
		copied: 'Kopiert',
		copyFailed: 'Nicht möglich',
		donateHint: 'Lightning-Adresse. Scanne den Code mit deiner Lightning-Wallet.',
		diagramZoomed: 'Diagramm vergrößert',
		diagramZoom: 'Diagramm vergrößern',
		clickToZoom: 'Zum Vergrößern klicken',
		logoZoomed: 'Logo vergrößert',
		zoomIn: 'Vergrößern',
		zoomOut: 'Verkleinern',
		fit: 'Einpassen',
	},
} as const;

/** Sprache der aktuellen Seite in einer Astro-Komponente. */
export function langOf(astro: { locals: any }): Lang {
	return astro.locals?.starlightRoute?.lang === 'de' ? 'de' : 'en';
}

/** Sprache der aktuellen Seite im Browser. */
export function pageLang(): Lang {
	return document.documentElement.lang.startsWith('de') ? 'de' : 'en';
}

/** Interner Link in der Sprache der Seite: `/services/caddy/` wird auf Deutsch zu `/de/services/caddy/`. */
export function localPath(lang: Lang, path: string): string {
	return lang === 'de' ? `/de${path}` : path;
}
