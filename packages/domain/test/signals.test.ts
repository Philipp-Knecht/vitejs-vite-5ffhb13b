import { describe, expect, it } from 'vitest';
import {
  bareMileageMention,
  detectCategory,
  emptyParsedListing,
  extractDescriptionSignals,
  isNegated,
} from '../src/index';

const REF = new Date('2026-09-30T10:00:00Z');
const signals = (description: string, title: string | null = null) =>
  extractDescriptionSignals(description, title, REF);

describe('negation handling', () => {
  it.each([
    ['keine Kratzer oder Dellen', 'Dellen', true],
    ['Kein Rost vorhanden', 'Rost', true],
    ['ohne Mängel', 'Mängel', true],
    ['Mängel sind mir nicht bekannt', 'Mängel', true],
    ['Rost: keiner', 'Rost', true],
    ['keine Unfälle, aber Kratzer an der Tür', 'Kratzer', false],
    ['Kleine Kratzer an der Tür', 'Kratzer', false],
  ])('%s → negated(%s) = %s', (text, term, expected) => {
    const index = text.indexOf(term);
    expect(isNegated(text, index, term.length)).toBe(expected);
  });

  it('matches words starting with umlauts (Unicode word boundaries)', () => {
    expect(signals('Leichter Ölverlust am Getriebe.').damageMentions.map((m) => m.term)).toEqual([
      'Ölverlust',
    ]);
  });
});

describe('accident history', () => {
  it.each([
    ['Das Fahrzeug ist unfallfrei.', 'accident_free'],
    ['Kein Unfall, keine Vorschäden.', 'accident_free'],
    ['Nicht unfallfrei, Heckschaden wurde repariert.', 'previous_damage'],
    ['Hatte einen kleinen Parkrempler, repariert.', 'previous_damage'],
    ['Unfallschaden vorne rechts, noch nicht repariert.', 'unrepaired_damage'],
  ])('%s → %s', (text, expected) => {
    expect(signals(text).accident?.value).toBe(expected);
  });

  it('flags contradicting statements', () => {
    expect(
      signals('Unfallfrei! Leichter Vorschaden an der Tür wurde behoben.').accident,
    ).toMatchObject({
      value: 'previous_damage',
      conflicting: true,
    });
  });
});

describe('service history, owners and HU', () => {
  it.each([
    ['Scheckheftgepflegt bei BMW.', 'documented'],
    ['Alle Rechnungen vorhanden.', 'documented'],
    ['Wurde regelmäßig gewartet.', 'claimed'],
    ['Inspektion neu gemacht.', 'claimed'],
    ['Kein Serviceheft vorhanden.', 'none'],
    ['Nicht scheckheftgepflegt.', 'none'],
  ])('%s → %s', (text, expected) => {
    expect(signals(text).service?.value).toBe(expected);
  });

  it.each([
    ['Aus 2. Hand.', 2],
    ['Fahrzeug aus erster Hand.', 1],
    ['3 Vorbesitzer.', 3],
    ['Halter: 2', 2],
  ])('%s → %s owners', (text, expected) => {
    expect(signals(text).owners?.count).toBe(expected);
  });

  it('detects fresh HU claims and HU dates', () => {
    expect(signals('TÜV neu!').huNew).not.toBeNull();
    expect(signals('HU bis 08/2027, sonst alles gut.').huMention?.value).toEqual({
      year: 2027,
      month: 8,
    });
  });
});

describe('numeric mentions', () => {
  it('finds mileage statements anchored on keywords', () => {
    const found = signals(
      'Kilometerstand ca. 158.000 km. Zahnriemen bei 120.000 km gewechselt. 142 Tkm gelaufen.',
    );
    expect(found.mileageMentions.map((m) => m.km)).toEqual([158000, 142000]);
  });

  it('ignores yearly mileage and years', () => {
    expect(signals('Laufleistung 15.000 km pro Jahr. Seit 2015 gefahren.').mileageMentions).toEqual(
      [],
    );
  });

  it('reads power from title and description', () => {
    expect(
      signals('Motor mit 150 PS.', 'Golf 7 GTD 184 PS').powerMentions.map((m) => [m.source, m.ps]),
    ).toEqual([
      ['title', 184],
      ['description', 150],
    ]);
  });

  it('reads registration and build year', () => {
    const found = signals('EZ 05/2012, Baujahr 2011.');
    expect(found.registrationMentions[0]?.value).toEqual({ year: 2012, month: 5 });
    expect(found.buildYearMentions[0]?.year).toBe(2011);
  });

  it('reads anchored price statements only', () => {
    expect(
      signals('Neue Reifen für 800 € gekauft. Preis: 11.500 € VB.').priceMentions.map(
        (m) => m.amountEur,
      ),
    ).toEqual([11500]);
  });
});

describe('offer signals', () => {
  it('finds tuning, emission tampering and sold-as statements', () => {
    const found = signals('Chiptuning Stage 1, DPF entfernt. Nur für Bastler oder Export.');
    expect(found.tuningMentions.length).toBeGreaterThan(0);
    expect(found.emissionTampering.length).toBe(1);
    expect(found.soldAs.map((s) => s.kind).sort()).toEqual(['bastler', 'export']);
  });

  it('reads "mit Fehler" as a defect car only when it is said of the whole car', () => {
    const defect = (description: string, title = 'VW Golf 7 1.4 TSI') =>
      signals(description, title).soldAs.some((s) => s.kind === 'defect');
    expect(defect('Cayman 2006 mit fehler. 158tkm', 'Porsche Cayman S 2006')).toBe(true);
    expect(defect('Verkaufe meinen Golf mit Fehler, Motorkontrollleuchte an.')).toBe(true);
    expect(defect('Auto mit Fehler.')).toBe(true);
    expect(defect('Klima mit Fehler.', 'VW Golf 7 Navi Klima 2015')).toBe(false);
    // A fault in one part is still a defect the buyer should ask about – named with the part.
    expect(
      signals('Motor mit Fehler. EZ 03/2006, 98tkm').damageMentions.map((m) => [
        m.category,
        m.term,
      ]),
    ).toEqual([['general', 'Motor mit Fehler']]);
    // The whole car's fault shows once, as a defect car, not again as damage.
    const golf = signals('Golf mit Fehler.', 'VW Golf 7 1.4 TSI');
    expect(golf.soldAs.map((s) => s.kind)).toEqual(['defect']);
    expect(golf.damageMentions).toEqual([]);
    expect(
      signals('Cayman 2006 mit fehler. 158tkm', 'Porsche Cayman S 2006').damageMentions,
    ).toEqual([]);
    for (const description of [
      'Klimaanlage mit Fehler, sonst top Zustand.',
      'Fahrzeug mit Fehler im Airbag-Steuergerät.',
      'Navi mit Fehler.',
      'Mit Fehlern im Lack.',
      'Fehlerspeicher mit einem Fehler (Lambdasonde).',
      'TÜV ohne Mängel, nur mit einem Fehler: Radio geht nicht.',
      'Wurde mit Fehlern übernommen, alle behoben.',
      'Klimaanlage: mit Fehler',
      'Elektrische Fensterheber, mit Fehler.',
      'Navi\nmit Fehler',
      '2015 mit Fehler.',
      'Fensterheber hinten links, mit Fehler. Sonst alles gut.',
      'Fehlerspeicher: mit Fehlern.',
      'Läuft ohne Fehler, Fehlerspeicher leer.',
    ]) {
      expect(defect(description), description).toBe(false);
    }
  });

  it('finds the warning signs for scams the police names', () => {
    const kinds = (text: string) => signals(text).scamSignals.map((s) => s.kind);
    const found: [string, string][] = [
      ['Zahlung per Vorkasse.', 'prepayment'],
      ['Der Betrag muss vorab überwiesen werden.', 'prepayment'],
      ['Zahlung im Voraus.', 'prepayment'],
      ['Bitte vorab zahlen.', 'prepayment'],
      ['Vorauszahlung erforderlich.', 'prepayment'],
      ['Anzahlung von 500 Euro, dann wird das Auto geliefert.', 'prepayment'],
      ['Lieferung nach Zahlungseingang.', 'prepayment'],
      ['Kein Tausch, keine Probefahrt, Zahlung per Vorkasse.', 'prepayment'],
      ['Bezahlung per Western Union.', 'prepayment'],
      ['Payment in advance only.', 'prepayment'],
      ['Ich bin derzeit beruflich in England.', 'abroad'],
      ['Ich wohne leider im Ausland.', 'abroad'],
      ['Bin gerade in Rumänien.', 'abroad'],
      ['Ich lebe jetzt mit meiner Familie in Spanien.', 'abroad'],
      ['Ich wurde nach England versetzt.', 'abroad'],
      ['Ich bin Soldat im Ausland.', 'abroad'],
      ['Die Lieferung erfolgt über eine Spedition.', 'shipping'],
      ['Ich schicke das Auto mit einem Speditionsunternehmen.', 'shipping'],
      ['Speditionskosten übernehme ich.', 'shipping'],
      ['Abwicklung über einen Treuhandservice.', 'escrow'],
      ['Treuhandgebühr trägt der Käufer.', 'escrow'],
      ['Abwicklung über einen Treuhänder.', 'escrow'],
      ['Kontakt nur per E-Mail, keine Anrufe.', 'offPlatform'],
      ['Bitte 500 € Anzahlung zur Reservierung.', 'prepayment'],
      ['Eine Besichtigung ist leider nicht möglich.', 'noViewing'],
      ['Verkauf auch ungesehen.', 'noViewing'],
      ['Bitte nur über WhatsApp schreiben.', 'offPlatform'],
      ['Ausschließlich per E-Mail erreichbar.', 'offPlatform'],
      ['Ich bin telefonisch nicht erreichbar, bitte per Mail.', 'offPlatform'],
    ];
    for (const [text, kind] of found) expect(kinds(text), text).toEqual([kind]);

    // The classic scam text: refusals of other things in the same sentence do not hide the signs.
    expect(
      kinds(
        'Eine Besichtigung ist leider nicht möglich, da ich beruflich in Spanien bin, das Auto wird per Spedition geliefert und die Zahlung erfolgt per Vorkasse über einen Treuhandservice.',
      ).sort(),
    ).toEqual(['abroad', 'escrow', 'noViewing', 'prepayment', 'shipping']);
    expect(kinds('Unfall: nein, Zahlung per Vorkasse und Lieferung per Spedition.').sort()).toEqual(
      ['prepayment', 'shipping'],
    );
    expect(kinds('Zahlung über Treuhand der Bank of Scotland.')).toEqual(['escrow']);
    expect(kinds('Treuhändisch über meinen Notar.')).toEqual(['escrow']);
    expect(kinds('Ich bin kein Betrüger, deshalb Abwicklung über Treuhandservice.')).toEqual([
      'escrow',
    ]);
    for (const text of [
      'Privatverkauf, Gewährleistung ausgeschlossen, Zahlung per Vorkasse.',
      'Rücknahme ausgeschlossen, Bezahlung im Voraus.',
      'Probefahrt nicht möglich, Lieferung nach Zahlungseingang.',
    ])
      expect(kinds(text), text).toEqual(['prepayment']);
    expect(kinds('Da ich beruflich in England arbeite, verkaufe ich das Auto.')).toEqual([
      'abroad',
    ]);
    expect(kinds('Weil ich jetzt im Ausland lebe, verkaufe ich.')).toEqual(['abroad']);
    expect(kinds('Ich wohne seit 2 Jahren in Italien.')).toEqual(['abroad']);
    expect(kinds('Nur Vorkasse, Finanzierung nicht möglich.')).toEqual(['prepayment']);
    expect(kinds('Zahlung per Vorkasse und sonst nichts.')).toEqual(['prepayment']);
    expect(kinds('Notar-Treuhandkonto für die Abwicklung.')).toEqual(['escrow']);

    // Honest private and dealer listings stay quiet.
    for (const text of [
      'Keine Vorkasse, Barzahlung bei Abholung.',
      'Vorkasse ausgeschlossen, nur Barzahlung bei Übergabe.',
      'Vorkasse ist nicht möglich, nur Barzahlung.',
      'Vorkasse? Nein!',
      'Vorkasse lehne ich ab.',
      'Bitte nichts vorab überweisen.',
      'Treuhandservice? Nein danke!',
      'Betrüger mit Treuhand-Masche bitte nicht melden.',
      'Brief liegt bei der Bank, Ablösung erfolgt per Treuhandauftrag.',
      'Finanzierung ohne Anzahlung möglich. Lieferung bundesweit möglich.',
      'Reservierung gegen Anzahlung bei Bestellung.',
      'Überführung gegen Aufpreis. Export möglich.',
      'War Firmenwagen einer Spedition.',
      'Ich arbeite bei einer Spedition.',
      'Import aus den USA, 2022 nach Deutschland verschifft.',
      'Versand per Spedition nicht möglich.',
      'Das Fahrzeug wird Ihnen zugestellt, Bezahlung bei Übergabe in bar.',
      'Transporter mit Anhängerkupplung.',
      'Ich wohne in Hamburg, Besichtigung jederzeit.',
      'Ich bin in Polen geboren und wohne seit 20 Jahren in Berlin.',
      'Ich bin aktuell in Spanien im Urlaub, ab 25.10. wieder da.',
      'Da ich beruflich ins Ausland gehe, verkaufe ich mein Auto.',
      'Bei Fragen gerne per E-Mail oder telefonisch.',
      'Keine Anrufe von Händlern oder Exporteuren!',
      'Bitte keine Anrufe nach 20 Uhr.',
      'Bitte nur per Mail oder Telefon melden.',
      'Kontakt nur über WhatsApp oder Anruf.',
      'Bitte nur per SMS, ich rufe zurück.',
      'Zahlung im Voraus nicht erforderlich.',
      'Vorab zahlen musst du nichts.',
      'Brief liegt bei der Bank, die Restschuld wird per Treuhandauftrag abgelöst.',
      'Ich bin aktuell im Urlaub in Spanien, Besichtigung ab 25.10.',
      'Da ich in Polen geboren bin, spreche ich Polnisch.',
      'Weil ich im Urlaub in Italien bin, Besichtigung erst ab November.',
      'Besichtigung jederzeit möglich, Probefahrt nach Absprache.',
      'Bitte nicht ungesehen kaufen, Besichtigung jederzeit.',
      'Keine Zahlung per Vorkasse, nur bar bei Übergabe.',
      'Auf keinen Fall Zahlung per Vorkasse.',
      'Ich akzeptiere keine Zahlung per Vorkasse, nur bar.',
      'Finanzierungsbeispiel: Anzahlung von 2.000 €, Laufzeit 48 Monate.',
      'Kfz-Steuer und Versicherung sind bis Ende 2026 im Voraus bezahlt.',
      'Inspektionspaket wurde vorab bezahlt und ist übertragbar.',
      'Ich bin derzeit im Urlaub in Spanien.',
      'Ich bin mit dem Auto oft in Italien gefahren.',
      'Bitte nur per Messenger hier auf der Plattform schreiben.',
      'Besichtigung ohne Termin nicht möglich.',
      'Besichtigung am Wochenende nicht möglich.',
      'Besichtigung nur nach Terminvereinbarung, spontane Besichtigung nicht möglich.',
      'Ungesehen kaufen ist ausgeschlossen.',
      'Wer ungesehen kauft, ist selbst schuld. Besichtigung jederzeit.',
      'Besichtigung werktags nicht möglich, gerne am Wochenende.',
      'Besichtigung heute nicht möglich, ab morgen gerne.',
      'Besichtigung derzeit nicht möglich, Auto steht in der Werkstatt, ab 1.11. wieder.',
      'Ich wohne nicht in Spanien.',
      'Treuhandverwaltung des Nachlasses.',
    ])
      expect(kinds(text), text).toEqual([]);
  });

  it('stays fast on long texts', () => {
    const started = performance.now();
    signals('keine Vorkasse '.repeat(800));
    signals('Treuhand ausgeschlossen, '.repeat(480));
    expect(performance.now() - started).toBeLessThan(500);
  });

  it('finds commercial wording and private-sale claims', () => {
    expect(
      signals('Finanzierung möglich, 12 Monate Gewährleistung.').commercialIndicators,
    ).toHaveLength(2);
    expect(signals('Privatverkauf, keine Garantie.').commercialIndicators).toHaveLength(0);
    expect(signals('Privatverkauf, keine Garantie.').privateSaleClaim).not.toBeNull();
  });

  it('finds transmission tokens, but not inside other words', () => {
    expect(signals('DSG schaltet sauber.').transmissionMentions.map((m) => m.value)).toEqual([
      'automatic',
    ]);
    expect(signals('Mit Klimaautomatik und Lichtautomatik.').transmissionMentions).toEqual([]);
  });

  it('finds positives', () => {
    const keys = signals(
      'Nichtraucherfahrzeug, Garagenwagen, Bremsen vorne neu, Sommer- und Winterreifen.',
    ).positives.map((p) => p.key);
    expect(keys).toEqual(['non_smoker', 'garage', 'new_brakes', 'second_tire_set']);
  });
});

describe('detectCategory', () => {
  const base = emptyParsedListing();

  it('trusts the Kleinanzeigen car category id', () => {
    expect(detectCategory(base, signals(''), '216')).toMatchObject({
      category: 'vehicle',
      vehicleKind: 'car',
    });
  });

  it('recognizes other vehicle kinds from the breadcrumb', () => {
    expect(
      detectCategory(
        { ...base, categoryHints: ['Auto, Rad & Boot', 'Motorräder & Motorroller'] },
        signals(''),
        null,
      ),
    ).toMatchObject({ vehicleKind: 'motorcycle' });
    expect(
      detectCategory({ ...base, categoryHints: ['Autoteile & Reifen'] }, signals(''), null),
    ).toMatchObject({
      vehicleKind: 'parts',
    });
  });

  it('recognizes cars from details or from a description', () => {
    const withDetails = {
      ...base,
      attributes: [
        { label: 'Kilometerstand', value: '100.000 km' },
        { label: 'Erstzulassung', value: '2015' },
        { label: 'Getriebe', value: 'Manuell' },
      ],
    };
    expect(detectCategory(withDetails, signals(''), null)).toMatchObject({ vehicleKind: 'car' });
    const description = 'Verkaufe meinen VW Polo, EZ 2014, 120.000 km gelaufen.';
    expect(detectCategory({ ...base, description }, signals(description), null)).toMatchObject({
      vehicleKind: 'car',
    });
  });

  it('recognizes a whole car filed under car parts', () => {
    const parts = ['Auto, Rad & Boot', 'Autoteile & Reifen', 'Ersatz- & Reparaturteile'];
    const detect = (title: string, description: string, priceText = '14.500 €') =>
      detectCategory(
        { ...base, title, description, priceText, categoryHints: parts },
        signals(description, title),
        null,
      ).vehicleKind;
    expect(detect('Porsche Cayman S 2006', 'Cayman mit Fehler. 158tkm')).toBe('car');
    expect(detect('VW Golf 7 Teileträger', 'Unfallwagen, EZ 03/2015, 180.000 km', '2.900 €')).toBe(
      'car',
    );
    // Parts stay parts: the title names one (also inside a compound), the price is a part's,
    // or mileage and year are missing.
    for (const [title, description] of [
      ['Porsche Cayman S Motor 3.4', 'Aus 2006, 158tkm gelaufen.'],
      ['BMW E46 Scheinwerfer links', 'Passt für Bj 2003, 150.000 km.'],
      ['BMW 3er Winterreifen auf Alufelgen 2019', 'ca. 10.000 km gelaufen'],
      ['Mercedes W204 Austauschmotor 2009', 'Motor mit 120.000 km'],
      ['VW Golf 7 Kompletträder 2018', '15.000 km gefahren'],
      ['Audi A6 C7 Rücksitzbank 2013', '180tkm Fahrzeug'],
      ['Opel Corsa D Bremsscheiben 2010', '5.000 km gefahren'],
      ['BMW E90 Lichtmaschine 2007', 'Aus Fahrzeug mit 150.000 km'],
      ['Porsche Cayman S 2006', 'Gebrauchte Bremsscheiben.'],
    ]) {
      expect(detect(title!, description!), title).toBe('parts');
    }
    expect(detect('Audi A4 B8 2010', 'Teile von einem Fahrzeug mit 200tkm.', '20 €')).toBe('parts');
    // A car sold off in parts is not a whole car.
    expect(
      detect(
        'BMW 320i E46 2003',
        'Teile aus BMW E46, 210tkm: Motorhaube, Scheinwerfer, Türen, Sitze. Einzeln abzugeben',
        '800 €',
      ),
    ).toBe('parts');
    expect(
      detect(
        'Audi A4 B8 2.0 TDI 2010',
        'Schlachte meinen A4 aus. 230.000 km. Alles einzeln',
        '650 €',
      ),
    ).toBe('parts');
    expect(detect('Porsche 911 Turbo 2006', 'Unfallwagen, 98.000 km', '45.000 €')).toBe('car');
    expect(
      detect(
        'Porsche Cayman S 2006',
        'Gekauft aus dem Autohaus, nur komplett, nicht einzeln. 158tkm',
      ),
    ).toBe('car');
    for (const [title, description, price] of [
      ['VW Golf 7 R Front komplett 2016', 'Aus Fahrzeug mit 80.000 km', '1.500 €'],
      ['Mercedes SLK R170 Hardtop 2001', '150.000 km', '800 €'],
      ['BMW E90 Klimakompressor 2008', 'Aus 320d 2008 mit 150tkm', '600 €'],
      ['Audi A6 C7 MMI Navi Plus 2013', 'Ausgebaut bei 120.000 km', '650 €'],
      ['Porsche 997 Interieur 2006', 'Komplett, 90.000 km', '2.500 €'],
      [
        'VW Passat B8 2017',
        'Passt für alle B8 Kombi. Aus einem Spenderfahrzeug mit 120tkm.',
        '900 €',
      ],
    ]) {
      expect(detect(title!, description!, price), title).toBe('parts');
    }
  });

  it('recognizes a car from a bare mileage together with the year in the title', () => {
    const detect = (title: string, description: string) =>
      detectCategory({ ...base, title, description }, signals(description, title), null);
    expect(detect('Porsche Cayman S 2006', 'Läuft gut. 158tkm')).toMatchObject({
      vehicleKind: 'car',
    });
    expect(detect('VW Golf 7 2016, TÜV neu', 'Gepflegt, 98.000 km')).toMatchObject({
      vehicleKind: 'car',
    });
    for (const [title, description] of [
      ['Porsche Cayman S 2006', 'Mit Fehler.'],
      ['Porsche Cayman S', 'Läuft gut. 158tkm'],
      ['VW Golf 7 GTI Motor CHHB 2015', 'Motor läuft einwandfrei, 98.000 km'],
      ['Audi R8 Modellauto 1:18 2015', 'Wie neu, OVP.'],
      ['BMW Cruise Bike 2020', 'Kaum gefahren.'],
    ]) {
      expect(detect(title!, description!).category, title).toBeNull();
    }
  });

  it('does not treat other items as cars', () => {
    const description = 'Verkaufe mein iPhone 14 Pro, 256 GB, wie neu, mit Originalverpackung.';
    expect(
      detectCategory({ ...base, description }, signals(description), null).category,
    ).toBeNull();
  });
});

describe('bare mileage', () => {
  it.each([
    ['Cayman 2006 mit fehler. DE zuhlassung. 158tkm', 158_000],
    ['Gepflegt, 158.000 km, TÜV 05/2027.', 158_000],
    ['Zahnriemen bei 120tkm gewechselt. 158tkm', 158_000],
    ['Zahnriemen bei 120tkm gewechselt.', null],
    ['Garantie bis 150.000 km.', null],
    ['Etwa 15.000 km pro Jahr.', null],
    ['Erst 158tkm, laut Tacho 185tkm.', null], // two values: unclear which one counts
    ['Zahnriemen erneuert bei ca. 120.000 km.', null],
    ['Zahnriemen gew. 120tkm.', null],
    ['Zahnriemenwechsel 120tkm.', null],
    ['Letzter Ölwechsel 150.000 km.', null],
    ['Neuer Motor mit 50.000 km eingebaut.', null],
    ['Austauschmotor hat 80.000 km.', null],
    ['Kupplung neu 140.000 km.', null],
    ['Steuerkette neu mit 140tkm', null],
    ['100.000 km Garantie auf den Motor.', null],
    ['Letzte Urlaubsfahrt 2.500 km ohne Probleme. EZ 2012.', null],
    ['Reichweite ca. 1.100 km', null],
    ['Inspektionsintervall 20.000 km', null],
    ['Verkaufe meinen Golf, TÜV neu, 158tkm, Klima', 158_000],
    ['Bj 2006, 158tkm, TÜV bis 2027', 158_000],
    ['Probefahrt möglich, 158tkm', 158_000],
    ['Kupplung neu, 140.000 km', null],
    ['Urlaubsfahrt nach Italien, 2.500 km ohne Probleme.', null],
    ['Überführung 1.200 km.', null],
  ])('%s → %s', (description, km) => {
    expect(bareMileageMention(description, null)?.km ?? null).toBe(km);
  });
});

describe('vehicle identification number', () => {
  it.each([
    ['FIN: WVWZZZ1KZAW123456', true],
    ['Fahrgestellnummer wvwzzz1kzaw123456 auf Anfrage', true],
    ['Teilenummer 12345678901234567', false], // digits only
    ['Ausstattungspaket ABCDEFGHJKLMNPRST', false], // letters only
    ['Code WVWZZZ1KZAW12345O', false], // O is not allowed
    ['Code WVWZZZ1KZAW1234567', false], // 18 characters
  ])('%s → %s', (text, expected) => {
    expect(signals(text).vinMention !== null).toBe(expected);
  });
});
