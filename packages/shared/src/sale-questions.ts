/**
 * Questions about the car in a shared private sale: the buyer picks them from a fixed list,
 * the seller answers each with Ja, Nein or Weiß nicht and a short note. A fixed list, not a
 * chat: nothing to moderate, and every question can be answered with yes or no. The
 * reasons are in DECISIONS.md.
 *
 * What the contract already asks (accidents, commercial use, import, engine, recalls, known
 * defects, documents, keys) is not asked again here.
 */

export const SALE_QUESTIONS = [
  'service',
  'timingBelt',
  'warningLights',
  'rust',
  'modifications',
  'smoking',
  'pets',
  'airCon',
  'secondWheels',
  'batteryReport',
  'testDrive',
  'inspection',
] as const;
export type SaleQuestion = (typeof SALE_QUESTIONS)[number];

/** The seller's answer; empty = not answered yet. */
export type SaleReplyAnswer = '' | 'yes' | 'no' | 'unknown';
export const SALE_REPLY_ANSWERS = ['yes', 'no', 'unknown'] as const;

export const SALE_REPLY_LABELS: Record<Exclude<SaleReplyAnswer, ''>, string> = {
  yes: 'Ja',
  no: 'Nein',
  unknown: 'Weiß nicht',
};

// A type, not an interface: it is stored as JSON as it is.
export type SaleReply = {
  answer: SaleReplyAnswer;
  note: string;
};

/** A note stays short: it explains an answer, it is no letter. */
export const SALE_NOTE_LIMITS = { chars: 300, lines: 5 } as const;

/**
 * Each question in a word and in full, in the contract's neutral wording (both sides read it),
 * and what the seller's note could say. Where a „Nein“ could reach beyond what the seller can
 * know, the question asks for the seller's ownership or knowledge, as the contract does.
 */
export const SALE_QUESTION_TEXTS: Record<
  SaleQuestion,
  { short: string; text: string; hint: string }
> = {
  service: {
    short: 'Wartung',
    text: 'Wurde das Auto in der Besitzzeit des Verkäufers nach den Vorgaben des Herstellers gewartet?',
    hint: 'Wann war die letzte Inspektion, und wo?',
  },
  timingBelt: {
    short: 'Zahnriemen',
    text: 'Falls der Motor einen Zahnriemen hat: Wurde er nach Wissen des Verkäufers schon gewechselt?',
    hint: 'Wann und bei welchem Kilometerstand? Gibt es eine Rechnung?',
  },
  warningLights: {
    short: 'Warnleuchten',
    text: 'Leuchtet zurzeit eine Warnleuchte im Cockpit, zum Beispiel die Motorkontrollleuchte?',
    hint: 'Welche?',
  },
  rust: {
    short: 'Rost',
    text: 'Ist dem Verkäufer Rost an Karosserie oder Unterboden bekannt?',
    hint: 'Wo, und wie stark?',
  },
  modifications: {
    short: 'Umbauten',
    text: 'Wurde das Auto nach Wissen des Verkäufers technisch verändert, zum Beispiel an Fahrwerk, Rädern, Auspuff oder Motorleistung?',
    hint: 'Was wurde verändert, und ist es in den Papieren eingetragen?',
  },
  smoking: {
    short: 'Rauchen',
    text: 'Wurde in der Besitzzeit des Verkäufers im Auto geraucht?',
    hint: 'Gelegentlich oder regelmäßig?',
  },
  pets: {
    short: 'Tiere',
    text: 'Wurden in der Besitzzeit des Verkäufers Tiere im Auto mitgenommen?',
    hint: 'Welche, und wo im Auto?',
  },
  airCon: {
    short: 'Klimaanlage',
    text: 'Falls eine Klimaanlage eingebaut ist: Funktioniert sie?',
    hint: 'Wann wurde sie zuletzt gewartet?',
  },
  secondWheels: {
    short: 'Zweiter Radsatz',
    text: 'Gehört ein zweiter Satz Räder oder Reifen dazu?',
    hint: 'Sommer, Winter oder Ganzjahr, und wie alt?',
  },
  batteryReport: {
    short: 'Batteriebericht',
    text: 'Nur bei Elektroautos und Plug-in-Hybriden: Gibt es einen Bericht zum Zustand der Antriebsbatterie?',
    hint: 'Von wann, und mit welchem Ergebnis?',
  },
  testDrive: {
    short: 'Probefahrt',
    text: 'Ist eine Probefahrt möglich?',
    hint: 'Was soll der Käufer dafür mitbringen?',
  },
  inspection: {
    short: 'Durchsicht vor dem Kauf',
    text: 'Darf der Käufer das Auto vor dem Kauf in einer Werkstatt oder bei einer Prüfstelle durchsehen lassen?',
    hint: 'Wo und wann würde es passen?',
  },
};

export const EMPTY_SALE_REPLY: SaleReply = { answer: '', note: '' };
