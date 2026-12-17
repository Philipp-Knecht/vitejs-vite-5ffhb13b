import type { OperatorStatKey, OperatorStatsResponse } from '@kaufcheck/shared';
import { formatIsoDay } from '../../lib/format';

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
  'Besuche zählen bisher nur auf der Startseite.',
  'Von Browsern mit „Do Not Track“ oder „Global Privacy Control“ fehlen alle Ereignisse; nur „Konto angelegt“ zählt alle.',
  'Nachrichten an den Assistenten zählen erst seit Dezember 2026, auch solche, auf die keine Antwort kam.',
  '„Konto angelegt“ zählt nur Konten, die es noch gibt.',
  'Gezählt wird ohne Kennung: Wer zehnmal kommt, zählt zehnmal.',
];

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
    'Hinweise:',
    ...STATS_NOTES.map((note) => `- ${note}`),
  ].join('\n');
}
