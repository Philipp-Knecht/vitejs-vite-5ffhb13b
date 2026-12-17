import {
  CONCEPT_PAGES,
  CONCEPT_THRESHOLDS,
  conceptPassed,
  type ConceptChannel,
  type ConceptPage,
  type OperatorStatKey,
  type OperatorStatsResponse,
} from '@kaufcheck/shared';
import { formatIsoDay, formatNumber } from '../../lib/format';

export const OPERATOR_STATS_PATH = '/betreiber/zahlen';

/** What each count means, as the operator reads it. */
export const STAT_LABELS: Record<OperatorStatKey, string> = {
  landing_page_view: 'Startseite aufgerufen',
  listing_analysis_started: 'Prüfung gestartet',
  listing_analysis_completed: 'Prüfung fertig',
  listing_analysis_failed: 'Prüfung fehlgeschlagen',
  chat_message_sent: 'Nachricht an den Assistenten',
  registrations: 'Konto angelegt',
  seller_questions_copied: 'Fragen an den Verkäufer kopiert',
  seller_message_created: 'Nachricht an den Verkäufer erstellt',
  checklist_started: 'Checkliste begonnen',
  listing_saved: 'Angebot gespeichert',
  search_saved: 'Suche gespeichert',
  comparison_created: 'Vergleich erstellt',
  pro_clicked: 'Pro angeklickt',
  car_search_started: 'Autosuche gestartet',
  platform_search_opened: 'Suche bei einer Börse geöffnet',
  recall_check_opened: 'Rückrufprüfung geöffnet',
  analysis_pdf_downloaded: 'Prüfung als PDF heruntergeladen',
  negotiation_message_copied: 'Verhandlungstext kopiert',
  owned_car_added: 'Auto in „Mein Auto“ angelegt',
  sale_contract_created: 'Kaufvertrag erstellt',
  listing_text_created: 'Verkaufstext erstellt',
  service_history_pdf_downloaded: 'Serviceheft als PDF heruntergeladen',
  reminder_enabled: 'Erinnerung eingeschaltet',
  affiliate_clicked: 'Partnerlink angeklickt',
  concept_page_view: 'Testseite aufgerufen',
  concept_start_clicked: '„Starten“ auf einer Testseite',
};

/** The visitor's way in: always shown, in this order. */
export const CORE_STATS: readonly OperatorStatKey[] = [
  'landing_page_view',
  'listing_analysis_started',
  'listing_analysis_completed',
  'listing_analysis_failed',
  'chat_message_sent',
  'registrations',
];

/** What to keep in mind when reading the numbers; shown on the page and copied with them. */
export const STATS_NOTES: readonly string[] = [
  'Besuche zählen nur auf der Startseite und auf den Testseiten.',
  'Von Browsern mit „Do Not Track“ oder „Global Privacy Control“ fehlen alle Ereignisse; nur „Konto angelegt“ zählt alle.',
  'Nachrichten an den Assistenten zählen erst seit Dezember 2026, auch solche, auf die keine Antwort kam.',
  '„Konto angelegt“ zählt nur Konten, die es noch gibt.',
  'Gezählt wird ohne Kennung: Wer zehnmal kommt, zählt zehnmal.',
  'Testseiten: Deine eigenen Besuche zählen mit (unter „Direkt“), außer du öffnest sie mit „Do Not Track“. Wer will, kann die Zähler auch fälschen; vergleiche die Zeile „Anzeige“ mit den Klicks, die die Werbeplattform zählt.',
];

/** The test pages, named after the feature they test. */
export const CONCEPT_TITLES: Record<ConceptPage, string> = {
  '/privat-kaufen-verkaufen': 'Privat kaufen und verkaufen (gemeinsamer Kauf-Raum)',
  '/e-auto-akku': 'Gebrauchtes E-Auto: Akku einschätzen (Akku-Lotse)',
};

export const CHANNEL_LABELS: Record<ConceptChannel, string> = {
  anzeige: 'Anzeige',
  forum: 'Forum',
  social: 'Soziale Medien',
  direkt: 'Direkt oder ohne Kanal',
};

export const CONCEPT_GOAL = `Ziel je Seite: mindestens ${formatNumber(CONCEPT_THRESHOLDS.views)} Aufrufe und ${formatNumber(CONCEPT_THRESHOLDS.clickRate * 100)} % Klickrate auf „Starten“.`;
export const CONCEPT_RULE =
  'Verfehlen beide Seiten das Ziel, arbeiten wir zuerst an Kanälen und Partnern statt an neuen Funktionen.';

type ConceptRow = OperatorStatsResponse['concepts'][number];

export interface ConceptSummary {
  path: ConceptPage;
  views: number;
  clicks: number;
  passed: boolean;
  /** Channels with at least one visit or click. */
  channels: ConceptRow[];
}

export function conceptSummaries(stats: OperatorStatsResponse): ConceptSummary[] {
  return CONCEPT_PAGES.map((path) => {
    const rows = stats.concepts.filter((row) => row.path === path);
    const views = rows.reduce((sum, row) => sum + row.views, 0);
    const clicks = rows.reduce((sum, row) => sum + row.clicks, 0);
    return {
      path,
      views,
      clicks,
      passed: conceptPassed(views, clicks),
      channels: rows.filter((row) => row.views > 0 || row.clicks > 0),
    };
  });
}

const percent = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 1 });

/**
 * Clicks per visit, „–“ without visits. Rounded down, so a rate just below the goal never
 * reads as the goal.
 */
export function clickRate(views: number, clicks: number): string {
  return views > 0 ? percent.format(Math.floor((clicks / views) * 1000) / 1000) : '–';
}

export function conceptVerdict(summary: ConceptSummary): string {
  if (summary.passed) return 'Ziel erreicht';
  const views = `${formatNumber(summary.views)} von ${formatNumber(CONCEPT_THRESHOLDS.views)} Aufrufen`;
  const rate = `Klickrate ${clickRate(summary.views, summary.clicks)}, Ziel ${formatNumber(CONCEPT_THRESHOLDS.clickRate * 100)} %`;
  return `Ziel noch nicht erreicht (${views}, ${rate})`;
}

/** Column heading of a week: its Monday, the current week by name. */
export function weekLabel(monday: string, index: number, count: number): string {
  return index === count - 1 ? 'diese Woche' : formatIsoDay(monday).slice(0, 6);
}

/** The numbers as text, to hand on for evaluation. */
export function statsText(stats: OperatorStatsResponse, today: string): string {
  const heading = [
    'Ereignis',
    'Summe',
    ...stats.weeks.map((monday) => `Woche ab ${formatIsoDay(monday)}`),
  ];
  return [
    `Nutzungszahlen von KaufCheck (Stand ${formatIsoDay(today)}, Wochen ab Montag, deutsche Zeit)`,
    heading.join('; '),
    ...stats.rows.map((row) => [STAT_LABELS[row.key], row.total, ...row.perWeek].join('; ')),
    '',
    `Testseiten seit Beginn des Tests. ${CONCEPT_GOAL} ${CONCEPT_RULE}`,
    'Seite; Kanal; Aufrufe; „Starten“ geklickt; Klickrate',
    ...conceptSummaries(stats).flatMap((summary) => [
      ...summary.channels.map((row) =>
        [
          CONCEPT_TITLES[summary.path],
          CHANNEL_LABELS[row.channel],
          row.views,
          row.clicks,
          clickRate(row.views, row.clicks),
        ].join('; '),
      ),
      [
        CONCEPT_TITLES[summary.path],
        'Gesamt',
        summary.views,
        summary.clicks,
        `${clickRate(summary.views, summary.clicks)} (${conceptVerdict(summary)})`,
      ].join('; '),
    ]),
    '',
    'Hinweise:',
    ...STATS_NOTES.map((note) => `- ${note}`),
  ].join('\n');
}
