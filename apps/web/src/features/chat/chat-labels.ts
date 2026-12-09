import {
  isPlausibleVin,
  isWebSourceUrl,
  type ChatCard,
  type ChatForm,
  type ChatJump,
} from '@kaufcheck/shared';

export const FORM_TITLES: Record<ChatForm, string> = {
  search: 'Auto suchen',
  financing: 'Finanzierung rechnen',
  tax: 'Kfz-Steuer berechnen',
  rdw: 'Kennzeichen aus den Niederlanden prüfen',
};

/**
 * The FIN for the partner link under an answer: from the first card of a vehicle
 * registration. A stored card can be changed on the device, so only a plausible FIN.
 */
export function registrationVin(cards: readonly ChatCard[]): string | null {
  for (const card of cards) {
    if (card.type !== 'registration') continue;
    const { vin } = card as { vin?: unknown };
    if (typeof vin === 'string' && vin === vin.toUpperCase() && isPlausibleVin(vin)) return vin;
  }
  return null;
}

/**
 * The site of a page the web search found, or null for an address that may not be
 * linked: a stored card can be changed on the device.
 */
export function sourceHost(url: unknown): string | null {
  return typeof url === 'string' && isWebSourceUrl(url)
    ? new URL(url).hostname.replace(/^www\./, '')
    : null;
}

/** What a card shows, in a few words – read out with the finished answer. */
export function cardSummary(card: ChatCard): string {
  switch (card.type) {
    case 'analysis':
      return `Prüfung: ${card.title}`;
    case 'search':
      return `Suche: ${card.summary}`;
    case 'tax':
      return 'Kfz-Steuer';
    case 'financing':
      return 'Finanzierung';
    case 'model':
      return `Modellwissen: ${card.name}`;
    case 'advisor':
      return 'Passende Modelle';
    case 'rdw':
      return `RDW: ${card.plate}`;
    case 'registration':
      return card.title ? `Fahrzeugschein: ${card.title}` : 'Werte aus dem Fahrzeugschein';
    case 'links':
      return `Links: ${card.links.map((link) => link.label).join(', ')}`;
    case 'sources': {
      // The sites, each once: page titles of other sites would be long to listen to.
      const sites = [...new Set(card.sources.map((source) => sourceHost(source.url)))];
      const shown = sites.filter((site) => site !== null);
      // A card changed on the device may have none left: it is not shown, nor read out.
      return shown.length > 0 ? `Quellen der Websuche: ${shown.join(', ')}` : '';
    }
    case 'form':
      return `Formular: ${FORM_TITLES[card.form]}`;
  }
}

/** The answer as screen readers get it: plain text, then the cards below it. */
export function spokenAnswer(
  text: string,
  cards: readonly ChatCard[],
  jumps: readonly ChatJump[] = [],
): string {
  const plain = text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, '$1')
    .replace(/^\s*(?:[-*•]|\d+\.)\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  const summaries = cards.map(cardSummary).filter((summary) => summary !== '');
  const below = summaries.length > 0 ? ` Darunter: ${summaries.join('; ')}.` : '';
  const self =
    jumps.length > 0 ? ` Selbst weitermachen: ${jumps.map((jump) => jump.label).join('; ')}.` : '';
  return `${plain}${below}${self}`.trim();
}
