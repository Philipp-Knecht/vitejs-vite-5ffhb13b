/**
 * Phase 0: test pages describe a planned feature and count who would start it.
 * Only the page view and the click on „Starten“ are counted, with the channel the
 * visitor came from (`?k=` in the link of an ad or a post) – never who they are.
 */
export const CONCEPT_PAGES = ['/privat-kaufen-verkaufen', '/e-auto-akku'] as const;
export type ConceptPage = (typeof CONCEPT_PAGES)[number];

/** Channels a link can name with `?k=`; anything else counts as `direkt`. */
export const CONCEPT_CHANNELS = ['anzeige', 'forum', 'social', 'direkt'] as const;
export type ConceptChannel = (typeof CONCEPT_CHANNELS)[number];

/** A page passes when both are reached: enough visits, and enough of them start. */
export const CONCEPT_THRESHOLDS = { views: 300, clickRate: 0.1 } as const;

export function isConceptPage(path: string): path is ConceptPage {
  return (CONCEPT_PAGES as readonly string[]).includes(path);
}

/** The channel named in a query string such as `?k=forum`. */
export function conceptChannel(search: string): ConceptChannel {
  const value = new URLSearchParams(search).get('k')?.trim().toLowerCase() ?? '';
  return (CONCEPT_CHANNELS as readonly string[]).includes(value)
    ? (value as ConceptChannel)
    : 'direkt';
}

/** Whether a page reached both thresholds. */
export function conceptPassed(views: number, clicks: number): boolean {
  return (
    views >= CONCEPT_THRESHOLDS.views && views > 0 && clicks / views >= CONCEPT_THRESHOLDS.clickRate
  );
}
