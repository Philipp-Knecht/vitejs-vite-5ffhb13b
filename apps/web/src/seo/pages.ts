export interface PageMeta {
  title: string;
  description: string;
  /** Keep out of search results (private or purely technical pages). */
  noindex?: boolean;
}

export const SITE_NAME = 'KaufCheck';

/** Metadata of the prerendered pages. Used by the prerender script and on client-side navigation. */
export const STATIC_PAGE_META: Readonly<Record<string, PageMeta>> = {
  '/': {
    title: 'KaufCheck – Gebrauchtwagen finden und Inserate prüfen: mobile.de, AutoScout24 & Co.',
    description:
      'Eine Suche für mobile.de, AutoScout24, Kleinanzeigen & Co. und die Prüfung jedes Inserats: Angaben, Lücken, Widersprüche und passende Fragen an den Verkäufer.',
  },
  '/auto-finden': {
    title: 'Gebrauchtwagen suchen auf mobile.de, AutoScout24 & Co. – mit einer Suche | KaufCheck',
    description:
      'Wünsche einmal eingeben und die Treffer bei mobile.de, AutoScout24, Kleinanzeigen, eBay und weiteren Börsen öffnen – kostenlos und ohne Anmeldung.',
  },
  '/auto-berater': {
    title: 'Welches Auto passt zu mir? Der Auto-Berater für Gebrauchtwagen | KaufCheck',
    description:
      'Ein paar kurze Fragen zu Budget, Nutzung und Platz – KaufCheck zeigt passende Gebrauchtwagen mit Stärken und bekannten Schwachstellen und öffnet die Suche auf allen Börsen.',
  },
  '/modelle': {
    title: 'Gebrauchtwagen-Modelle: Schwachstellen, Motoren und Tipps | KaufCheck',
    description:
      'Beliebte Gebrauchtwagen im Überblick: bekannte Schwachstellen je Generation mit Quelle, empfehlenswerte Motoren und worauf du bei der Besichtigung achten musst.',
  },
  '/inserat-pruefen': {
    title: 'Gebrauchtwagen-Inserat prüfen: mobile.de, AutoScout24, Kleinanzeigen | KaufCheck',
    description:
      'Auto-Inserat einfügen: KaufCheck ordnet die Angaben, zeigt was fehlt und welche Widersprüche es gibt, und formuliert passende Fragen an den Verkäufer.',
  },
  '/gebrauchtwagen-kaufen': {
    title: 'Gebrauchtwagen privat kaufen: Schritt für Schritt | KaufCheck',
    description:
      'Vom Budget über das Inserat bis zum Kaufvertrag: So kaufst du einen Gebrauchtwagen von privat, erkennst typische Betrugsmaschen und vermeidest teure Fehler.',
  },
  '/gebrauchtwagen-checkliste': {
    title: 'Gebrauchtwagen-Checkliste zum Abhaken | KaufCheck',
    description:
      'Die Checkliste für den Gebrauchtwagenkauf: Unterlagen, Karosserie, Technik, Innenraum, Probefahrt und Kaufvertrag – kompakt zum Durchgehen und Ausdrucken.',
  },
  '/auto-besichtigung-checkliste': {
    title: 'Auto-Besichtigung: Checkliste für Prüfung und Probefahrt | KaufCheck',
    description:
      'So besichtigst du einen Gebrauchtwagen richtig: was du mitnimmst, worauf du bei Lack, Rost, Motor und Reifen achtest und wie eine aussagekräftige Probefahrt abläuft.',
  },
  '/kfz-steuer-rechner': {
    title: 'Kfz-Steuer-Rechner für Gebrauchtwagen | KaufCheck',
    description:
      'Kfz-Steuer berechnen: Modell und Motor wählen oder die Werte aus dem Fahrzeugschein eintragen – nach dem Kraftfahrzeugsteuergesetz, auch für ältere Autos und Elektroautos – und die laufenden Kosten im Monat überschlagen.',
  },
  '/kaufvertrag': {
    title: 'Kaufvertrag Auto privat: Muster zum Ausfüllen | KaufCheck',
    description:
      'Kaufvertrag für den privaten Autokauf: mit Angaben des Verkäufers zu Unfällen und Laufleistung, Gewährleistungsausschluss mit den gesetzlichen Ausnahmen, Übergabeprotokoll und Quittung.',
  },
  '/auto-verkaufen': {
    title: 'Auto privat verkaufen: Checkliste, Inserat und Abmeldung | KaufCheck',
    description:
      'Auto privat verkaufen: Unterlagen, ehrliches Inserat, sichere Probefahrt und Bezahlung, Kaufvertrag und was du nach dem Verkauf bei Zulassungsstelle und Versicherung melden musst.',
  },
  '/auto-ummelden': {
    title: 'Auto ummelden: Unterlagen, Kosten, online | KaufCheck',
    description:
      'Gebrauchtwagen ummelden: Unterlagen, online mit i-Kfz, Kosten, Kennzeichen behalten, Überführung – und was nach Umzug oder Namensänderung zu tun ist.',
  },
  '/auto-rueckruf-pruefen': {
    title: 'Rückrufe beim Auto prüfen: KBA-Datenbank und FIN | KaufCheck',
    description:
      'Ist dein Auto von einem Rückruf betroffen? Rückrufdatenbank des KBA, FIN-Abfrage beim Hersteller, Kosten und was passiert, wenn du nicht reagierst.',
  },
  '/auto-aus-den-niederlanden': {
    title: 'Auto aus den Niederlanden prüfen: Kennzeichen bei der RDW | KaufCheck',
    description:
      'Gebrauchtwagen aus den Niederlanden: Mit dem niederländischen Kennzeichen kostenlos die Bewertung des Kilometerstands, offene Rückrufe und APK-Mängel bei der RDW abfragen.',
  },
  '/autokosten-im-monat': {
    title: 'Was kostet ein Auto im Monat? Kosten und Beispiele | KaufCheck',
    description:
      'Wertverlust, Fixkosten, Betrieb und Werkstatt: woraus sich Autokosten zusammensetzen, Beispiele des ADAC, was die Versicherung bestimmt und wie du sparst.',
  },
  '/pro': {
    title: 'KaufCheck Pro – mehr Prüfungen, Verlauf, ohne Werbebanner',
    description:
      'KaufCheck Pro: mehr Prüfungen pro Monat, Verlauf aller Analysen, größere Vergleiche und keine Werbebanner (Partner-Links bleiben). Monatlich kündbar.',
  },
  '/haeufige-fragen': {
    title: 'Häufige Fragen zu KaufCheck: Kosten, Inserate, Daten | KaufCheck',
    description:
      'Was kostet KaufCheck, welche Inserate lassen sich prüfen, woher stammt das Modellwissen und was passiert mit deinen Daten? Die Antworten auf die häufigsten Fragen.',
  },
  // Test pages of planned features: reached from ads and posts, kept out of search results.
  '/privat-kaufen-verkaufen': {
    title: 'Auto privat kaufen oder verkaufen – sicher bis zur Ummeldung | KaufCheck',
    description:
      'Privater Autokauf in sechs Schritten: Inserat, Besichtigung, Kaufvertrag, sichere Bezahlung, Übergabe und Ummeldung – für Käufer und Verkäufer.',
    noindex: true,
  },
  '/e-auto-akku': {
    title: 'Gebrauchtes E-Auto: Akku einschätzen | KaufCheck',
    description:
      'Akku beim gebrauchten Elektroauto: übliche Garantie, Richtwerte des ADAC für den Akkuzustand, Schnelltest und Dauertest und die Fragen an den Verkäufer.',
    noindex: true,
  },
  '/bot': {
    title: 'KaufCheckBot – Informationen für Websitebetreiber | KaufCheck',
    description:
      'Wie der KaufCheckBot Inserate abruft, robots.txt beachtet und wie du uns erreichst.',
    noindex: true,
  },
  '/datenschutz': {
    title: 'Datenschutzerklärung | KaufCheck',
    description: 'Welche Daten KaufCheck verarbeitet, wofür und wie lange.',
    noindex: true,
  },
  '/impressum': {
    title: 'Impressum | KaufCheck',
    description: 'Anbieterkennzeichnung von KaufCheck.',
    noindex: true,
  },
  '/agb': {
    title: 'AGB für KaufCheck Pro | KaufCheck',
    description: 'Allgemeine Geschäftsbedingungen für das Abonnement KaufCheck Pro.',
    noindex: true,
  },
  '/widerrufsbelehrung': {
    title: 'Widerrufsbelehrung | KaufCheck',
    description: 'Widerrufsbelehrung und Muster-Widerrufsformular für KaufCheck Pro.',
    noindex: true,
  },
  '/vertrag-kuendigen': {
    title: 'Vertrag kündigen | KaufCheck',
    description: 'KaufCheck Pro kündigen – ohne Anmeldung, mit sofortiger Bestätigung.',
    noindex: true,
  },
  '/vertrag-widerrufen': {
    title: 'Vertrag widerrufen | KaufCheck',
    description: 'Den Vertrag über KaufCheck Pro online widerrufen.',
    noindex: true,
  },
};

export const NOT_FOUND_META: PageMeta = {
  title: 'Seite nicht gefunden | KaufCheck',
  description: 'Diese Seite gibt es nicht.',
  noindex: true,
};

export function appPageMeta(title: string): PageMeta {
  return {
    title: `${title} | ${SITE_NAME}`,
    description: STATIC_PAGE_META['/']?.description ?? '',
    noindex: true,
  };
}
