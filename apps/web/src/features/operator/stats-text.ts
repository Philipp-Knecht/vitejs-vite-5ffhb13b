import {
  CONCEPT_PAGES,
  CONCEPT_THRESHOLDS,
  conceptPassed,
  PRIVATE_SALE_THRESHOLDS,
  privateSalePassed,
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
  battery_guide_used: 'Akku-Lotse genutzt',
  private_sale_created: 'Gemeinsamer Kauf angelegt',
  private_sale_joined: 'Andere Seite einem Kauf erstmals beigetreten',
  private_sale_completed: 'Übergabe im gemeinsamen Kauf abgeschlossen',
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
  'Besuche zählen nur auf der Startseite und auf der Testseite.',
  'Von Browsern mit „Do Not Track“ oder „Global Privacy Control“ fehlen alle Ereignisse; nur „Konto angelegt“ zählt alle.',
  'Nachrichten an den Assistenten zählen erst seit Dezember 2026, auch solche, auf die keine Antwort kam.',
  '„Konto angelegt“ zählt nur Konten, die es noch gibt.',
  'Gezählt wird ohne Kennung: Wer zehnmal kommt, zählt zehnmal.',
  'Testseite: Unter „Direkt“ zählen Besuche aus Suchmaschinen, von anderen KaufCheck-Seiten und deine eigenen; mit „Do Not Track“ zählt nichts. Wer will, kann die Zähler auch fälschen.',
  'Privatkauf-Begleiter: Der Server zählt erst, wenn es geschehen ist (nicht beim Klick); ein Beitritt zählt je Kauf nur einmal. Eigene Testkäufe zählen mit, außer mit „Do Not Track“. Was eine Seite mit „Do Not Track“ tut, fehlt, deshalb kann der Anteil mit zweiter Seite etwas daneben liegen.',
];

/** The test page, named after the feature it tests. */
export const CONCEPT_TITLES: Record<ConceptPage, string> = {
  '/privat-kaufen-verkaufen': 'Privat kaufen und verkaufen (gemeinsamer Kauf-Raum)',
};

export const CHANNEL_LABELS: Record<ConceptChannel, string> = {
  anzeige: 'Anzeige',
  forum: 'Forum',
  social: 'Soziale Medien',
  direkt: 'Direkt oder ohne Kanal',
};

export const CONCEPT_GOAL = `Ziel: mindestens ${formatNumber(CONCEPT_THRESHOLDS.views)} Aufrufe und ${formatNumber(CONCEPT_THRESHOLDS.clickRate * 100)} % Klickrate auf „Starten“.`;
export const CONCEPT_RULE =
  'Seit dem 22.12.2026 wird der Privatkauf-Begleiter auch ohne dieses Ziel gebaut, nach dem Akku-Lotsen; bis dahin zeigt der Test, wie viele ihn nutzen würden.';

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

export const PRIVATE_SALE_SINCE =
  'Gezählt wird seit dem 29.12.2026; Ereignisse bleiben höchstens 400 Tage gespeichert.';

export const PRIVATE_SALE_GOAL = `Ziel (Schwelle 2): mindestens ${formatNumber(PRIVATE_SALE_THRESHOLDS.created)} Käufe angelegt, davon mindestens ${formatNumber(PRIVATE_SALE_THRESHOLDS.joinedRate * 100)} % mit zweiter Seite, und mindestens ${formatNumber(PRIVATE_SALE_THRESHOLDS.completed)} abgeschlossene Übergaben.`;

type PrivateSaleCounts = OperatorStatsResponse['privateSale'];

/** Sales a second side joined, per sale created; rounded down like the click rate. */
export function joinedRate({ created, joined }: PrivateSaleCounts): string {
  return clickRate(created, joined);
}

export function privateSaleVerdict(counts: PrivateSaleCounts): string {
  const { created, joined, completed } = counts;
  if (privateSalePassed(created, joined, completed)) return 'Ziel erreicht';
  return `Ziel noch nicht erreicht (${formatNumber(created)} von ${formatNumber(PRIVATE_SALE_THRESHOLDS.created)} Käufen, ${joinedRate(counts)} mit zweiter Seite, ${formatNumber(completed)} von ${formatNumber(PRIVATE_SALE_THRESHOLDS.completed)} Übergaben)`;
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
    `Testseite seit Beginn des Tests. ${CONCEPT_GOAL} ${CONCEPT_RULE}`,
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
    `Privatkauf-Begleiter seit Beginn der Zählung. ${PRIVATE_SALE_SINCE} ${PRIVATE_SALE_GOAL}`,
    `Käufe angelegt; ${stats.privateSale.created}`,
    `Davon mit zweiter Seite; ${stats.privateSale.joined}; ${joinedRate(stats.privateSale)}`,
    `Übergaben abgeschlossen; ${stats.privateSale.completed}`,
    `Stand: ${privateSaleVerdict(stats.privateSale)}`,
    '',
    'Hinweise:',
    ...STATS_NOTES.map((note) => `- ${note}`),
  ].join('\n');
}
