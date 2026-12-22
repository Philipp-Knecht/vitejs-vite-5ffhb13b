/**
 * Phase 0: test pages describe a planned feature and count who would start it.
 * Only the page view and the click on „Starten“ are counted, with the channel the
 * visitor came from (`?k=` in the link of an ad or a post) – never who they are.
 */
// `/e-auto-akku` was a test page until 22.12.2026, when the operator had the
// battery guide built; it is an ordinary guide with the tool now.
export const CONCEPT_PAGES = ['/privat-kaufen-verkaufen'] as const;
export type ConceptPage = (typeof CONCEPT_PAGES)[number];

/** Channels a link can name with `?k=`; anything else counts as `direkt`. */
export const CONCEPT_CHANNELS = ['anzeige', 'forum', 'social', 'direkt'] as const;
export type ConceptChannel = (typeof CONCEPT_CHANNELS)[number];

/** The two events of a test page; both carry `path` and `channel`. */
export const CONCEPT_EVENTS = ['concept_page_view', 'concept_start_clicked'] as const;

/** A test page event names a test page and a known channel; anything else is not stored. */
export function isValidConceptEvent(
  name: string,
  props: { path?: unknown; channel?: unknown } | undefined,
): boolean {
  if (!(CONCEPT_EVENTS as readonly string[]).includes(name)) return true;
  return (
    typeof props?.path === 'string' &&
    isConceptPage(props.path) &&
    (CONCEPT_CHANNELS as readonly unknown[]).includes(props.channel)
  );
}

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
  return views >= CONCEPT_THRESHOLDS.views && clicks / views >= CONCEPT_THRESHOLDS.clickRate;
}
