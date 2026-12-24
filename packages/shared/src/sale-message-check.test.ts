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
    ['Da ich beruflich im Ausland bin, kann ich nicht kommen.', 'abroad'],
    // Words that start with an umlaut, which `\b` alone does not see.
    ['Die Überweisung ist fehlgeschlagen, bitte nutze den Link.', 'paymentLink'],
    ['Überweisen Sie bitte vorab 500 Euro.', 'prepayment'],
    ['Ich habe versehentlich überzahlt, den Überschuss bitte zurück.', 'refund'],
    ['Der überzahlte Betrag geht zurück an mich.', 'refund'],
    ['Ein Überführungsdienst holt das Auto ab.', 'forwarder'],
    // Two negations make a demand.
    ['Ohne Vorkasse geht es leider nicht.', 'prepayment'],
    ['Leider geht es nicht ohne Vorkasse.', 'prepayment'],
    ['Ohne Vorkasse ist ein Verkauf nicht möglich.', 'prepayment'],
    ['Ich habe keine Zeit, also bitte Vorkasse.', 'prepayment'],
    ['Ich habe keine Zeit also bitte Vorkasse.', 'prepayment'],
    ['Bitte vorab 1.500 € überweisen.', 'prepayment'],
    ['Klick auf den Link und bestätige die Zahlung.', 'paymentLink'],
    ['Geh auf paypal-sicherheit.com und bestätige die Zahlung.', 'paymentLink'],
    ['Schick mir deine Online-Banking-Zugangsdaten.', 'cardData'],
    ['Ich verkaufe nur ohne Besichtigung.', 'noViewing'],
    ['Abholung ohne Vorkasse kein Problem? Nein, nur mit Vorkasse.', 'prepayment'],
    ['Ich habe dir die Zahlungsbestätigung per Link geschickt, bitte klick drauf.', 'paymentLink'],
    [
      'Bestätige hier den Empfang des Geldes:\nhttps://kleinanzeigen-zahlung.shop/x7',
      'paymentLink',
    ],
    [
      'Das Geld wartet auf dich. https://kleinanzeigen-zahlung.shop/x7 Einfach bestätigen.',
      'paymentLink',
    ],
    ['Geh auf PAYPAL-SICHER.COM und bestätige die Zahlung.', 'paymentLink'],
    ['Ich kann nicht kommen und kaufe ohne Besichtigung.', 'noViewing'],
    ['Ich kaufe ohne Probefahrt, weil ich keine Zeit habe.', 'noViewing'],
    ['Ich kaufe ohne Probefahrt weil ich keine Zeit habe.', 'noViewing'],
    ['Ich nehme es ohne Besichtigung, keine Sorge.', 'noViewing'],
    // The payment link trick as it is written, with a link that names no money.
    ['Das Geld ist da, bitte bestätigen.\nhttps://kl-sicher.shop/x7', 'paymentLink'],
    ['Das Geld ist da, bitte bestätigen.\n\nhttps://kl-sicher.shop/x7', 'paymentLink'],
    ['https://kl-sicher.shop/x7\n\nDas Geld ist da, bitte bestätigen.', 'paymentLink'],
    [
      'Hallo, ich habe den Betrag über Kleinanzeigen bezahlt. Bitte bestätige den Erhalt unter: https://kl-sicher.shop/x7',
      'paymentLink',
    ],
    [
      'Ich habe bezahlt. Bitte bestätige den Erhalt unter folgendem Link: https://kl-sicher.shop/x7',
      'paymentLink',
    ],
    [
      'Ihre Zahlung ist eingegangen. Bitte bestätigen Sie den Empfang:\nhttps://kl-sicher.shop/x7',
      'paymentLink',
    ],
    [
      'Ich habe den Kaufpreis überwiesen. Hier ist dein Link zum Bestätigen: https://kl-sicher.shop/x7',
      'paymentLink',
    ],
    ['Geh auf PayPal-Sicher.COM und bestätige die Zahlung.', 'paymentLink'],
    // Separable verbs with „zu“.
    ['Klicke auf den Link, um die Zahlung freizugeben.', 'paymentLink'],
    ['Um das Geld abzurufen, öffne diesen Link: https://kl-sicher.shop/x7', 'paymentLink'],
    ['Die Zahlung ist da. Um sie freizuschalten: https://kl-sicher.shop/x7', 'paymentLink'],
    ['Ich würde das Auto auch ohne Besichtigung nehmen da ich nicht kommen kann.', 'noViewing'],
    // Told to confirm the money, the link coming elsewhere.
    [
      'Ich habe über Kleinanzeigen bezahlt. Du musst die Zahlung nur noch bestätigen, schau in deine E-Mails.',
      'confirmPayment',
    ],
    ['Das Geld ist schon unterwegs, du musst es nur noch in der App freigeben.', 'confirmPayment'],
    [
      'Ich habe dir das Geld geschickt, du musst es nur noch annehmen: https://kl-sicher.shop/x7',
      'paymentLink',
    ],
    ['Die Zahlung muss noch von dir freigegeben werden: https://kl-sicher.shop/x7', 'paymentLink'],
    [
      'Ich habe bezahlt. Bitte bestätige per E-Mail den Erhalt: https://kl-sicher.shop/x7',
      'paymentLink',
    ],
    // Formal, or told to do it right away.
    [
      'Ich habe über Kleinanzeigen bezahlt. Sie müssen die Zahlung nur noch bestätigen.',
      'confirmPayment',
    ],
    [
      'Sie müssen den Betrag nur noch freigeben, Sie haben eine E-Mail von Kleinanzeigen bekommen.',
      'confirmPayment',
    ],
    ['Bitte bestätigen Sie die Zahlung in der E-Mail von Kleinanzeigen.', 'confirmPayment'],
    ['Bestätige einfach die Zahlung in der Mail, dann ist das Geld bei dir.', 'confirmPayment'],
    [
      'Sie müssen die Zahlung nur noch bestätigen, dann können wir die Übergabe machen.',
      'confirmPayment',
    ],
    [
      'Du musst das Geld nur noch in der App freigeben, dann holt mein Fahrer das Auto zur Übergabe ab.',
      'confirmPayment',
    ],
    ['Scanne den Barcode in der App und bestätige die Zahlung.', 'confirmPayment'],
    // Something else in another clause hides nothing.
    ...[
      'Schick mir deine E-Mail-Adresse, dann musst du die Zahlung nur noch bestätigen.',
      'Gib mir deine E-Mail, dann bekommst du eine Mail von Kleinanzeigen und musst die Zahlung nur noch bestätigen.',
      'Bei mir wurde das Geld schon abgebucht, du musst die Zahlung nur noch bestätigen.',
      'Bei mir steht die Zahlung schon als erledigt, bitte bestätige die Zahlung in der Mail von Kleinanzeigen.',
      'Lass uns das über Kleinanzeigen machen, du musst die Zahlung dann nur noch bestätigen.',
      'Das Geld ist von mir schon unterwegs, du musst es nur noch bestätigen.',
      'Du musst die Zahlung bestätigen und mir dann Bescheid geben.',
      'Du musst die Zahlung nur noch bestätigen und uns die Papiere schicken.',
      'Sie müssen die Zahlung nur noch bestätigen, dann schicke ich Ihnen den Kaufvertrag.',
      'Du musst die Zahlung nur noch in der App bestätigen, den Kaufvertrag schicke ich dir per Post.',
      'Bestätige die Zahlung über die Mail von Kleinanzeigen, den Vertrag bekommst du dann vom Fahrer.',
      'Sie müssen die Zahlung nur noch bestätigen, dann sehen wir uns bei der Übergabe.',
      'Du musst die Zahlung nur noch bestätigen, dann sehen wir uns vor Ort.',
      'Bestätige die Zahlung in der App, dann bekommst du eine Quittung per Mail.',
      // Approving a payment request in the banking app to receive money.
      'Du musst die Zahlung nur noch in deiner Banking-App bestätigen, damit das Geld bei dir ankommt.',
      'Sie müssen den Betrag nur noch im Online-Banking freigeben, um das Geld zu erhalten.',
      'Bestätige die Zahlung in deiner Banking-App, dann bekommst du das Geld.',
      'Das Geld ist unterwegs, du musst es nur noch in deinem Onlinebanking freigeben.',
      'Ich habe dir eine Zahlungsanforderung geschickt, du musst die Zahlung nur noch im Online-Banking bestätigen, dann ist das Geld bei dir.',
      // Polite.
      'Sie müssten nur noch die Zahlung bestätigen.',
      'Sie müssten lediglich die Zahlung in der E-Mail von Kleinanzeigen bestätigen.',
      'Du müsstest das Geld nur noch in der App freigeben.',
      'Du brauchst die Zahlung nur noch zu bestätigen.',
      // The money said to come in the sentence before; accepting in the banking app.
      'Ich habe dir das Geld über Wero geschickt. Du musst die Zahlung nur noch in deiner Banking-App bestätigen.',
      'Das Geld ist unterwegs. Sie müssen die Zahlung nur noch in Ihrem Online-Banking freigeben.',
      'Ich habe den Kaufpreis überwiesen. Bestätige die Zahlung bitte in deiner Banking-App.',
      'Sie müssen das Geld nur noch in Ihrer Banking-App annehmen.',
      'Bitte nimm das Geld in deiner Banking-App an.',
      // „über den Link in der E-Mail“ is a long way to „frei“.
      'Bitte gib das Geld über den Link in der E-Mail frei.',
      'Nimm das Geld bitte über den Link in der Mail an.',
      'Bitte nehmen Sie die Zahlung über den Link in der SMS an.',
      'Bitte geben Sie die Zahlung über den Link in der E-Mail von Kleinanzeigen frei.',
      // No comma, the price in the app.
      'Schick mir deine E-Mail dann musst du die Zahlung nur noch bestätigen.',
      'Bei mir ist das Geld schon abgebucht und du musst die Zahlung nur noch bestätigen.',
      'Sie müssen den Kaufpreis nur noch in der Kleinanzeigen-App bestätigen.',
      // The banking app, however the money is announced.
      'Ich habe bezahlt. Sie müssen die Zahlung nur noch in Ihrem Online-Banking freigeben, dann wird sie Ihnen gutgeschrieben.',
      'Ich habe dir 8.500 € per Wero geschickt, du musst die Zahlung nur noch in deiner Banking-App bestätigen.',
      'Hab es dir eben überwiesen. Bestätige die Zahlung bitte in deiner Banking-App.',
      'Sie müssen die Zahlung nur noch in Ihrem Online-Banking bestätigen. Danach wird Ihnen das Geld gutgeschrieben.',
      // A statement with „?“, „von mir“.
      'Musst nur noch die Zahlung bestätigen, ok?',
      'Hab dir das Geld geschickt. Musst nur noch kurz die Zahlung bestätigen, okay?',
      'Du musst die Zahlung von mir nur noch in der App bestätigen.',
      'Sie müssen die Zahlung bei uns nur noch bestätigen.',
      // Two verbs.
      'Du musst die Zahlung nur noch öffnen und bestätigen.',
      'Sie müssen die Zahlung nur noch ansehen und freigeben, dann ist das Geld bei Ihnen.',
      'Das Geld ist unterwegs, du musst es nur noch öffnen und annehmen.',
      'Du musst die Zahlung nur noch in der App öffnen und bestätigen.',
      // The handover, but confirmed in an app; urgency.
      'Bei Abholung durch meinen Fahrer müssen Sie nur noch die Zahlung in der App bestätigen.',
      'Bei Abholung musst du nur noch das Geld in deiner Banking-App annehmen.',
      'Bei der Übergabe musst du die Zahlung nur noch in der Kleinanzeigen-App bestätigen.',
      'Sie müssen die Zahlung wenn möglich noch heute bestätigen.',
      'Du musst die Zahlung sobald wie möglich bestätigen.',
      'Du musst die Zahlung nur noch öffnen und dann bestätigen.',
      'Sie müssen die Zahlung nur noch prüfen und anschließend freigeben.',
      'Du musst die Zahlung nur noch anklicken und kurz bestätigen.',
      'Bei der Übergabe musst du die Zahlung nur noch mit der Kleinanzeigen-App bestätigen.',
      'Bei Abholung musst du die Zahlung nur noch per App bestätigen.',
      'Bei Abholung musst du das Geld nur noch per PayPal annehmen.',
    ].map((message): [string, MessageSignalKind] => [message, 'confirmPayment']),
    [
      'Bei Abholung durch meinen Fahrer müssen Sie nur noch die Zahlung in der App bestätigen.',
      'thirdParty',
    ],
    ['Am Samstag holt mein Fahrer das Auto ab.', 'thirdParty'],
    ['Dann holt mein Bruder das Auto ab.', 'thirdParty'],
    [
      'Du musst das Geld nur noch in der App freigeben, dann holt mein Fahrer das Auto zur Übergabe ab.',
      'thirdParty',
    ],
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
    // Ordinary messages that once looked like signs.
    'Hier meine Bankdaten für die Überweisung: Max Muster, IBAN DE00 0000 0000 0000 0000 00.',
    'Kannst du mir deine Kontodaten schicken? Ich überweise dann wie vereinbart.',
    'Wie können wir sicher bezahlen? Bar bei Übergabe ist mir am liebsten.',
    'Lass uns sicher bezahlen: bar bei der Übergabe.',
    'Bitte bestätige kurz den Termin über den Link im Kalender.',
    'Hier der Link zur Anzeige, deine Nachricht habe ich erhalten.',
    'Den Rest zahle ich bei der Übergabe, die Anzahlung bekommst du zurück.',
    'Ich hatte mehr als einen Interessenten, ich melde mich morgen zurück.',
    'Den Rest besprechen wir am Telefon, ich rufe zurück.',
    'Danke im Voraus für die Antwort. Zahlung natürlich bar bei Übergabe.',
    'Ich rufe vorab noch an. Zahlung dann bar bei Übergabe.',
    'Ich rufe vorab noch an und zahle dann bar bei der Übergabe.',
    'Innenausstattung Leder in Tan, sehr gepflegt.',
    'Für das Radio gibt es einen Code, der steht im Serviceheft.',
    'Den Code fürs Radio bekommst du bei der Übergabe.',
    'Bezahlt wird mit einem bestätigten Bundesbank-Scheck.',
    'Bitte keine Vorkasse und auf keinen Fall Western Union.',
    'Ich zahle nicht per Scheck.',
    'Klick nie auf einen Link, um Geld zu empfangen.',
    'Ich kaufe kein Auto ohne Probefahrt.',
    'Kein Kauf ohne Besichtigung, bitte.',
    'Ohne Probefahrt kaufe ich nicht.',
    'Hallo, ich habe Ihre Anzeige auf mobile.de gesehen. Ist das Auto noch zu haben?',
    'Meine E-Mail ist max.mustermann@gmx.de, schreib mir gern.',
    'Schick mir den Vertrag an max@web.de, die Zahlung bestätige ich dann bei der Übergabe.',
    'Zustand top.Info zur Ausstattung folgt morgen.',
    'Ohne Besichtigung kaufe ich kein Auto.',
    'Ohne Probefahrt werde ich das Auto nicht kaufen.',
    'Ohne Besichtigung kaufe ich das Auto nicht.',
    'Ohne Probefahrt geht bei mir gar nichts.',
    'Den Empfang des Geldes bestätige ich im Vertrag, den Link zu KaufCheck hast du ja.',
    'Ohne Probefahrt kommt ein Kauf für mich nicht in Frage.',
    'Ohne Besichtigung würde ich es nicht nehmen wollen.',
    'Du musst mir dann die Zahlung im Vertrag bestätigen.',
    'Kannst du das Geld bei der Übergabe bestätigen?',
    'Du musst das Geld bei der Übergabe annehmen und nachzählen.',
    'Du solltest das Geld vor Ort annehmen und zählen.',
    'Du musst die Überweisung noch freigeben.',
    'Du musst den Kaufpreis nicht annehmen, wenn er dir zu niedrig ist.',
    'Kannst du mir bestätigen, dass das Geld angekommen ist?',
    // Agreeing on the price, the contract as a compound, the buyer's own banking.
    'Du musst mir nur noch den Kaufpreis bestätigen, dann reserviere ich dir das Auto.',
    'Sie müssen mir nur noch den Kaufpreis bestätigen, dann ist das Auto für Sie reserviert.',
    'Bitte bestätige mir den Kaufpreis von 8.500 € kurz per E-Mail.',
    'Du musst die Zahlung dann noch im Kaufvertrag bestätigen.',
    'Bei der Geldübergabe musst du das Geld annehmen und den Empfang quittieren.',
    'Gib mir den Kaufpreis per PayPal.',
    'Sie müssen nur noch den Kaufpreis bestätigen, dann ist das Auto für Sie reserviert.',
    'Bitte bestätigen Sie den Kaufpreis per E-Mail, dann reserviere ich das Auto.',
    'Gib die Zahlung nicht in der App frei.',
    'Nimm den Kaufpreis nicht per PayPal an.',
    'Du musst die Zahlung dann noch schriftlich bestätigen.',
    'Am Samstag holt mich mein Bruder vom Bahnhof ab, dann komme ich zur Besichtigung.',
    'Wir holen meinen Bruder vom Bahnhof ab und kommen dann vorbei.',
    'Du musst nur noch den Kaufpreis bestätigen, dann bekommst du einen Termin.',
    'Sie müssen nur noch den Kaufpreis bestätigen, dann erhalten Sie die Adresse.',
    'Brauchst du die Zahlung als Überweisung bestätigt?',
    'Wir müssten nur noch die Zahlung abrufen.',
    'Müssen Sie die Zahlung noch freigeben?',
    'Nimm das Geld mit und ruf mich an, wenn du da bist, oder schreib mir über die App.',
    'Du musst den Betrag am Samstag mitbringen damit ich ihn dir bestätigen kann.',
    'Du musst das Geld bei Abholung nur noch entgegennehmen.',
    'Sie müssen nur das Geld mitbringen und erhalten dann Fahrzeug und Papiere.',
    'Du musst nur das Geld mitbringen und erhältst dann die Schlüssel.',
    'Du musst nur die Zahlung abwarten und erhältst dann das Auto.',
    'Bei Übergabe musst du das Geld nur noch annehmen.',
    'Bei der Abholung musst du das Geld nur noch annehmen und nachzählen.',
    'Bitte bestätige den Erhalt der Zahlung im Kaufvertrag und schick ihn mir per Mail.',
    'Bitte bestätigen Sie den Empfang der Zahlung schriftlich per E-Mail.',
    'Du musst die Zahlung im Kaufvertrag bestätigen und mir ein Foto per Mail schicken.',
    'Du musst den Kaufpreis bei der Übergabe bar annehmen und nicht per PayPal.',
    'Du musst die Zahlung im Kaufvertrag bestätigen und mir auf WhatsApp ein Foto schicken.',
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
    // A link about receiving money, also on its own after the sentence that says so.
    expect(
      kinds(
        'Das Geld ist da, du musst es nur noch bestätigen. kleinanzeigen-zahlung.shop/x7',
        'kaufcheck-app.de',
      ),
    ).toEqual(['paymentLink']);
    // A listing link in a message that mentions paying only in passing.
    expect(
      kinds(
        'Hier die Anzeige: https://www.mobile.de/fahrzeuge/details.html?id=1 Ich habe deine Nachricht erhalten, Bezahlung bar bei Übergabe.',
        'kaufcheck-app.de',
      ),
    ).toEqual(['link']);
    // The honest receipt in another sentence does not make a site name a payment link.
    expect(
      kinds(
        'Ich habe deine Anzeige auf https://www.mobile.de/x gesehen. Bezahlung bar, den Erhalt des Geldes bestätige ich dir im Vertrag.',
        'kaufcheck-app.de',
      ),
    ).toEqual(['link']);
    // Paying after the money has arrived is the honest way.
    expect(
      kinds('Hier der Link zur Anzeige: https://www.mobile.de/x Übergabe nach Zahlungseingang.'),
    ).toEqual(['link']);
    expect(
      kinds('Fotos: https://photos.example.com/abc Schlüssel gibt es nach Geldeingang.'),
    ).toEqual(['link']);
    // Confirming a date, or a fact about the car, is no payment link.
    for (const message of [
      'Hallo, ist das Auto noch zu haben? https://suchen.mobile.de/auto/123 Bezahlung wäre bar. Kannst du mir bestätigen, dass es unfallfrei ist?',
      'Bezahlung bar bei Abholung. Kannst du bestätigen, dass das Auto noch da ist?\nhttps://suchen.mobile.de/auto/123',
      'Ich bezahle bar. Kannst du kurz bestätigen, ob Samstag passt? Hier die Anzeige: https://suchen.mobile.de/auto/123',
      'Ich bezahle bar bei Übergabe. Kannst du mir den Termin bestätigen? Hier die Anzeige: https://suchen.mobile.de/auto/123',
      'Ich bezahle bar. Kannst du den Termin bestätigen, hier nochmal die Anzeige: https://suchen.mobile.de/auto/123',
      'Bezahlung natürlich bar. Kannst du mir den Termin bestätigen?\nhttps://suchen.mobile.de/auto/123',
    ])
      expect(kinds(message)).toEqual(['link']);
    // The receipt in the first person is no request.
    expect(
      kinds('Den Erhalt des Geldes bestätige ich im Vertrag.\nhttps://suchen.mobile.de/auto/123'),
    ).toEqual(['link']);
  });

  it.each<[string, MessageSignalKind[]]>([
    ['https://www.kaufcheck-app.de/kauf/1', []],
    ['https://kaufcheck-app.de.evil.com/kauf/1', ['link']],
    ['https://evil-kaufcheck-app.de/kauf/1', ['link']],
    ['https://kaufcheck-app.de@evil.com/kauf/1', ['link']],
    // With a Cyrillic „а“.
    ['https://kaufcheck-\u0430pp.de/kauf/1', ['link']],
  ])('takes %s for a link of KaufCheck or not', (link, expected) => {
    expect(kinds(`Hier: ${link}`, 'kaufcheck-app.de')).toEqual(expected);
  });

  it('reads a sum such as „8.500“ as part of its sentence', () => {
    expect(
      kinds(
        'Ich biete dir 8.500 € als Kaufpreis an, kannst du das annehmen?\nhttps://suchen.mobile.de/auto/123',
      ),
    ).toEqual(['link']);
    expect(checkSaleMessage('Ich zahle vorab 1.500 € Reservierungsgebühr.')[0]?.quote).toBe(
      'Ich zahle vorab 1.500 € Reservierungsgebühr.',
    );
  });

  it('warns the buyer releasing their own transfer too, and says how to tell', () => {
    const [signal] = checkSaleMessage(
      'Gib die Zahlung in deiner Banking-App frei, sobald du vor dem Auto stehst.',
    );
    expect(signal?.kind).toBe('confirmPayment');
    expect(signal?.detail).toContain('Eine Überweisung, die du selbst schickst');
  });

  it('names the payment link alone, not also the request to confirm', () => {
    expect(
      kinds('Das Geld ist da, du musst es nur noch freigeben: https://kl-sicher.shop/x7'),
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
