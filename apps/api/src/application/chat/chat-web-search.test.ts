import { recognizeListingUrl } from '@kaufcheck/shared';
import { describe, expect, it } from 'vitest';
import { sourcesCard, WEB_SEARCH_BLOCKED_DOMAINS } from './chat-web-search';

const blocked = (host: string) =>
  WEB_SEARCH_BLOCKED_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));

describe('web search in the chat', () => {
  it('never searches the marketplaces whose listings KaufCheck recognizes', () => {
    const listings = [
      'https://www.kleinanzeigen.de/s-anzeige/golf/1234567890-216-1234',
      'https://m.ebay-kleinanzeigen.de/s-anzeige/1234567890',
      'https://suchen.mobile.de/auto-inserat/golf/123456789.html',
      'https://www.autoscout24.de/angebote/vw-golf-0b7a5c4e-1a2b-4c3d-9e8f-001122334455',
      'https://autoscout24.lu/angebote/0b7a5c4e-1a2b-4c3d-9e8f-001122334455',
      'https://www.ebay.co.uk/itm/123456789012',
      'https://www.autohero.com/de/vw-golf/id/0b7a5c4e-1a2b-4c3d-9e8f-001122334455',
      'https://suche.pkw.de/fahrzeuge/details/abcd1234',
      'https://web.facebook.com/marketplace/item/1234567890',
    ];
    for (const link of listings) {
      expect(recognizeListingUrl(link).ok, link).toBe(true);
      expect(blocked(new URL(link).hostname), link).toBe(true);
    }
    // Bare domains only: the API takes no scheme, path or wildcard here.
    for (const domain of WEB_SEARCH_BLOCKED_DOMAINS)
      expect(domain).toMatch(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/);
  });

  it('lists each cited page once, only http(s), with a title or its site', () => {
    expect(
      sourcesCard([
        { url: 'https://www.adac.de/rund-ums-fahrzeug/', title: ' ADAC\n Ratgeber ' },
        { url: 'https://www.adac.de/rund-ums-fahrzeug/', title: 'Doppelt' },
        { url: 'javascript:alert(1)', title: 'Skript' },
        { url: 'https://user:pass@example.com/', title: 'Mit Login' },
        { url: 'http://example.org/a', title: '' },
        { url: 'https://example.net/', title: 'x'.repeat(200) },
      ]),
    ).toEqual({
      type: 'sources',
      sources: [
        { title: 'ADAC Ratgeber', url: 'https://www.adac.de/rund-ums-fahrzeug/' },
        { title: 'example.org', url: 'http://example.org/a' },
        { title: `${'x'.repeat(119)}…`, url: 'https://example.net/' },
      ],
    });
    expect(sourcesCard([{ url: 'ftp://example.com/', title: 'FTP' }])).toBeNull();
  });
});
