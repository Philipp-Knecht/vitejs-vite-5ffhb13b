/**
 * Checks a message from the other side of a private sale (or from someone posing as it) for
 * the arrangements behind known scams, by fixed rules. It runs where it is called – in the
 * browser, so the message is neither sent nor stored. A sign is named with advice, never as
 * proof that someone cheats; and no sign does not mean that a message is harmless.
 *
 * Messages are worded differently from listings („Schick mir den Code“, „Mein Fahrer holt
 * das Auto ab“), so these rules are separate from the ones for listings in @kaufcheck/domain.
 */

export type MessageSignalKind =
  | 'paymentLink'
  | 'qrCode'
  | 'code'
  | 'cardData'
  | 'cheque'
  | 'refund'
  | 'prepayment'
  | 'voucher'
  | 'escrow'
  | 'forwarder'
  | 'noViewing'
  | 'friendsFamily'
  | 'documents'
  | 'thirdParty'
  | 'abroad'
  | 'link';

export interface MessageSource {
  label: string;
  href: string;
}

export interface MessageSignal {
  kind: MessageSignalKind;
  /** A warning is a known scam arrangement; a notice may well be harmless. */
  severity: 'warning' | 'notice';
  title: string;
  detail: string;
  sources: MessageSource[];
  /** The sentence of the message it was found in. */
  quote: string;
}

/** Longer messages are checked only this far. */
export const MESSAGE_CHECK_LIMIT = 5000;

const SOURCES = {
  consumer: {
    label: 'Verbraucherzentrale: Betrug mit Kleinanzeigen',
    href: 'https://www.verbraucherzentrale.de/wissen/digitale-welt/onlinehandel/betrug-mit-kleinanzeigen-diese-maschen-sollten-sie-kennen-110389',
  },
  suspicious: {
    label: 'Polizei: Verdächtiges Inserat',
    href: 'https://www.polizei-beratung.de/themen-und-tipps/sicherer-autokauf/hilfe-und-kontaktadressen/verdaechtiges-inserat/',
  },
  cheque: {
    label: 'Polizei: Scheckbetrug',
    href: 'https://www.polizei-beratung.de/themen-und-tipps/sicherer-autokauf/betrug-beim-autoverkauf/scheckbetrug/',
  },
  thirdParty: {
    label: 'Polizei: Übergabe an Dritte',
    href: 'https://www.polizei-beratung.de/themen-und-tipps/sicherer-autokauf/betrug-beim-autoverkauf/fahrzeuguebergabe-an-dritte/',
  },
  documents: {
    label: 'Polizei: Versand vertraulicher Dokumente',
    href: 'https://www.polizei-beratung.de/themen-und-tipps/sicherer-autokauf/betrug-beim-autoverkauf/versand-vertraulicher-dokumente/',
  },
  codes: {
    label: 'Polizei: Betrug beim mobilen Bezahlen',
    href: 'https://www.polizei-beratung.de/themen-und-tipps/sicher-handeln/onlinebetrug-maschen/betrug-beim-mobilen-bezahlen/',
  },
  adac: {
    label: 'ADAC: Auto sicher bezahlen',
    href: 'https://www.adac.de/rund-ums-fahrzeug/auto-kaufen-verkaufen/kauftipps/auto-sicher-bezahlen/',
  },
} satisfies Record<string, MessageSource>;

type Rule = Omit<MessageSignal, 'quote'> & { pattern: RegExp };

const MONEY = String.raw`(?:zahlung\p{L}*|geld|betrag|bezahl\p{L}*|überweisung\p{L}*|kaufpreis|gutschrift)`;
/** Words that turn a sentence around: „nicht vorab zahlen“. */
const NO = String.raw`(?:nicht|nie|niemals|nichts|kein\p{L}*)`;
/** What such a link is for: confirming, releasing or receiving the money. */
const ACTION = String.raw`(?:bestätig|freigeb|freischalt|empfang|erhalt|entgegennehm|einlös|abruf|verifizier)\p{L}*`;

/** In order of the list shown: warnings first. */
const RULES: readonly Rule[] = [
  {
    kind: 'paymentLink',
    severity: 'warning',
    title: 'Link zum Bezahlen oder zum Empfang von Geld',
    detail:
      'In der Nachricht geht es um einen Link, über den eine Zahlung laufen, bestätigt oder empfangen werden soll. Die Verbraucherzentrale beschreibt das als häufige Masche: Der Link führt auf eine nachgemachte Seite, die Karten- oder PayPal-Daten abgreift. Für Geld, das du bekommst, musst du nichts bestätigen und keine Kartendaten eingeben. Öffne den Link nicht; bezahlt wird bei der Übergabe.',
    sources: [SOURCES.consumer],
    pattern: new RegExp(
      [
        String.raw`\bsicher(?:es|en)?\s+bezahl\p{L}*`,
        String.raw`\b(?:link|klick\p{L}*|formular)\b[^.!?\n]{0,80}\b${ACTION}`,
        String.raw`\b${ACTION}\b[^.!?\n]{0,80}\b(?:link|klick\p{L}*|formular)\b`,
        String.raw`\b(?:zahlung|überweisung)\s+(?:ist\s+|war\s+)?(?:fehlgeschlagen|gescheitert|abgelehnt|nicht\s+durchgegangen)`,
      ].join('|'),
      'iu',
    ),
  },
  {
    kind: 'qrCode',
    severity: 'warning',
    title: 'QR-Code in der Nachricht',
    detail:
      'Die Verbraucherzentrale warnt vor QR-Codes als angeblicher Zahlungsbestätigung: Der Code führt auf eine gefälschte Seite, die nach Kartendaten fragt. Scann ihn nicht. Ob Geld da ist, siehst du nur auf deinem eigenen Konto.',
    sources: [SOURCES.consumer],
    pattern: /\bqr[-\s]?codes?\b/iu,
  },
  {
    kind: 'code',
    severity: 'warning',
    title: 'Ein Code aus einer SMS oder eine TAN',
    detail:
      'Die Nachricht spricht von einem Code aus einer SMS, einer TAN oder einem ähnlichen Code. Gib solche Codes nie weiter, auch nicht für eine angebliche Zahlung oder Prüfung: Die Polizei beschreibt, wie Betrüger mit einem solchen Code eine fremde Karte auf ihrem eigenen Handy einrichten.',
    sources: [SOURCES.codes, SOURCES.consumer],
    pattern: new RegExp(
      [
        String.raw`\b(?:sms-?code|bestätigungscode|verifizierungscode|verifikationscode|aktivierungscode|sicherheitscode|einmalcode|freigabecode|(?:mobile|push|sms)-?tan|tan-?nummer|tan)s?\b`,
        // Not a QR code: that is a sign of its own.
        String.raw`(?<!qr[-\s]?)\bcode\b[^.!?\n]{0,40}\b(?:sms|zugeschickt|bekommen|bekommst|erhalten|erhältst)\b`,
        String.raw`\b(?:schick|send|nenn|gib|sag|teil|leit|les)\p{L}*\s+(?:(?!nie\b|niemals\b|nicht\b|kein\p{L}*)\p{L}+\s+){0,3}?(?:den|diesen|einen|deinen|ihren)\s+code\b`,
      ].join('|'),
      'iu',
    ),
  },
  {
    kind: 'cardData',
    severity: 'warning',
    title: 'Karten-, Bank- oder Zugangsdaten',
    detail:
      'Die Nachricht spricht von Kartendaten, einem Passwort oder dem Zugang zu einem Konto. Die Verbraucherzentrale rät, solche Daten nie an andere weiterzugeben. Für eine Überweisung an dich braucht die andere Seite nur deinen Namen und deine IBAN.',
    sources: [SOURCES.consumer],
    pattern: new RegExp(
      [
        String.raw`\b(?:kreditkart\p{L}*|karten(?:nummer|daten)|prüf(?:nummer|ziffer)|cvc|cvv|sicherheitsnummer\s+der\s+karte)\b`,
        String.raw`\b(?:online-?banking|paypal|bank|konto)[-\s]?(?:daten|zugang|zugangsdaten|login|passwort|kennwort)\b`,
        String.raw`\b(?:zugangsdaten|passwort|kennwort)\b`,
      ].join('|'),
      'iu',
    ),
  },
  {
    kind: 'cheque',
    severity: 'warning',
    title: 'Bezahlung mit Scheck',
    detail:
      'Die Polizei warnt vor Scheckbetrug beim Autoverkauf, und die Verbraucherzentrale schreibt: Schecks können platzen. Nimm keinen Scheck an. Auto, Schlüssel und Papiere gibst du erst heraus, wenn das Geld bar bezahlt oder auf deinem Konto gutgeschrieben ist.',
    sources: [SOURCES.cheque, SOURCES.consumer],
    // Not „scheckheftgepflegt“: the word has to end there.
    pattern: /\b(?:bank|verrechnungs|bar|reise)?schecks?\b|\bcheques?\b/iu,
  },
  {
    kind: 'refund',
    severity: 'warning',
    title: 'Zu viel bezahlen und den Rest zurück',
    detail:
      'Die Nachricht spricht davon, mehr als den Kaufpreis zu zahlen und sich den Rest zurückgeben zu lassen. Die Polizei beschreibt das beim Scheckbetrug: Die Zahlung platzt später, das zurückgegebene Geld ist dann weg. Zahl nichts zurück; vereinbart ist der Kaufpreis.',
    sources: [SOURCES.cheque],
    pattern: new RegExp(
      [
        // Also with the verb split off: „die Differenz schickst du zurück“.
        String.raw`\b(?:zu\s+viel|mehr\s+als|überzahl\p{L}*|differenz|restbetrag|rest|überschuss)\b[^.!?\n]{0,60}\bzurück(?:\b|überweis\p{L}*|zahl\p{L}*|schick\p{L}*|geb\p{L}*|send\p{L}*|buch\p{L}*)`,
        String.raw`\bzurück(?:überweis|zahl|schick|send)\p{L}*\b[^.!?\n]{0,40}\b(?:differenz|restbetrag|rest|zu\s+viel|überschuss)\b`,
      ].join('|'),
      'iu',
    ),
  },
  {
    kind: 'prepayment',
    severity: 'warning',
    title: 'Geld vor der Übergabe',
    detail:
      'In der Nachricht geht es um Geld vor der Übergabe: Vorkasse, eine Anzahlung oder Gebühr zur Reservierung oder einen Bargeldtransfer. Die Polizei rät, beim Autokauf über Online-Marktplätze nie in Vorleistung zu gehen. Üblich ist, dass Geld, Auto, Schlüssel und Papiere gleichzeitig den Besitzer wechseln.',
    sources: [SOURCES.suspicious, SOURCES.adac],
    pattern: new RegExp(
      [
        String.raw`\bvorkasse\b`,
        String.raw`\bvorauszahlung\b`,
        String.raw`\b(?:vorab|im\s+voraus|schon\s+(?:mal|jetzt|vorab))\s+(?:(?!${NO}\b)[\p{L}\p{N}€.,]+\s+){0,3}?(?:überweis|zahl|bezahl)\p{L}*`,
        String.raw`\b(?:überweis|zahl|bezahl)\p{L}*\s+(?:(?!${NO}\b)\p{L}+\s+){0,2}?(?:vorab|im\s+voraus)\b`,
        String.raw`\banzahlung\s+(?:zur\s+reservierung|vorab|überweis\p{L}*)`,
        String.raw`\breservierungs(?:gebühr|geld|kosten|pauschale)\b`,
        String.raw`\b(?:western\s+union|moneygram|bargeldtransfer)\b`,
      ].join('|'),
      'iu',
    ),
  },
  {
    kind: 'voucher',
    severity: 'warning',
    title: 'Gutscheine oder Guthabenkarten',
    detail:
      'Die Nachricht nennt Gutscheine, Guthabenkarten oder deren Codes. Die Verbraucherzentrale rät, nie Gutscheincodes zu verschicken. Ein Auto bezahlt man nicht mit Gutscheinen.',
    sources: [SOURCES.consumer],
    pattern:
      /\b(?:gutschein\p{L}*|guthabenkart\p{L}*|geschenkkart\p{L}*|prepaid-?kart\p{L}*|paysafecard|gift\s?cards?)\b/iu,
  },
  {
    kind: 'escrow',
    severity: 'warning',
    title: 'Treuhanddienst',
    detail:
      'Die Nachricht nennt einen Treuhanddienst. Polizei und ADAC warnen vor angeblichen Treuhanddiensten: Betrüger nutzen dafür immer wieder gefälschte Firmen und Websites. KaufCheck nimmt nie Geld an und arbeitet mit keinem Treuhanddienst zusammen. Bezahlt wird bei der Übergabe.',
    sources: [SOURCES.suspicious, SOURCES.adac],
    // A bank's „Treuhandauftrag“ for paying off a financed car is no sign.
    pattern: /\btreuh[aä]nd(?!auftrag)\p{L}*|\bescrow\b/iu,
  },
  {
    kind: 'forwarder',
    severity: 'warning',
    title: 'Spedition oder Transportdienst',
    detail:
      'Die Nachricht nennt eine Spedition oder einen Transportdienst, der das Auto holen oder bringen soll. Die Polizei warnt vor Maschen, bei denen ein Auto an Dritte übergeben wird, bevor das Geld wirklich da ist. Kauf kein Auto ungesehen, und gib es erst heraus, wenn der Kaufpreis bar bezahlt oder auf deinem Konto gutgeschrieben ist.',
    sources: [SOURCES.thirdParty, SOURCES.suspicious],
    pattern:
      /\b(?:speditions?\p{L}*|spediteur\p{L}*|transport(?:unternehmen|firma|dienst|service)\p{L}*|autotransport\p{L}*|überführungsdienst\p{L}*)\b/iu,
  },
  {
    kind: 'noViewing',
    severity: 'warning',
    title: 'Kauf ohne Ansehen',
    detail:
      'Laut Nachricht soll das Auto ohne Besichtigung oder Probefahrt gekauft werden. Die Polizei nennt es als Anhaltspunkt für Betrug, wenn ein Auto ungesehen gekauft werden soll. Kauf kein Auto, das du nicht gesehen und probegefahren hast, und zahl erst bei der Übergabe.',
    sources: [SOURCES.suspicious],
    pattern: new RegExp(
      [
        String.raw`\bungesehen\b`,
        String.raw`\b(?:besichtigung|probefahrt|anschauen|ansehen|angucken)\p{L}*\s+(?:\p{L}+\s+){0,3}?(?:nicht\s+möglich|geht\s+(?:leider\s+)?nicht)\b`,
        String.raw`\bohne\s+(?:vorherige\s+)?(?:besichtigung|probefahrt)\b`,
      ].join('|'),
      'iu',
    ),
  },
  {
    kind: 'friendsFamily',
    severity: 'notice',
    title: 'PayPal „Freunde und Familie“',
    detail:
      'Die Verbraucherzentrale weist darauf hin: Diese Zahlart bietet keinen Käuferschutz. Bei einem Auto zahlt man am besten bei der Übergabe, bar oder per Überweisung, wenn Auto, Schlüssel und Papiere vor einem liegen.',
    sources: [SOURCES.consumer],
    pattern: /\bfreunde\s*(?:und|&|\+)\s*familie\b|\bfriends\s*(?:and|&|\+)\s*family\b/iu,
  },
  {
    kind: 'documents',
    severity: 'notice',
    title: 'Fotos oder Kopien von Papieren',
    detail:
      'In der Nachricht geht es um Fotos, Scans oder Kopien von Fahrzeugpapieren oder einem Ausweis. Die Polizei rät, Kopien oder Scans solcher Papiere nicht per E-Mail oder Messenger zu verschicken. Zeigt sie euch bei der Besichtigung vor Ort.',
    sources: [SOURCES.documents],
    pattern: new RegExp(
      [
        String.raw`\b(?:kopie|foto|bild|scan|screenshot|aufnahme)\p{L}*\b[^.!?\n]{0,40}\b(?:fahrzeugbrief\p{L}*|fahrzeugschein\p{L}*|zulassungsbescheinigung\p{L}*|kfz-?brief\p{L}*|kfz-?schein\p{L}*|personalausweis\p{L}*|ausweis\p{L}*|reisepass\p{L}*|führerschein\p{L}*)`,
        String.raw`\b(?:fahrzeugbrief\p{L}*|fahrzeugschein\p{L}*|zulassungsbescheinigung\p{L}*|kfz-?brief\p{L}*|personalausweis\p{L}*|ausweis\p{L}*|reisepass\p{L}*|führerschein\p{L}*)\b[^.!?\n]{0,40}\b(?:abfotografier|fotografier|einscann|eingescann|scann|kopier)\p{L}*`,
      ].join('|'),
      'iu',
    ),
  },
  {
    kind: 'thirdParty',
    severity: 'notice',
    title: 'Jemand anderes holt das Auto ab',
    detail:
      'Laut Nachricht soll eine andere Person das Auto abholen. Das kann harmlos sein. Die Polizei beschreibt aber eine Masche, bei der das Auto an Dritte übergeben wird, bevor das Geld wirklich da ist. Gib Auto, Schlüssel und Papiere erst heraus, wenn der Kaufpreis bar bezahlt oder auf deinem Konto gutgeschrieben ist.',
    sources: [SOURCES.thirdParty],
    pattern: new RegExp(
      [
        String.raw`\b(?:fahrer(?:in)?|bote|botin|kurier|mitarbeiter(?:in)?|kollegin|kollegen?|bruder|schwester|cousine?|freund(?:in)?|bekannte[nr]?|vater|mutter|sohn|tochter|onkel|neffe)\b[^.!?\n]{0,40}\b(?:ab(?:hol|geholt)\p{L}*|holt\b[^.!?\n]{0,30}\bab\b|holen\b[^.!?\n]{0,30}\bab\b)`,
      ].join('|'),
      'iu',
    ),
  },
  {
    kind: 'abroad',
    severity: 'notice',
    title: 'Nach eigener Angabe im Ausland',
    detail:
      'Laut Nachricht ist jemand im Ausland oder dauerhaft unterwegs. Das allein ist nicht ungewöhnlich. Die Polizei beschreibt aber eine häufige Masche: Jemand gibt an, im Ausland zu sein, und verlangt Vorkasse oder eine Zahlung über Dritte. Trefft euch persönlich; bezahlt wird bei der Übergabe.',
    sources: [SOURCES.suspicious],
    pattern: new RegExp(
      [
        String.raw`\b(?:bin|wohne|lebe|arbeite|sind|wohnen|leben|arbeiten)\b[^.!?\n]{0,30}\b(?:im\s+ausland|auf\s+montage|auf\s+see|außer\s+landes|auf\s+einer\s+bohrinsel)\b`,
        String.raw`\b(?:soldat|stationiert)\p{L}*\s+(?:\p{L}+\s+){0,2}?im\s+ausland\b`,
      ].join('|'),
      'iu',
    ),
  },
];

const LINK_RULE: Omit<MessageSignal, 'quote'> = {
  kind: 'link',
  severity: 'notice',
  title: 'Link in der Nachricht',
  detail:
    'Die Nachricht enthält einen Link, der nicht zu KaufCheck gehört. Öffne ihn nur, wenn du weißt, wohin er führt, und gib über einen Link aus einer Nachricht nie Karten- oder Bankdaten, Passwörter oder Codes ein. Die Verbraucherzentrale rät, keine Links, QR-Codes oder fremden Seiten zum Bezahlen zu nutzen.',
  sources: [SOURCES.consumer],
};

const LINK =
  /\bhttps?:\/\/[^\s<>"'„“]+|\bwww\.[^\s<>"'„“]+|\b(?:[\p{L}\p{N}-]+\.)+(?:de|com|net|org|eu|info|shop|online|site|app|io|me|co|top|xyz|live|click|link|pay)\/[^\s<>"'„“]*/giu;

/** A word that says no, shortly before a match in the same clause: „bitte keine Vorkasse“. */
const NEGATED_BEFORE =
  /\b(?:kein\p{L}*|nicht|nie|niemals|nichts|ohne|keinesfalls)\b(?:\s+[\p{L}\p{N}-]+){0,3}\s*$/iu;
/** Or right after it: „Vorkasse ist ausgeschlossen“, „Scheck? Nein.“ */
const NEGATED_AFTER =
  /^[\s\-–?:!]*(?:(?:ist|sind|wird|werden|kommt|kommen)\s+)?(?:\p{L}+\s+){0,2}?(?:ausgeschlossen|nicht\s+(?:möglich|nötig|notwendig|erforderlich|gewünscht|akzeptiert|in\s+frage)|nein\b|lehne\p{L}*|kommt\s+nicht\s+in\s+frage)/iu;

function sentenceAround(text: string, index: number, length: number): string {
  const boundary = /[.!?\n]/;
  let start = index;
  while (start > 0 && !boundary.test(text[start - 1] ?? '')) start -= 1;
  let end = index + length;
  while (end < text.length && !boundary.test(text[end] ?? '')) end += 1;
  const sentence = text.slice(start, Math.min(text.length, end + 1)).trim();
  return sentence.length > 220 ? `${sentence.slice(0, 217).trimEnd()} …` : sentence;
}

function clauseBefore(text: string, index: number): string {
  const before = text.slice(Math.max(0, index - 60), index);
  return before.split(/[.!?\n,;:]/).at(-1) ?? '';
}

function clauseAfter(text: string, end: number): string {
  const after = text.slice(end, end + 60);
  // „Scheck? Nein“: the answer follows the question mark.
  return /^\s*[?:]/.test(after) ? after.slice(0, 16) : (after.split(/[.!?\n,;]/)[0] ?? '');
}

function firstSign(pattern: RegExp, text: string): { index: number; text: string } | null {
  for (const match of text.matchAll(new RegExp(pattern.source, `${pattern.flags}g`))) {
    const end = match.index + match[0].length;
    if (NEGATED_BEFORE.test(clauseBefore(text, match.index))) continue;
    if (NEGATED_AFTER.test(clauseAfter(text, end))) continue;
    return { index: match.index, text: match[0] };
  }
  return null;
}

function hostOf(link: string): string {
  try {
    return new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`).host.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * The signs in a message, each at most once, warnings first. `ownHost` is the host of
 * KaufCheck itself (e.g. „kaufcheck-app.de“): links to it are no sign.
 */
export function checkSaleMessage(message: string, ownHost?: string): MessageSignal[] {
  const text = message.slice(0, MESSAGE_CHECK_LIMIT);
  const found: MessageSignal[] = [];
  for (const { pattern, ...rule } of RULES) {
    const match = firstSign(pattern, text);
    if (match) found.push({ ...rule, quote: sentenceAround(text, match.index, match.text.length) });
  }

  const own = ownHost?.toLowerCase();
  const foreign = [...text.matchAll(LINK)].find((match) => {
    const host = hostOf(match[0]);
    return !own || (host !== own && !host.endsWith(`.${own}`));
  });
  if (foreign && !found.some((signal) => signal.kind === 'paymentLink')) {
    const quote = sentenceAround(text, foreign.index, foreign[0].length);
    // A link in a message about receiving or confirming money is the payment link trick,
    // wherever in the message the words stand.
    const aboutMoney =
      new RegExp(String.raw`\b${MONEY}`, 'iu').test(text) &&
      new RegExp(String.raw`\b${ACTION}`, 'iu').test(text);
    const paymentLink = RULES.find((rule) => rule.kind === 'paymentLink');
    if (aboutMoney && paymentLink) {
      const { pattern: _pattern, ...shown } = paymentLink;
      found.push({ ...shown, quote });
    } else found.push({ ...LINK_RULE, quote });
  }

  const order = (signal: MessageSignal) =>
    (signal.severity === 'warning' ? 0 : 100) +
    [...RULES.map((rule) => rule.kind), 'link'].indexOf(signal.kind);
  return found.sort((a, b) => order(a) - order(b));
}
