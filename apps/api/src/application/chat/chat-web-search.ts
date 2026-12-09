import { isWebSourceUrl, type ChatCard } from '@kaufcheck/shared';
import type { ChatSource } from '../../infrastructure/ai/chat-model';

/** Web searches per message: a question about models needs one or two. */
export const MAX_WEB_SEARCHES = 2;

/**
 * Marketplaces: their listings and search pages never come in through the web
 * search (subdomains included). The assistant leads to their result pages with
 * search_cars instead.
 */
export const WEB_SEARCH_BLOCKED_DOMAINS: readonly string[] = [
  'mobile.de',
  'kleinanzeigen.de',
  'ebay-kleinanzeigen.de',
  'autoscout24.de',
  'autoscout24.at',
  'autoscout24.ch',
  'autoscout24.com',
  'autoscout24.it',
  'autoscout24.fr',
  'autoscout24.nl',
  'autoscout24.be',
  'autoscout24.es',
  'autoscout24.lu',
  'ebay.de',
  'ebay.at',
  'ebay.ch',
  'ebay.com',
  'ebay.co.uk',
  'ebay.fr',
  'ebay.it',
  'ebay.es',
  'ebay.nl',
  'ebay.be',
  'autohero.com',
  'pkw.de',
  'facebook.com',
  'autouncle.de',
  'heycar.de',
  'heycar.com',
  'quoka.de',
  'markt.de',
];

/** Sources under one answer. */
const MAX_SOURCES = 8;
const MAX_TITLE = 120;

/** The cited pages as a card: each once, linkable, with a title (else the host). */
export function sourcesCard(
  sources: readonly ChatSource[],
): Extract<ChatCard, { type: 'sources' }> | null {
  const seen = new Set<string>();
  const items: { title: string; url: string }[] = [];
  for (const source of sources) {
    if (!isWebSourceUrl(source.url) || seen.has(source.url)) continue;
    seen.add(source.url);
    const title = source.title.replace(/\s+/g, ' ').trim() || new URL(source.url).hostname;
    items.push({
      title: title.length > MAX_TITLE ? `${title.slice(0, MAX_TITLE - 1)}…` : title,
      url: source.url,
    });
    if (items.length === MAX_SOURCES) break;
  }
  return items.length > 0 ? { type: 'sources', sources: items } : null;
}

/** What later messages know of the sources: titles and sites, no addresses. */
export function sourcesContext(card: Extract<ChatCard, { type: 'sources' }>): string {
  return `Websuche, Quellen: ${card.sources
    .map((source) => `${source.title} (${new URL(source.url).hostname})`)
    .join('; ')}`;
}
