import { describe, expect, it } from 'vitest';
import {
  checkSaleMessage,
  MESSAGE_CHECK_LIMIT,
  type MessageSignalKind,
} from './sale-message-check';

const kinds = (message: string, ownHost?: string): MessageSignalKind[] =>
  checkSaleMessage(message, ownHost).map((signal) => signal.kind);

describe('the message check of a private sale', () => {
  it.each<[string, MessageSignalKind]>([
    ['Hallo, ich habe die Zahlung über Sicher bezahlen gestartet.', 'paymentLink'],
    ['Bitte klicke auf den Link, um das Geld zu empfangen.', 'paymentLink'],
    ['Die Zahlung ist fehlgeschlagen, deine Daten waren falsch.', 'paymentLink'],
    ['Ich schicke dir einen QR-Code als Zahlungsbestätigung.', 'qrCode'],
    ['Du bekommst gleich eine SMS, schick mir bitte den Code.', 'code'],
    ['Nenn mir kurz die TAN, dann ist alles erledigt.', 'code'],
    ['Für die Gutschrift brauche ich deine Kreditkartennummer und die Prüfnummer.', 'cardData'],
    ['Ich zahle per Bankscheck, das ist am sichersten.', 'cheque'],
    [
      'Ich überweise 9.000 €, die Differenz schickst du bitte zurück an meinen Spediteur.',
      'refund',
    ],
    ['Bitte zahlen Sie vorab 500 € als Reservierung.', 'prepayment'],
    ['Bezahlung per Vorkasse, dann schicke ich die Papiere.', 'prepayment'],
    ['Ich nehme auch Amazon-Gutscheine.', 'voucher'],
    ['Wir wickeln das über einen Treuhandservice ab.', 'escrow'],
    ['Eine Spedition holt das Auto nächste Woche ab.', 'forwarder'],
    ['Eine Besichtigung ist leider nicht möglich.', 'noViewing'],
    ['Ich würde es auch ungesehen nehmen.', 'noViewing'],
    ['Zahlung über PayPal Freunde & Familie?', 'friendsFamily'],
    ['Kannst du mir ein Foto vom Fahrzeugbrief schicken?', 'documents'],
    ['Schick mir bitte den Ausweis eingescannt.', 'documents'],
    ['Mein Fahrer holt das Auto am Samstag ab.', 'thirdParty'],
    ['Ich arbeite zurzeit auf Montage in Norwegen.', 'abroad'],
  ])('names „%s“ as %s', (message, kind) => {
    expect(kinds(message)).toContain(kind);
  });

  it.each([
    'Hallo, ist das Auto noch zu haben? Ich würde es mir gern am Samstag ansehen.',
    'Bezahlung bar bei Übergabe, gern in meiner Bankfiliale.',
    'Das Auto ist scheckheftgepflegt, alle Rechnungen sind da.',
    'Keine Vorkasse, kein Treuhandservice, keine Spedition.',
    'Vorkasse ist ausgeschlossen.',
    'Scheck? Nein, nur bar.',
    'Vorab: Ich zahle bar bei der Übergabe.',
    'Probefahrt ist natürlich möglich, Besichtigung jederzeit.',
    'Mit freundlichen Grüßen, ich hole das Auto am Samstag ab.',
    'Den Kaufpreis überweise ich per Echtzeitüberweisung bei der Übergabe.',
    'Gib niemals den Code aus einer SMS weiter.',
    'Ich zahle nicht vorab, sondern bei der Übergabe.',
  ])('finds nothing in „%s“', (message) => {
    expect(kinds(message)).toEqual([]);
  });

  it('tells a link of KaufCheck from others, and a payment link from a plain one', () => {
    expect(
      kinds('Hier ist der Link: https://kaufcheck-app.de/kauf/einladung#abc', 'kaufcheck-app.de'),
    ).toEqual([]);
    expect(
      kinds('Hier ist das Inserat: https://www.example.de/auto/123', 'kaufcheck-app.de'),
    ).toEqual(['link']);
    // A link in a message about receiving money, even with the words elsewhere.
    expect(
      kinds(
        'Das Geld ist da, du musst es nur noch bestätigen. kleinanzeigen-zahlung.shop/x7',
        'kaufcheck-app.de',
      ),
    ).toEqual(['paymentLink']);
  });

  it('orders warnings first, names each sign once and quotes its sentence', () => {
    const signals = checkSaleMessage(
      'Ich bin auf Montage im Ausland. Mein Spediteur holt das Auto ab. Bitte Vorkasse. Noch mal: Vorkasse!',
    );
    expect(signals.map((signal) => signal.kind)).toEqual(['prepayment', 'forwarder', 'abroad']);
    expect(signals[0]?.quote).toBe('Bitte Vorkasse.');
    expect(signals.every((signal) => signal.sources.length > 0)).toBe(true);
    expect(signals.find((signal) => signal.kind === 'abroad')?.severity).toBe('notice');
  });

  it('does not take a QR code for a code from a text message', () => {
    expect(kinds('Scann den QR-Code, dann bekommst du das Geld.')).toEqual(['qrCode']);
  });

  it('checks only the start of a very long message', () => {
    expect(kinds(`${'a'.repeat(MESSAGE_CHECK_LIMIT)} Vorkasse`)).toEqual([]);
  });
});
