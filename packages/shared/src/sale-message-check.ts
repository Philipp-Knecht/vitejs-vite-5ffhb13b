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
  | 'confirmPayment'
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

/**
 * `\b` knows only ASCII letters in JavaScript, also with the u flag, so `\büber` never
 * matches „über“. Every pattern here is built with `rx`, which puts a boundary that knows
 * all letters in place of each `\b`.
 */
const WORD = String.raw`[\p{L}\p{N}_]`;
// Every `\b` here stands next to a letter of the pattern, so „not between two letters“ is
// enough – and cheaper for the engine than the full test.
const BOUNDARY = String.raw`(?:(?<!${WORD})|(?!${WORD}))`;

function rx(alternatives: string | readonly string[], flags = 'iu'): RegExp {
  const source = typeof alternatives === 'string' ? alternatives : alternatives.join('|');
  return new RegExp(source.replaceAll(String.raw`\b`, BOUNDARY), flags);
}

interface Rule extends Omit<MessageSignal, 'quote'> {
  pattern: RegExp;
  /** If set, the sentence of a match must also contain this. */
  sentence?: RegExp;
  /**
   * The match holds „ohne“, so a negation of the purchase around it turns it into a
   * condition: „Ich kaufe kein Auto ohne Probefahrt“ asks to see the car.
   */
  conditional?: boolean;
  /**
   * Whether a match is the honest way after all, from the match, its clause and its context
   * (its sentence and the two before).
   */
  honest?: (match: string, clause: string, context: string) => boolean;
}

const MONEY = String.raw`\b(?:zahlung\p{L}*|geld|betrag|bezahl\p{L}*|überweisung\p{L}*|kaufpreis|gutschrift)`;
/** What a link for the money trick is for: confirming, releasing or receiving the money. */
// The verb, not the noun: „bestätige den Empfang“, „um das Geld zu erhalten“ – but not „den
// Empfang des Geldes bestätige ich“, nor „ich bestätige“: that is the honest receipt.
const ACTION = String.raw`(?<!\bich\s+)\b(?:bestätig|frei(?:zu|ge)?geb|frei(?:zu|ge)?schalt|entgegen(?:zu)?nehm|ein(?:zu)?lös|ab(?:zu)?ruf|verifizier|empfange|empfängst|erhalte|erhältst)\p{L}*(?!\p{L})(?!\s+ich\b)`;
/** Words that turn a phrase around: „nicht vorab zahlen“. */
const NO = String.raw`(?:nicht|nie|niemals|nichts|kein\p{L}*)`;
/** Up to `n` words that say no nothing: „die Zahlung nur noch in der Kleinanzeigen-App“. */
const gap = (n: number, stop = NO) => String.raw`(?:(?!${stop}\b)[\p{L}\p{N}-]+\s+){0,${n}}?`;
/**
 * No word that starts another clause: not „Nimm das Geld mit und ruf mich an“, nor „… mitbringen
 * damit ich ihn dir bestätigen kann“.
 */
const SAME_CLAUSE = String.raw`(?:${NO}|und|oder|aber|sondern|damit|bevor|weil|dass|ob|wenn(?!\s+möglich)|sobald(?!\s+(?:wie|als)\s+möglich))`;
/** A second verb that acts on the money: „öffnen und bestätigen“ – not „und erhältst dann das Auto“. */
const AND_MONEY_VERB = String.raw`und\s+(?:(?:dann|danach|anschließend|kurz|noch|einfach)\s+)?(?=bestätig|frei(?:zu|ge)?geb|frei(?:zu|ge)?schalt|ab(?:zu)?ruf|ein(?:zu)?lös|verifizier|an(?:zu)?nehm|entgegen(?:zu)?nehm)`;
/** The money as the object of the sentence. */
const THE_MONEY = String.raw`(?:die\s+zahlung|das\s+geld|den\s+betrag|den\s+kaufpreis)`;
/**
 * Accepting the money, not an offer: „du musst es nur noch annehmen“, but not „Kannst du das
 * annehmen?“ after a price.
 */
const ACCEPT = String.raw`\ban(?:zu)?nehm\p{L}*`;
/**
 * Money and what to do with it in one sentence: „um das Geld zu empfangen“, „bestätige die
 * Zahlung“ – but not „Nachricht erhalten, Bezahlung bar“.
 */
const MONEY_ACTION = rx([
  String.raw`${MONEY}[^.!?\n]{0,60}${ACTION}`,
  String.raw`${ACTION}[^.!?\n,;]{0,40}${MONEY}`,
  // In one word: „die Zahlungsbestätigung per Link“ – not „nach Zahlungseingang“, the honest way.
  String.raw`\b(?:zahlungs|geld|überweisungs)(?:bestätigung|freigabe)\p{L}*`,
  String.raw`\b${THE_MONEY}\s+${gap(3)}${ACCEPT}`,
  String.raw`${MONEY}[^.!?\n]{0,60}\b(?:es|sie)\s+${gap(3)}${ACCEPT}`,
]);
/** A word between „vorab“ and the payment; a sum such as „1.500“ counts as one. */
const TOKEN = String.raw`(?!(?:${NO}|und|oder|aber|dann|sondern)\b)[\p{L}\p{N}€]+(?:[.,]\p{N}+)*`;

const PAYMENT_LINK = {
  kind: 'paymentLink',
  severity: 'warning',
  title: 'Link zum Bezahlen oder zum Empfang von Geld',
  detail:
    'Soll eine Zahlung über einen Link laufen, bestätigt oder empfangen werden, ist das eine häufige Masche, beschreibt die Verbraucherzentrale: Der Link führt auf eine nachgemachte Seite, die Karten- oder PayPal-Daten abgreift. Für Geld, das du bekommst, musst du nichts bestätigen und keine Kartendaten eingeben. Öffne einen solchen Link nicht; bezahlt wird bei der Übergabe.',
  sources: [SOURCES.consumer],
} as const satisfies Omit<MessageSignal, 'quote'>;

const NO_VIEWING = {
  kind: 'noViewing',
  severity: 'warning',
  title: 'Kauf ohne Ansehen',
  detail:
    'Soll das Auto ohne Besichtigung oder Probefahrt den Besitzer wechseln: Die Polizei nennt es als Anhaltspunkt für Betrug, wenn jemand ein Auto ungesehen kaufen will. Trefft euch, schaut euch das Auto gemeinsam an, und bezahlt und übergebt gleichzeitig.',
  sources: [SOURCES.suspicious],
} as const satisfies Omit<MessageSignal, 'quote'>;

/** Being told to confirm the money, with or without a link: the link may come by e-mail. */
const CONFIRM_PAYMENT = {
  kind: 'confirmPayment',
  severity: 'warning',
  title: 'Aufforderung, eine Zahlung zu bestätigen',
  detail:
    'Sollst du Geld, das du bekommst, erst bestätigen, freigeben oder annehmen, ist Vorsicht geboten. Die Verbraucherzentrale schreibt: Bei echten Zahlungsdiensten bekommst du Geld, ohne dafür etwas bestätigen zu müssen. Sie beschreibt Maschen, bei denen ein Link auf eine gefälschte Zahlungsseite führt, die Kreditkarten- oder PayPal-Daten abfragt. Bestätige nichts; ob Geld da ist, siehst du nur auf deinem eigenen Konto. Eine Überweisung, die du selbst schickst, gibst du nur in deinem eigenen Onlinebanking frei.',
  sources: [SOURCES.consumer],
} as const satisfies Omit<MessageSignal, 'quote'>;
/** „Du musst … nur noch“, „Sie müssen …“ */
const YOU_MUST = String.raw`\b(?:musst|müsst|müsstest|müsstet|sollst|solltest|brauchst|bräuchtest|(?<!\bwir\s+)(?:sie\s+)?(?:müssen|müssten|sollten)(?:\s+sie)?|sie\s+(?:brauchen|bräuchten)|(?:brauchen|bräuchten)\s+sie|ihr\s+müsst)\s+(?:du\s+|ihr\s+)?${gap(5)}`;
/** „Bestätige einfach die Zahlung …“, „Bitte bestätigen Sie die Zahlung …“, „Gib das Geld … frei“ */
const PAYMENT_OBJECT = String.raw`(?:${THE_MONEY}|den\s+(?:erhalt|empfang|eingang))\b`;
const PLEASE_DO = [
  String.raw`(?<!\bich\s+)\b(?:bestätige|bestätigen\s+sie)\s+${gap(3)}${PAYMENT_OBJECT}`,
  // „Gib die Zahlung … frei“, „Nimm das Geld … an“ – not „Gib mir den Kaufpreis per PayPal“.
  String.raw`\b(?:gib|gebt|geben\s+sie)\s+${gap(3)}${PAYMENT_OBJECT}\s+${gap(8, SAME_CLAUSE)}frei\b`,
  String.raw`\b(?:nimm|nehmt|nehmen\s+sie)\s+${gap(3)}${PAYMENT_OBJECT}\s+${gap(8, SAME_CLAUSE)}an\b`,
];
/**
 * The receipt in the contract and cash at the handover are the honest way: „… im Vertrag
 * bestätigen“, „das Geld bei der Übergabe annehmen und nachzählen“.
 */
const HONEST_PLACE = rx(
  String.raw`\b(?:im|in\s+dem|auf\s+dem|dem)\s+\p{L}*vertrag|\bbei\s+(?:der\s+)?\p{L}*(?:übergabe|abholung)|\bbar\b|\bbargeld|\bbarzahlung|\bvor\s+ort\b|\bquittung|\bquittier|\bunterschr|\bschriftlich|\bnachzähl|\bzähl`,
);
/** „den Kaufpreis bestätigen“ agrees on the price – not „… in der App bestätigen“. */
const PRICE_AGREED = rx(
  String.raw`\bden\s+kaufpreis\b.*\bbestätig|\bbestätig\p{L}*\s+(?:\p{L}+\s+){0,3}?den\s+kaufpreis\b`,
);
/** Money said to come to you, in one clause: „Das Geld ist unterwegs“ – then no price is agreed. */
const RECEIVING = rx(
  String.raw`\b(?:ankomm\p{L}*|angekommen|erhalt\p{L}*|erhältst|empfang\p{L}*|bekomm\p{L}*|bekommst|gutgeschrieben|unterwegs|geschickt|überwiesen|bei\s+dir|auf\s+dein\p{L}*)\b`,
);
const moneyComes = (context: string) =>
  context.split(/[.!?\n,;:]/).some((part) => RECEIVING.test(part) && MONEY_WORD.test(part));
/** „Musst du die Zahlung noch freigeben?“ asks, it does not tell. */
const ASKS =
  /^\s*(?:(?:musst|müsstest|brauchst|bräuchtest|sollst|solltest)\s+du|müsst\s+ihr|(?:müssen|müssten|sollten|brauchen|bräuchten)\s+sie)\s/iu;
/** Confirming to someone – not „die Zahlung von mir“, „bei uns“. */
const TO_SOMEONE = rx(String.raw`(?<!\b(?:von|bei|mit|zu|an)\s+)\b(?:mir|uns)\b`);
/**
 * A request to confirm the money that is the honest way after all. A place only counts in
 * the clause of the request: „…, dann schicke ich dir den Kaufvertrag“ hides nothing.
 * Confirming to someone is agreeing: „Du musst mir nur noch den Kaufpreis bestätigen“.
 */
function honestConfirm(match: string, clause: string, context: string): boolean {
  // Confirming in an app, through a link or in the banking app is never the honest way.
  if (HONEST_PLACE.test(clause) && !CONFIRM_IN.test(clause)) return true;
  if (TO_SOMEONE.test(match) && /bestätig/iu.test(match)) return true;
  if (ASKS.test(clause) && context.trimEnd().endsWith('?')) return true;
  // Not the buyer's own banking app either: the scam asks just that, and the text says so.
  return PRICE_AGREED.test(clause) && !CONFIRM_PLACE.test(clause) && !moneyComes(context);
}
/** Where such a request leads: „in der E-Mail von Kleinanzeigen“, „in der App“. */
const CHANNEL = String.raw`\b(?:e-?mail|mail|sms|app|link|seite|kleinanzeigen|paypal)\b`;
/** A place to confirm in, not a way to answer: „in der Kleinanzeigen-App“, not „per E-Mail“. */
const CONFIRM_PLACE = rx(String.raw`\b(?:app|link|seite|kleinanzeigen|paypal)\b|-app\b`);
/**
 * Where to confirm: „in der App“, „per PayPal“, „im Online-Banking“ – not „per Mail“, nor
 * „auf WhatsApp“ or „nicht per PayPal“.
 */
const CONFIRM_IN = rx(
  String.raw`(?<!\b${NO}\s+)\b(?:in|im|über|auf|mit|per|via)\s+(?:\p{L}+\s+){0,2}?(?:\p{L}*-app|app|link|seite|kleinanzeigen|paypal|\p{L}*-?banking)\b`,
);

/** Who else might come for the car. */
const PERSON = String.raw`(?:fahrer(?:in)?|bote|botin|kurier|mitarbeiter(?:in)?|kollegin|kollegen?|bruder|schwester|cousine?|freund(?:in)?|bekannte[nr]?|vater|mutter|sohn|tochter|onkel|neffe)`;

/** In order of the list shown: warnings first. A kind may have more than one rule. */
const RULES: readonly Rule[] = [
  {
    ...PAYMENT_LINK,
    sources: [...PAYMENT_LINK.sources],
    pattern: rx([
      // „Sicher bezahlen“ as the name of a service, not „Wie können wir sicher bezahlen?“.
      String.raw`\b(?:über|per|mit|via)\s+[„"]?sicher(?:es|en)?\s+bezahlen\b`,
      String.raw`\bsicher(?:es|en)?\s+bezahlen[“"]?[-\s]+(?:link|funktion|option|service|gestartet|eingeleitet|ausgelöst|veranlasst|aktiviert)`,
      String.raw`\b(?:zahlung|überweisung)\s+(?:ist\s+|war\s+)?(?:fehlgeschlagen|gescheitert|abgelehnt|nicht\s+durchgegangen)`,
    ]),
  },
  {
    ...PAYMENT_LINK,
    sources: [...PAYMENT_LINK.sources],
    pattern: rx(String.raw`\b(?:link|klick\p{L}*|formular)\b`),
    sentence: MONEY_ACTION,
  },
  {
    ...CONFIRM_PAYMENT,
    sources: [...CONFIRM_PAYMENT.sources],
    // Not „die Überweisung freigeben“: that is how the buyer pays.
    pattern: rx(
      String.raw`${YOU_MUST}${THE_MONEY}\s+${gap(8, SAME_CLAUSE)}(?:${AND_MONEY_VERB})?(?:${ACTION}|${ACCEPT})`,
    ),
    honest: honestConfirm,
  },
  {
    ...CONFIRM_PAYMENT,
    sources: [...CONFIRM_PAYMENT.sources],
    // Told to do it, and where: „Bestätige einfach die Zahlung in der Mail“.
    pattern: rx(PLEASE_DO),
    sentence: rx(CHANNEL),
    honest: honestConfirm,
  },
  {
    ...CONFIRM_PAYMENT,
    sources: [...CONFIRM_PAYMENT.sources],
    // „Das Geld ist unterwegs, du musst es nur noch freigeben.“
    pattern: rx(
      String.raw`${YOU_MUST}(?:es|sie)\s+${gap(8, SAME_CLAUSE)}(?:${AND_MONEY_VERB})?(?:${ACTION}|${ACCEPT})`,
    ),
    sentence: rx(MONEY),
    honest: honestConfirm,
  },
  {
    kind: 'qrCode',
    severity: 'warning',
    title: 'QR-Code in der Nachricht',
    detail:
      'Die Verbraucherzentrale warnt vor QR-Codes als angeblicher Zahlungsbestätigung: Der Code führt auf eine gefälschte Seite, die nach Kartendaten fragt. Scann einen solchen Code nicht. Ob Geld da ist, siehst du nur auf deinem eigenen Konto.',
    sources: [SOURCES.consumer],
    pattern: rx(String.raw`\bqr[-\s]?codes?\b`),
  },
  {
    kind: 'code',
    severity: 'warning',
    title: 'Ein Code aus einer SMS oder eine TAN',
    detail:
      'Geht es um einen Code aus einer SMS, eine TAN oder einen ähnlichen Code: Gib ihn nie weiter, auch nicht für eine angebliche Zahlung oder Prüfung. Die Polizei beschreibt, wie Betrüger mit einem solchen Code eine fremde Karte auf ihrem eigenen Handy einrichten.',
    sources: [SOURCES.codes, SOURCES.consumer],
    pattern: rx([
      String.raw`\b(?:sms-?code|bestätigungscode|verifizierungscode|verifikationscode|aktivierungscode|sicherheitscode|einmalcode|freigabecode|(?:mobile|push|sms|photo|chip)-?tan|tan-?nummer)s?\b`,
      // Not „Leder in Tan“: the TAN has to be someone's.
      String.raw`\b(?:die|deine|eine|ihre|seine|mir\s+die|uns\s+die)\s+tans?\b`,
      // Not a QR code, which is a sign of its own, nor the code of the radio.
      String.raw`(?<!(?:qr|radio|navi)[-\s]?)\bcode\b(?![^.!?\n]{0,30}\b(?:radio|navi|alarmanlage|wegfahrsperre))[^.!?\n]{0,40}\b(?:sms|zugeschickt|bekommen|bekommst|erhalten|erhältst)\b`,
      String.raw`\b(?:(?:schick|send|nenn|sag|teil|leit)\p{L}*|gib|gebt|lies|lest)\s+(?:(?!${NO}\b)\p{L}+\s+){0,3}?(?:den|diesen|einen|deinen|ihren)\s+code\b(?![^.!?\n]{0,30}\b(?:radio|navi|alarmanlage|wegfahrsperre))`,
    ]),
  },
  {
    kind: 'cardData',
    severity: 'warning',
    title: 'Karten- oder Zugangsdaten',
    detail:
      'Geht es um Kartendaten, ein Passwort oder den Zugang zu einem Konto: Gib so etwas nie weiter, rät die Verbraucherzentrale. Für eine Überweisung an dich braucht die andere Seite nur deinen Namen und deine IBAN.',
    sources: [SOURCES.consumer],
    pattern: rx([
      String.raw`\b(?:kreditkart\p{L}*|karten(?:nummer|daten)|prüf(?:nummer|ziffer)|cvc|cvv)\b`,
      // Not „Bank-“ or „Kontodaten“: name and IBAN are what a transfer needs.
      String.raw`\b(?:online-?banking|paypal|bank|konto)[-\s]?(?:zugang|zugangsdaten|login|passwort|kennwort|pin)\b`,
      String.raw`\b(?:online-?banking|paypal)[-\s]?daten\b`,
      String.raw`\b(?:zugangsdaten|passwort|kennwort)\b`,
    ]),
  },
  {
    kind: 'cheque',
    severity: 'warning',
    title: 'Bezahlung mit Scheck',
    detail:
      'Schecks können platzen, schreibt die Verbraucherzentrale, und beim Scheckbetrug ist am Ende das Geld weg (Polizei). Nimm nie einen Scheck über mehr als den Kaufpreis an. Als sichere, aber wenig bekannte und etwas komplizierte Möglichkeit nennt der ADAC den bestätigten Bundesbank-Scheck; einfacher ist bar oder eine Echtzeitüberweisung bei der Übergabe. Auto, Schlüssel und Papiere gibst du erst heraus, wenn das Geld bar bezahlt oder auf deinem Konto gutgeschrieben ist.',
    sources: [SOURCES.cheque, SOURCES.consumer, SOURCES.adac],
    // Not „scheckheftgepflegt“: the word has to end there. Not the Bundesbank cheque either.
    pattern: rx(
      String.raw`(?<!bundesbank-?)\b(?:bank|verrechnungs|bar|reise)?schecks?\b|\bcheques?\b`,
    ),
  },
  {
    kind: 'refund',
    severity: 'warning',
    title: 'Zu viel bezahlen und den Rest zurück',
    detail:
      'Soll mehr als der Kaufpreis gezahlt und der Rest zurückgegeben werden, ist das die Masche, die die Polizei beim Scheckbetrug beschreibt: Die Zahlung platzt später, das zurückgegebene Geld ist dann weg. Zahl nichts zurück; vereinbart ist der Kaufpreis.',
    sources: [SOURCES.cheque],
    pattern: rx([
      // Money back, with the verb whole or split off: „zurücküberweisen“, „schickst du zurück“.
      String.raw`\b(?:zu\s+viel|mehr\s+als|überzahl\p{L}*|differenz|restbetrag|rest|überschuss)\b[^.!?\n]{0,60}(?:\bzurück(?:überweis|zahl|schick|send|geb|buch)\p{L}*|\b(?:überweis|zahl|schick|send|buch)\p{L}*\s+(?:\p{L}+\s+){0,3}?zurück\b)`,
      String.raw`\bzurück(?:überweis|zahl|schick|send)\p{L}*\b[^.!?\n]{0,40}\b(?:differenz|restbetrag|rest|zu\s+viel|überschuss)\b`,
      // What was paid too much goes back: „den Überschuss bitte zurück“.
      String.raw`\b(?:überzahl\p{L}*|überschuss|zu\s+viel\s+(?:überwiesen|gezahlt|bezahlt|geschickt))\b[^.!?\n]{0,60}\bzurück\b`,
    ]),
  },
  {
    kind: 'prepayment',
    severity: 'warning',
    title: 'Geld vor der Übergabe',
    detail:
      'Geht es um Geld vor der Übergabe – Vorkasse, eine Anzahlung oder Gebühr zur Reservierung oder einen Bargeldtransfer: Die Polizei nennt Vorkasse als Anzeichen für Betrug und warnt davor, Geld per Bargeldtransfer zu schicken. Der ADAC rät, nicht in Vorleistung zu gehen und Geld nur gegen Übergabe zu zahlen. Üblich ist, dass Geld, Auto, Schlüssel und Papiere gleichzeitig den Besitzer wechseln.',
    sources: [SOURCES.suspicious, SOURCES.cheque, SOURCES.adac],
    pattern: rx([
      String.raw`\bvorkasse\b`,
      String.raw`\bvorauszahlung\b`,
      String.raw`\b(?:vorab|im\s+voraus|schon\s+(?:mal|jetzt|vorab))\s+(?:${TOKEN}\s+){0,3}?(?:überweis|zahl|bezahl)\p{L}*`,
      String.raw`\b(?:überweis|zahl|bezahl)\p{L}*\s+(?:(?!${NO}\b)\p{L}+\s+){0,2}?(?:vorab|im\s+voraus)\b`,
      String.raw`\banzahlung\s+(?:zur\s+reservierung|vorab|überweis\p{L}*)`,
      String.raw`\breservierungs(?:gebühr|geld|kosten|pauschale)\b`,
      String.raw`\b(?:western\s+union|moneygram|bargeldtransfer)\b`,
    ]),
  },
  {
    kind: 'voucher',
    severity: 'warning',
    title: 'Gutscheine oder Guthabenkarten',
    detail:
      'Geht es um Gutscheine, Guthabenkarten oder deren Codes: Die Verbraucherzentrale rät, nie Gutscheincodes zu verschicken. Ein Auto bezahlt man nicht mit Gutscheinen.',
    sources: [SOURCES.consumer],
    pattern: rx(
      String.raw`\b(?:gutschein\p{L}*|guthabenkart\p{L}*|geschenkkart\p{L}*|prepaid-?kart\p{L}*|paysafecard|gift\s?cards?)\b`,
    ),
  },
  {
    kind: 'escrow',
    severity: 'warning',
    title: 'Treuhanddienst',
    detail:
      'Die Nachricht nennt einen Treuhanddienst. Polizei und ADAC warnen vor angeblichen Treuhanddiensten: Betrüger nutzen dafür immer wieder gefälschte Firmen und Websites. KaufCheck nimmt bei einem Kauf nie Geld an und arbeitet mit keinem Treuhanddienst zusammen. Bezahlt wird bei der Übergabe.',
    sources: [SOURCES.suspicious, SOURCES.adac],
    // A bank's „Treuhandauftrag“ for paying off a financed car is no sign.
    pattern: rx(String.raw`\btreuh[aä]nd(?!auftrag)\p{L}*|\bescrow\b`),
  },
  {
    kind: 'forwarder',
    severity: 'warning',
    title: 'Spedition oder Transportdienst',
    detail:
      'Die Nachricht nennt eine Spedition oder einen Transportdienst. Die Polizei warnt vor Maschen, bei denen ein Auto an Dritte übergeben wird, bevor das Geld wirklich da ist. Kauf kein Auto ungesehen, und gib es erst heraus, wenn der Kaufpreis bar bezahlt oder auf deinem Konto gutgeschrieben ist.',
    sources: [SOURCES.thirdParty, SOURCES.suspicious],
    pattern: rx(
      String.raw`\b(?:speditions?\p{L}*|spediteur\p{L}*|transport(?:unternehmen|firma|dienst|service)\p{L}*|autotransport\p{L}*|überführungsdienst\p{L}*)\b`,
    ),
  },
  {
    ...NO_VIEWING,
    sources: [...NO_VIEWING.sources],
    pattern: rx([
      String.raw`\bungesehen\b`,
      String.raw`\b(?:besichtigung|probefahrt|anschauen|ansehen|angucken)\p{L}*\s+(?:\p{L}+\s+){0,3}?(?:nicht\s+möglich|geht\s+(?:leider\s+)?nicht)\b`,
    ]),
  },
  {
    ...NO_VIEWING,
    sources: [...NO_VIEWING.sources],
    pattern: rx(String.raw`\bohne\s+(?:vorherige\s+)?(?:besichtigung|probefahrt)\b`),
    conditional: true,
  },
  {
    kind: 'friendsFamily',
    severity: 'notice',
    title: 'PayPal „Freunde und Familie“',
    detail:
      'Die Verbraucherzentrale weist darauf hin: Diese Zahlart bietet keinen Käuferschutz. Bei einem Auto zahlt man am besten bei der Übergabe, bar oder per Überweisung, wenn Auto, Schlüssel und Papiere vor einem liegen.',
    sources: [SOURCES.consumer],
    pattern: rx(
      String.raw`\bfreunde\s*(?:und|&|\+)\s*familie\b|\bfriends\s*(?:and|&|\+)\s*family\b`,
    ),
  },
  {
    kind: 'documents',
    severity: 'notice',
    title: 'Fotos oder Kopien von Papieren',
    detail:
      'Geht es um Fotos, Scans oder Kopien von Fahrzeugpapieren oder einem Ausweis: Die Polizei rät, Fahrzeug- oder Ausweispapiere nicht zu kopieren oder zu scannen, um sie per E-Mail an Kaufinteressenten zu schicken. Schick sie auch nicht per Messenger; zeigt sie euch lieber bei der Besichtigung vor Ort.',
    sources: [SOURCES.documents],
    pattern: rx([
      String.raw`\b(?:kopie|foto|bild|scan|screenshot|aufnahme)\p{L}*\b[^.!?\n]{0,40}\b(?:fahrzeugbrief\p{L}*|fahrzeugschein\p{L}*|zulassungsbescheinigung\p{L}*|kfz-?brief\p{L}*|kfz-?schein\p{L}*|personalausweis\p{L}*|ausweis\p{L}*|reisepass\p{L}*|führerschein\p{L}*)`,
      String.raw`\b(?:fahrzeugbrief\p{L}*|fahrzeugschein\p{L}*|zulassungsbescheinigung\p{L}*|kfz-?brief\p{L}*|personalausweis\p{L}*|ausweis\p{L}*|reisepass\p{L}*|führerschein\p{L}*)\b[^.!?\n]{0,40}\b(?:abfotografier|fotografier|einscann|eingescann|scann|kopier)\p{L}*`,
    ]),
  },
  {
    kind: 'thirdParty',
    severity: 'notice',
    title: 'Jemand anderes holt das Auto ab',
    detail:
      'Soll eine andere Person das Auto abholen, kann das harmlos sein. Die Polizei beschreibt aber eine Masche, bei der das Auto an Dritte übergeben wird, bevor das Geld wirklich da ist. Gib Auto, Schlüssel und Papiere erst heraus, wenn der Kaufpreis bar bezahlt oder auf deinem Konto gutgeschrieben ist.',
    sources: [SOURCES.thirdParty],
    pattern: rx([
      String.raw`\b${PERSON}\b[^.!?\n]{0,40}\b(?:ab(?:hol|geholt)\p{L}*|holt\b[^.!?\n]{0,30}\bab\b|holen\b[^.!?\n]{0,30}\bab\b)`,
      // The verb first: „Am Samstag holt mein Fahrer das Auto ab.“
      // „Bei Abholung durch meinen Fahrer …“
      String.raw`\babholung\s+durch\s+(?:\p{L}+\s+)?${PERSON}\b`,
      // Not „holt mich mein Bruder ab“, „holen meinen Bruder ab“.
      String.raw`\bhol(?:t|en)\s+(?:(?!(?:mich|dich|uns|euch|meinen|deinen|seinen|ihren|unseren)\b)\p{L}+\s+){0,2}?${PERSON}\b[^.!?\n]{0,40}\bab\b`,
    ]),
  },
  {
    kind: 'abroad',
    severity: 'notice',
    title: 'Nach eigener Angabe im Ausland',
    detail:
      'Gibt jemand an, im Ausland oder dauerhaft unterwegs zu sein, ist das allein nicht ungewöhnlich. Bei der Masche mit dem überhöhten Scheck beschreibt die Polizei aber einen Käufer aus dem Ausland, der den Rest zurückhaben will. Trefft euch persönlich; bezahlt wird bei der Übergabe.',
    sources: [SOURCES.cheque],
    pattern: rx([
      String.raw`\b(?:bin|wohne|lebe|arbeite|sind|wohnen|leben|arbeiten)\b[^.!?\n]{0,30}\b(?:im\s+ausland|auf\s+montage|auf\s+see|außer\s+landes|auf\s+einer\s+bohrinsel)\b`,
      // Verb last: „Da ich beruflich im Ausland bin, …“
      String.raw`\b(?:im\s+ausland|auf\s+montage|auf\s+see|außer\s+landes)\s+(?:\p{L}+\s+){0,1}?(?:bin|sind|lebe|wohne|arbeite|leben|wohnen|arbeiten)\b`,
      String.raw`\b(?:soldat|stationiert)\p{L}*\s+(?:\p{L}+\s+){0,2}?im\s+ausland\b`,
    ]),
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

const ENDINGS = 'de|com|net|org|eu|info|shop|online|site|app|io|me|co|top|xyz|live|click|link|pay';
/** A web address, also without „https://“ and without a path: „paypal-sicherheit.com“. */
const LINK = rx(
  [
    String.raw`\b[hH][tT][tT][pP][sS]?:\/\/[^\s<>"'„“]+`,
    String.raw`\b[wW][wW][wW]\.[^\s<>"'„“]+`,
    // Not the end of an e-mail address („max@web.de“), and with the ending in small letters,
    // so that „top.Info“ after a missing space is no link – or all in capitals.
    String.raw`(?<![@\p{L}\p{N}._%+-])(?:[\p{L}\p{N}][\p{L}\p{N}-]*\.)+(?:${ENDINGS})\b(?:\/[^\s<>"'„“]*)?`,
    String.raw`(?<![@\p{L}\p{N}._%+-])(?:[\p{L}\p{N}][\p{L}\p{N}-]*\.)+(?:${ENDINGS.toUpperCase()})\b(?:\/[^\s<>"'„“]*)?`,
  ],
  'gu',
);
const MONEY_WORD = rx(MONEY);
const ACTION_WORD = rx(ACTION);

const NEGATION = String.raw`(?:kein\p{L}*|nicht|nie|niemals|keinesfalls|ohne|auf\s+keinen\s+fall)`;
const FILLER = String.raw`(?:per|mit|über|via|als|auf|an|um|einen?|einem|einer|den|die|das|der|dem|im|zur|zum|bitte|gern|so|wie)`;
/**
 * A word that says no right before a match, in the same clause: „bitte keine Vorkasse“,
 * „nicht per Scheck“, „nie auf einen Link“.
 */
const NEGATED_BEFORE = rx(String.raw`\b(${NEGATION})(?:\s+${FILLER}){0,2}\s*[„"]?$`);
/** A second negation; „kein Problem“ says yes. */
const OTHER_NEGATION = rx(
  String.raw`\b(?:nicht|nichts|nie|niemals|kein\p{L}*)\b(?!\s+(?:problem|sorge|thema|stress)\b)`,
);
/** Or right after it: „Vorkasse ist ausgeschlossen“, „Scheck? Nein.“, „Klick nie auf …“ */
const NEGATED_AFTER = rx([
  String.raw`^[\s\-–?:!]*(?:(?:ist|sind|wird|werden|kommt|kommen)\s+)?(?:\p{L}+\s+){0,2}?(?:ausgeschlossen|nicht\s+(?:möglich|nötig|notwendig|erforderlich|gewünscht|akzeptiert|in\s+frage)|nein\b|lehne\p{L}*|kommt\s+nicht\s+in\s+frage)`,
  String.raw`^\s+(?:nie|niemals|keinesfalls)\b`,
  String.raw`^\s+nicht\s+(?:auf|drauf|darauf)\b`,
]);

/** „kein Auto ohne Probefahrt“, „Kein Kauf ohne Besichtigung“ */
const PURCHASE_REFUSED_BEFORE = rx(
  String.raw`\bkein\p{L}*\s+(?:kauf|verkauf|auto|wagen|fahrzeug)\p{L}*\s+$`,
);
/** „Ohne Probefahrt kaufe ich nicht“, „… werde ich das Auto nicht kaufen“, „… geht nichts“ */
// The negation ends the clause: not „nehmen, da ich nicht kommen kann“.
const REFUSAL = rx(
  String.raw`\b(?:nicht|nichts|nie|niemals)(?:\s+(?:kaufen|nehmen|holen|wollen|möchte|möchten|in\s+frage)){0,2}\s*$`,
);
const PURCHASE = rx(String.raw`\b(?:kauf|nehm|nimm|hol|geht|läuft|mach)\p{L}*`);
const NO_CAR = rx(String.raw`\bkein\p{L}*\s+(?:auto|wagen|fahrzeug)\b`);
function purchaseRefusedAfter(clause: string): boolean {
  return NO_CAR.test(clause) || (REFUSAL.test(clause) && PURCHASE.test(clause));
}

/** Whether a sentence ends at a character: not at the dot of „8.500“. */
function endsAt(text: string, at: number): boolean {
  const char = text[at] ?? '';
  if (char === '.') return !(/\d/.test(text[at - 1] ?? '') && /\d/.test(text[at + 1] ?? ''));
  return char === '!' || char === '?' || char === '\n';
}

/** Start and end of the sentence around a match. */
function sentenceBounds(text: string, index: number, length: number): [number, number] {
  let start = index;
  while (start > 0 && !endsAt(text, start - 1)) start -= 1;
  let end = index + length;
  while (end < text.length && !endsAt(text, end)) end += 1;
  return [start, Math.min(text.length, end + 1)];
}

function quoteOf(text: string, index: number, length: number): string {
  const sentence = text.slice(...sentenceBounds(text, index, length)).trim();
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

/** Where the `count` sentences before the one starting at `start` begin. */
function contextStart(text: string, start: number, count: number): number {
  let at = start;
  for (let found = 0, step = 0; found < count && at > 0 && step < 12; step += 1) {
    const before = sentenceBounds(text, at - 1, 0)[0];
    if (/\p{L}/u.test(text.slice(before, at))) found += 1;
    at = before;
  }
  return at;
}

/** The clause around a match: from the comma before it to the comma after it. */
function clauseAround(text: string, index: number, end: number): string {
  const before =
    text
      .slice(Math.max(0, index - 200), index)
      .split(/[.!?\n,;:]/)
      .at(-1) ?? '';
  const after = text.slice(end, end + 200).split(/[.!?\n,;]/)[0] ?? '';
  return before + text.slice(index, end) + after;
}

function firstSign(rule: Rule, text: string): { index: number; length: number } | null {
  // The last sentence looked at, and whether it has what the rule needs: matches come in
  // order, and a sentence can hold many.
  let last = { start: -1, stop: -1, fits: false };
  for (const match of text.matchAll(new RegExp(rule.pattern.source, `${rule.pattern.flags}g`))) {
    const sign = { index: match.index, length: match[0].length };
    const end = sign.index + sign.length;
    if (rule.sentence) {
      if (sign.index < last.start || sign.index >= last.stop) {
        const [start, stop] = sentenceBounds(text, sign.index, sign.length);
        last = { start, stop, fits: rule.sentence.test(text.slice(start, stop)) };
      }
      if (!last.fits) continue;
    }
    if (rule.honest) {
      const [start, stop] = sentenceBounds(text, sign.index, sign.length);
      const context = text.slice(contextStart(text, start, 2), stop);
      if (rule.honest(match[0], clauseAround(text, sign.index, end), context)) continue;
    }
    const before = clauseBefore(text, sign.index);
    if (
      rule.conditional &&
      (PURCHASE_REFUSED_BEFORE.test(before) || purchaseRefusedAfter(clauseAfter(text, end)))
    )
      continue;
    const negation = NEGATED_BEFORE.exec(before);
    if (negation) {
      // „Ohne Vorkasse geht es nicht“, „nicht ohne Vorkasse“: two negations make a demand.
      const demand =
        negation[1]?.toLowerCase() === 'ohne' &&
        (OTHER_NEGATION.test(before.slice(0, negation.index)) ||
          OTHER_NEGATION.test(clauseAfter(text, end)));
      if (demand) return sign;
      continue;
    }
    if (NEGATED_AFTER.test(clauseAfter(text, end))) continue;
    return sign;
  }
  return null;
}

interface Sentence {
  start: number;
  stop: number;
  text: string;
}

/**
 * The sentences of a message with its links blanked out, so that the dots of a web address
 * end no sentence and the words in it count for nothing.
 */
function sentencesOf(text: string, links: readonly RegExpMatchArray[]): Sentence[] {
  const chars = text.split('');
  for (const link of links) chars.fill('#', link.index, (link.index ?? 0) + link[0].length);
  // A sum such as „8.500“ ends no sentence.
  chars.forEach((char, at) => {
    if (char === '.' && !endsAt(text, at)) chars[at] = ',';
  });
  return [...chars.join('').matchAll(/[^.!?\n]+/g)]
    .filter((match) => /[\p{L}#]/u.test(match[0]))
    .map((match) => ({ start: match.index, stop: match.index + match[0].length, text: match[0] }));
}

/**
 * Whether a link is for receiving or confirming money – the payment link trick:
 * - its own sentence says so („Klick hier, um das Geld zu empfangen: …“);
 * - or it asks to confirm, and one of the two sentences before it names the money („Ich habe
 *   bezahlt. Bitte bestätige den Erhalt unter: …“);
 * - or it stands nearly alone, and the sentences around it say so.
 * „Den Erhalt des Geldes bestätige ich im Vertrag“ is the honest receipt and no request.
 */
const DASS_OB = rx(String.raw`\b(?:dass|ob)\b`);
const RECEIPT = rx(String.raw`\b(?:erhalt|empfang|eingang)\b`);
/** Words that leave a request bare: „Hier ist dein Link zum Bestätigen“. */
const FILLERS = new Set(
  (
    'bitte hier kurz noch nur einfach jetzt gleich schnell mal dort da unter über per um zu zum ' +
    'den die das dem der es sie ihn du ihr dich dir dein deine deinen ihre ihren musst müsst ' +
    'kannst könnt sollst ist sind hast link links klick klicke klicken folgende folgendem ' +
    'folgenden diese diesem diesen dieser auf mit dann bei in im und ein eine einen'
  ).split(' '),
);
/**
 * A sentence that asks to confirm, release or receive the money: it names the money or its
 * receipt, or nothing at all („bitte bestätigen“). Not „Kannst du den Termin bestätigen?“, nor
 * „Kannst du bestätigen, dass es unfallfrei ist?“.
 */
function asksForMoney(sentence: string): boolean {
  if (!ACTION_WORD.test(sentence) || DASS_OB.test(sentence)) return false;
  if (RECEIPT.test(sentence) || MONEY_WORD.test(sentence)) return true;
  return (sentence.match(/\p{L}+/gu) ?? []).every(
    (word) => ACTION_WORD.test(word) || FILLERS.has(word.toLowerCase()),
  );
}

function isForMoney(sentences: readonly Sentence[], index: number): boolean {
  const at = sentences.findIndex((sentence) => index >= sentence.start && index < sentence.stop);
  const own = sentences[at];
  if (!own) return false;
  if (MONEY_ACTION.test(own.text)) return true;
  const before = sentences
    .slice(Math.max(0, at - 2), at)
    .map((sentence) => sentence.text)
    .join(' ');
  if (asksForMoney(own.text) && MONEY_WORD.test(before)) return true;
  if ((own.text.match(/\p{L}+/gu)?.length ?? 0) > 3) return false;
  const around = [sentences[at - 2], sentences[at - 1], own, sentences[at + 1]].map(
    (sentence) => sentence?.text ?? '',
  );
  return MONEY_WORD.test(around.join(' ')) && around.some(asksForMoney);
}

function hostOf(link: string): string {
  try {
    return new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`).host.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * The signs in a message, each kind at most once, warnings first. `ownHost` is the host of
 * KaufCheck itself (e.g. „kaufcheck-app.de“): links to it are no sign.
 */
export function checkSaleMessage(message: string, ownHost?: string): MessageSignal[] {
  const text = message.slice(0, MESSAGE_CHECK_LIMIT);
  const found: MessageSignal[] = [];
  for (const rule of RULES) {
    if (found.some((signal) => signal.kind === rule.kind)) continue;
    const sign = firstSign(rule, text);
    const { pattern: _pattern, sentence: _sentence, ...shown } = rule;
    if (sign) found.push({ ...shown, quote: quoteOf(text, sign.index, sign.length) });
  }

  const own = ownHost?.toLowerCase();
  const links = [...text.matchAll(LINK)];
  const foreign = links.filter((match) => {
    const host = hostOf(match[0]);
    return !own || (host !== own && !host.endsWith(`.${own}`));
  });
  if (foreign.length > 0 && !found.some((signal) => signal.kind === 'paymentLink')) {
    const sentences = sentencesOf(text, links);
    const forMoney = foreign.find((match) => isForMoney(sentences, match.index));
    // A bare site name („auf mobile.de gesehen“) is no link to warn of, unless it is for money.
    const link =
      forMoney ??
      foreign.find((match) => /^(?:https?:\/\/|www\.)/i.test(match[0]) || match[0].includes('/'));
    if (link) {
      const quote = quoteOf(text, link.index, link[0].length);
      found.push(
        forMoney
          ? { ...PAYMENT_LINK, sources: [...PAYMENT_LINK.sources], quote }
          : { ...LINK_RULE, quote },
      );
    }
  }

  // Next to a payment link, being told to confirm the money says nothing new.
  const shown = found.some((signal) => signal.kind === 'paymentLink')
    ? found.filter((signal) => signal.kind !== 'confirmPayment')
    : found;
  const kinds = [...RULES.map((rule) => rule.kind), 'link'];
  const order = (signal: MessageSignal) =>
    (signal.severity === 'warning' ? 0 : 100) + kinds.indexOf(signal.kind);
  return shown.sort((a, b) => order(a) - order(b));
}
