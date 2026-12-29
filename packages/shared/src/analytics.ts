/**
 * Privacy-conscious product analytics: a fixed allowlist of events and a tiny,
 * non-personal property vocabulary. No user ids, no IPs, no free text.
 * An event the server records itself also belongs in SERVER_ANALYTICS_EVENTS.
 */
export const ANALYTICS_EVENTS = [
  'landing_page_view',
  'listing_analysis_started',
  'listing_analysis_completed',
  'listing_analysis_failed',
  'seller_questions_copied',
  'seller_message_created',
  'checklist_started',
  'listing_saved',
  'search_saved',
  'comparison_created',
  'pro_clicked',
  'car_search_started',
  'platform_search_opened',
  'recall_check_opened',
  'analysis_pdf_downloaded',
  'negotiation_message_copied',
  'owned_car_added',
  'sale_contract_created',
  'listing_text_created',
  'service_history_pdf_downloaded',
  'reminder_enabled',
  'affiliate_clicked',
  'chat_message_sent',
  'concept_page_view',
  'concept_start_clicked',
  'battery_guide_used',
  'private_sale_created',
  'private_sale_joined',
  'private_sale_completed',
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

/**
 * Events only the server records, when the action really happened. `/api/events` ignores
 * them, so a script cannot inflate these counts.
 */
export const SERVER_ANALYTICS_EVENTS: ReadonlySet<AnalyticsEventName> = new Set([
  'listing_analysis_started',
  'listing_analysis_completed',
  'listing_analysis_failed',
  'listing_saved',
  'search_saved',
  'comparison_created',
  'owned_car_added',
  'chat_message_sent',
  'private_sale_created',
  'private_sale_joined',
  'private_sale_completed',
]);

/** Allowed property keys. Events with other keys are rejected. */
export const ANALYTICS_PROP_KEYS = [
  'source',
  'errorCode',
  'placement',
  'count',
  'plan',
  'aiStatus',
  'path',
  'channel',
] as const;

export type AnalyticsPropKey = (typeof ANALYTICS_PROP_KEYS)[number];
export type AnalyticsProps = Partial<Record<AnalyticsPropKey, string | number | boolean>>;

export type { AnalyticsEventRequest } from './schemas/analytics';
