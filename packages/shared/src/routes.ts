/**
 * Public page routes of the web app. The API server uses this list to return
 * correct HTTP status codes for client-side routes; the build prerenders the
 * static pages and lists the indexable ones in the sitemap.
 */
export interface StaticPage {
  path: string;
  /** Included in sitemap.xml and indexable by search engines. */
  indexable: boolean;
}

export const STATIC_PAGES: readonly StaticPage[] = [
  { path: '/', indexable: true },
  { path: '/auto-finden', indexable: true },
  { path: '/inserat-pruefen', indexable: true },
  { path: '/auto-berater', indexable: true },
  { path: '/modelle', indexable: true },
  { path: '/gebrauchtwagen-kaufen', indexable: true },
  { path: '/gebrauchtwagen-checkliste', indexable: true },
  { path: '/auto-besichtigung-checkliste', indexable: true },
  { path: '/kfz-steuer-rechner', indexable: true },
  { path: '/kaufvertrag', indexable: true },
  { path: '/auto-verkaufen', indexable: true },
  { path: '/auto-ummelden', indexable: true },
  { path: '/auto-rueckruf-pruefen', indexable: true },
  { path: '/auto-aus-den-niederlanden', indexable: true },
  { path: '/autokosten-im-monat', indexable: true },
  { path: '/pro', indexable: true },
  { path: '/haeufige-fragen', indexable: true },
  // Test pages of planned features (Phase 0): public guides, in search and linked like the others.
  { path: '/privat-kaufen-verkaufen', indexable: true },
  { path: '/e-auto-akku', indexable: true },
  { path: '/bot', indexable: false },
  { path: '/datenschutz', indexable: false },
  { path: '/impressum', indexable: false },
  { path: '/agb', indexable: false },
  { path: '/widerrufsbelehrung', indexable: false },
  { path: '/vertrag-kuendigen', indexable: false },
  { path: '/vertrag-widerrufen', indexable: false },
];

/** Client-rendered routes (not prerendered, never indexed). */
const DYNAMIC_ROUTE_PATTERNS: readonly RegExp[] = [
  /^\/analyse\/[0-9a-f-]{36}$/i,
  /^\/inseratstext$/,
  /^\/meine-angebote$/,
  /^\/mein-auto$/,
  /^\/mein-auto\/[0-9a-f-]{36}\/kostenbuch$/i,
  /^\/mein-auto\/[0-9a-f-]{36}\/erinnerungen$/i,
  /^\/erinnerungen-bestaetigen$/,
  /^\/erinnerung-abbestellen$/,
  /^\/vergleich$/,
  /^\/verlauf$/,
  /^\/anmelden$/,
  /^\/registrieren$/,
  /^\/konto$/,
  /^\/passwort-vergessen$/,
  /^\/passwort-zuruecksetzen$/,
  /^\/pro\/bestellen$/,
  /^\/pro\/bestellt$/,
  // Privatkauf-Begleiter (the page says so while it is switched off).
  /^\/kauf$/,
  /^\/kauf\/einladung$/,
  /^\/kauf\/bedingungen$/,
  /^\/kauf\/[0-9a-f-]{36}$/i,
];

export function isStaticPage(pathname: string): boolean {
  return STATIC_PAGES.some((page) => page.path === pathname);
}

export function isAppRoute(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return (
    isStaticPage(normalized) || DYNAMIC_ROUTE_PATTERNS.some((pattern) => pattern.test(normalized))
  );
}
