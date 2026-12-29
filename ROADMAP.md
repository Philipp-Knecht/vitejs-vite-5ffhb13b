# KaufCheck – Fahrplan

Stand: 17.12.2026 (Neuausrichtung, siehe Phasen); Etappen vom 22.10.2026. Ziel: KaufCheck deckt den
ganzen Weg eines Gebrauchtwagenkaufs ab – von der Planung über Suche, Prüfung, Besichtigung, Kauf und
Zulassung bis zu Wartung und Wiederverkauf. Grundlage sind die offenen Punkte aus [TODO.md](TODO.md), die
Roadmap im [README](README.md#roadmap) und ein Abgleich des Kaufablaufs mit dem Code.

Reihenfolge der Etappen (bis 16.12.2026): Zuerst kam, was nur Code braucht und Pro wertvoller macht. Was
von Dritten abhängt (Zustimmung der Börsen, lizenzierte Daten), läuft parallel und blockiert nichts. Aufwand: **S** = 1–2 PRs, **M** = 3–5
PRs, **L** = mehrere Wochen.

## Neuausrichtung (17.12.2026): Phasen

KaufCheck hat trotz vieler Funktionen keine Nutzer. Seit dem 17.12.2026 gilt deshalb dieser Phasenplan
vor den Etappen weiter unten (Begründung in [DECISIONS.md](DECISIONS.md#neuausrichtung-17122026)). Neuer
Kern: „Privat ein Auto kaufen oder verkaufen – sicher bis zur Ummeldung“, zweiter Einstieg der Akku-Lotse
für gebrauchte E-Autos. Jede Phase endet an einer Schwelle; die Schwellen 2 und 3 sind Vorschläge.

| Phase                   | Inhalt                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Dauer                                  | Schwelle danach                                                                                                                                                      | Stand                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 – Prüfen              | Nutzungszahlen auf `/betreiber/zahlen`, zwei Testseiten mit „Starten“ (`/privat-kaufen-verkaufen`, bis 22.12.2026 auch `/e-auto-akku`), seit 22.12.2026 öffentlich (Suchmaschinen, Sitemap, Menü, Fußzeile, „Weitere Ratgeber“). Keine Suchanzeigen; Vorschlag für Forenbeiträge in [docs/phase-0-reichweite.md](docs/phase-0-reichweite.md)                                                                                                           | 2 Wochen geplant; ohne Anzeigen länger | **Schwelle 1:** je Seite mindestens 300 Aufrufe und mindestens 10 % Klicks auf „Starten“. Verfehlen beide das Ziel: zuerst Kanäle und Partner statt neuer Funktionen | gebaut (#70–#72), öffentlich seit 22.12.2026; Forenbeiträge entscheidet der Betreiber; die Akku-Seite trägt seit 22.12.2026 den Akku-Lotsen                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 1 – Gemeinsame Übergabe | Ein Kauf mit zwei Seiten: Einladungslink, Zugang ohne Konto für die zweite Seite, Rollen, Schritte. Kaufvertrag kostenlos, jede Seite füllt ihren Teil aus. Zahlungs-Leitfaden ohne Zahlungsabwicklung, Nachrichten auf bekannte Maschen prüfen, Übergabeprotokoll ohne Fotos, danach eVB, Ummeldung und „Mein Auto“. Ausweisnummer nur ins PDF, Daten der Gegenseite mit Löschfrist; Datenschutzerklärung und AGB ergänzen. Trichter in der Statistik | 4–6 Wochen                             | **Schwelle 2:** mindestens 30 Käufe angelegt, davon mindestens 30 % mit zweiter Seite, mindestens 10 Übergaben                                                       | in Arbeit seit 23.12.2026: Kauf anlegen, einladen, beitreten, Löschfrist (#76), Seiten unter `/kauf` (#77), Kaufvertrag (#79, #80), Zahlungs-Leitfaden und Nachrichten-Check (#81), Fragen zum Auto (#82, Antworten auf Wunsch im Vertrag #83), Übergabeprotokoll und Abschluss (#84), Liste „Nach der Übergabe“ (#85), Entwürfe der Nutzungsbedingungen und der Datenschutzerklärung (#86, [docs/privatkauf-freigabe.md](docs/privatkauf-freigabe.md)); mit dem Schalter führt `/privat-kaufen-verkaufen` in den gemeinsamen Kauf und zählt nicht mehr (#87); Zählung für Schwelle 2 auf `/betreiber/zahlen` (#88). Screenshot als Eingang der Prüfung und Teilen-Ziel der PWA gestrichen (Betreiber, 29.12.2026); in Produktion aus, bis der Betreiber die Rechtstexte freigibt |
| 2 – Akku-Lotse          | Akku-Angaben im Modellwissen der E-Modelle (Garantie, Kapazität, bekannte Akku-Themen, jede mit Quelle), Akkuzustand an der Garantiegrenze einordnen, Ratgeberseite                                                                                                                                                                                                                                                                                    | offen                                  | **Schwelle 3:** Partner und Kosten mit dem Betreiber geklärt                                                                                                         | gebaut (#75): Garantie je Modell mit Quelle, Akkuzustand gegen Richtwerte und Garantiegrenze, Fragen zum Kopieren. Kapazität und bekannte Akku-Themen je Modell folgen                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 3 – Geld                | Pro und Partnerlinks neu zuschneiden (eVB, FIN-Bericht, Akku-Test)                                                                                                                                                                                                                                                                                                                                                                                     | offen                                  | –                                                                                                                                                                    | nur mit Zustimmung des Betreibers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

**Seit 22.12.2026:** Der Betreiber lässt beide Phasen ohne Schwelle 1 bauen, zuerst den Akku-Lotsen
(Phase 2), danach die gemeinsame Übergabe (Phase 1). Bis dahin galt: Gebaut wird nur, was Schwelle 1
erreicht. Erreichen beide Testseiten sie und hat die Akku-Seite die höhere Klickrate, kommt Phase 2
vor Phase 1; was dann für Phase 1 gilt, entscheidet der Betreiber. Die Dauer von Phase 2 und 3 wird
erst nach Phase 1 geplant.

**Was ruht:** Modellwissen für Verbrenner (0.3) bis der Kern Nutzer hat; Auto-Berater, Kostenbuch,
Erinnerungen und Rechner bleiben online, bekommen aber keine neuen Funktionen; weitere Kategorien
(Etappe 6) erst, wenn der Kern Nutzer hat.

## Erledigt

| #   | Feature                                                                                        | PR        |
| --- | ---------------------------------------------------------------------------------------------- | --------- |
| 1.1 | Kfz-Steuer-Rechner (aus den Werten im Fahrzeugschein)                                          | #20       |
| 1.2 | Laufende Kosten überschlagen (eigene Werte, Steuer eingerechnet)                               | #20       |
| 2.1 | Rückruf-Check: FIN erfragen, Herstellerseiten und KBA verlinken                                | #17       |
| 2.2 | Kauf-Assistent: Checkliste bis Zulassung und „Nach dem Kauf“                                   | #21       |
| 2.4 | PDF-Mappe für die Besichtigung (Pro)                                                           | #18       |
| 2.5 | Verhandlungshilfe (Pro)                                                                        | #22       |
| 3.1 | Mein Auto: Auto anlegen, HU-Termin mit Kalenderdatei, Schwachstellen                           | #23       |
| 1.3 | Typklasse: Erklärung und Link zur GDV-Abfrage                                                  | #24       |
| 5.5 | PWA: installierbar, Prüfung für die Besichtigung offline                                       | #25       |
| 2.3 | Kaufvertrag für den Privatkauf als PDF (Pro)                                                   | #28       |
| 3.5 | Auto privat verkaufen: Ratgeber, Inseratstext (Pro), Übergabe an den Vertrag                   | #30       |
| 3.3 | Kostenbuch und Serviceheft (Pro): Kosten, Verbrauch, CSV, Serviceheft-PDF                      | #31       |
| 1.4 | Kosten pro Monat im Vergleich (Pro), Hinweis im Auto-Berater                                   | #32       |
| 3.2 | Erinnerungen per E-Mail und Kalenderdatei: HU, Inspektion, Bremsflüssigkeit, Reifen (Pro)      | #33       |
| 5.4 | Ratgeber (Teil 1): Auto ummelden, Rückrufe prüfen, Autokosten im Monat                         | #34       |
| 1.5 | Finanzierungsrechner (kostenlos) und Kreditkosten im Vergleich der Kosten pro Monat (Pro)      | #35       |
| 3.2 | Erinnerung an die HU per E-Mail auch ohne Pro                                                  | #36       |
| 5.3 | Affiliate-Link zum Vergleich von Kfz-Versicherungen in drei Ratgebern (ohne Pro)               | #37       |
| 5.2 | Eigene Anzeigen (Sponsoring) vom eigenen Server statt AdSense, ohne Drittanbieter              | #39       |
| 2.9 | Betrugshinweise (Vorkasse, Treuhand, Spedition, Ausland, Messenger, ungesehen)                 | #40       |
| 1.5 | Finanzierungsbeispiel in der Prüfung mit dem Bundesbank-Durchschnittszins                      | #42       |
| 1.1 | Steuer- und Kostenrechner: Werte aus Modell und Motor (EU-Daten, 319 Modelle)                  | #43       |
| neu | Affiliate-Link zu Berichten über die Fahrzeughistorie (aus, bis der Partner zustimmt)          | #44       |
| neu | Auto aus den Niederlanden: Kennzeichen bei der RDW prüfen (Tacho, Rückrufe, APK)               | #45       |
| 4.3 | Preis-Check: Preisstufe und Empfehlung aus bei KaufCheck geprüften Inseraten                   | #46       |
| neu | Chat-Assistent als Startpunkt: Prüfung, Preis-Check, Suche, Steuer, Finanzierung, Sprache      | #47       |
| neu | Startseite nur noch Chat und FAQ, Absprung zum Werkzeug unter jeder Antwort                    | #51       |
| neu | Startseite wie eine Chat-App: Menü mit Funktionen und vergangenen Chats, 3,5 Vorschläge        | #53       |
| 1.1 | Kfz-Steuer: Modell und Motor wählen statt Hubraum, CO₂ und kW einzutippen                      | #54       |
| neu | Modellseiten: Foto jeder Generation (Wikimedia Commons, Kennzeichen verpixelt)                 | #55       |
| neu | Alle Seiten mit der Leiste und dem Menü der Startseite                                         | #57       |
| neu | Temporärer Chat und Wischgesten für das Menü                                                   | #58       |
| neu | Geführter Einstieg: Fragen mit festen Antworten, KI erst bei der Modellsuche                   | #59       |
| neu | Link zur Fahrzeughistorie (carVertical) auch für Pro                                           | #60       |
| neu | Link zur Fahrzeughistorie mit der FIN aus dem Inserat                                          | #61       |
| neu | Tab-Leiste unten auf dem Handy (Liquid Glass): Chat, Finden, Prüfen, Gespeichert               | #62       |
| neu | „Chat“ im offenen Chat: ans Ende, dort ein neuer Chat                                          | #63       |
| neu | Eingabefeld und Tab-Leiste schweben über dem Gespräch, Pflichtlinks im leeren Chat und im Menü | #64       |
| neu | Fotos im Chat: Schäden, Fahrzeugschein oder Inserat zeigen                                     | #65       |
| neu | Fahrzeugschein-Foto: Werte als Karte, Kfz-Steuer, Modellwissen, Fahrzeughistorie mit FIN       | #66       |
| neu | Websuche im Assistenten: höchstens 2 Suchen, Quellen unter der Antwort, ohne Börsen            | #67       |
| neu | Modell-Wunschliste: Modelle ohne Wissen zählen, Liste auf `/betreiber/modelle`                 | #69       |
| neu | Nutzungszahlen für den Betreiber auf `/betreiber/zahlen`, Chat-Nachrichten werden gezählt      | #70       |
| neu | Testseiten für Kauf-Raum und Akku-Lotse: Aufrufe und Klicks auf „Starten“ je Kanal (Phase 0)   | #71       |
| neu | Vorschlag für Suchanzeigen und Forenbeiträge zu den Testseiten (Phase 0)                       | #72       |
| neu | Neuausrichtung in DECISIONS.md und ROADMAP.md                                                  | #73       |
| neu | Testseiten öffentlich (Suche, Sitemap, Menü, Fußzeile, Ratgeber), keine Anzeigen               | #74       |
| neu | Akku-Lotse auf `/e-auto-akku`: Garantie je E-Modell mit Quelle, Akkuzustand, Fragen            | dieser PR |

## Arbeitsweise je Feature

1. **Referenzen:** Wie lösen führende Plattformen dieses Feature (Funktionsumfang, Ablauf, Texte)? Nur
   öffentliche Seiten ansehen, nichts übernehmen, was urheberrechtlich geschützt ist. Gibt es keine Referenz,
   wird ohne gebaut.
2. **Bauen** in kleinen Schritten, passend zum bestehenden Code.
3. **Prüfschleife („Gauntlet“):** unabhängige Reviews (Fehler, Sicherheit, Barrierefreiheit, Texte,
   Abgleich mit den Referenzen) → Befunde beheben → erneut prüfen, bis eine Runde nichts mehr findet. Dazu
   `npm run check`, Integrations- und E2E-Tests.
4. **PR** gegen `main`, Merge nur nach Freigabe, danach Live-Prüfung.

## Etappe 0 – Laufendes abschließen

| #   | Aufgabe                                                                                    | Aufwand | Abhängigkeit             |
| --- | ------------------------------------------------------------------------------------------ | ------- | ------------------------ |
| 0.1 | PR #15 (10 Modelle, Übergabedoku, Recherche-Werkzeuge) mergen und live prüfen              | S       | Freigabe                 |
| 0.2 | Stripe-Testkauf, Webhook bestätigen                                                        | –       | Betreiber                |
| 0.3 | Modellwissen: Pakete A12–A21 (48 Modelle), dann 38 jüngere Modelle → ~125 Modellreihen     | L       | pausiert seit 17.12.2026 |
| 0.4 | Auto-Berater mit mehr Modellen nachprüfen (Profil „7 Sitze“, Budget-Schätzung kalibrieren) | S       | pausiert (hängt an 0.3)  |

## Etappe 1 – Kosten vor dem Kauf

| #   | Feature                                                                                         | Aufwand | Plan                         | Anmerkung                                                                         |
| --- | ----------------------------------------------------------------------------------------------- | ------- | ---------------------------- | --------------------------------------------------------------------------------- |
| 1.1 | Kfz-Steuer-Rechner je Generation/Motor                                                          | M       | Kostenlos                    | Formel aus dem Kraftfahrzeugsteuergesetz; Hubraum und CO₂ müssen ins Modellwissen |
| 1.2 | Unterhaltskosten-Rechner (Steuer, Kraftstoff/Strom nach eigener Fahrleistung, Wartungsrücklage) | M       | Kostenlos, Pro: im Vergleich | Rücklagen nur als einstellbare Annahme, keine erfundenen Werkstattpreise          |
| 1.3 | Versicherungs-Typklasse anzeigen                                                                | S–M     | Kostenlos                    | Datenquelle offen: Nutzungsrechte der GDV-Typklassen klären, sonst nur Link       |
| 1.4 | Kosten im Berater und im Vergleich („Gesamtkosten pro Monat“)                                   | M       | Pro                          | nach 1.1/1.2                                                                      |
| 1.5 | Finanzierungsrechner aus eigenen Zahlen (Kreditbetrag, Zins, Laufzeit) in den Kosten pro Monat  | S       | Kostenlos / Pro im Vergleich | Wettbewerb W1; kein Kreditvergleich ohne § 34c-Prüfung (siehe 5.3)                |

## Etappe 2 – Kauf und Übergabe

| #    | Feature                                                                                                      | Aufwand | Plan            | Anmerkung                                                                     |
| ---- | ------------------------------------------------------------------------------------------------------------ | ------- | --------------- | ----------------------------------------------------------------------------- |
| 2.1  | Rückruf-Check: Fahrgestellnummer erfragen, Frage an den Verkäufer, Links zu Hersteller-Rückrufseiten und KBA | S       | Kostenlos       | kein automatischer Abruf ohne geprüfte Nutzungsbedingungen                    |
| 2.2  | Kauf-Assistent: Schritt-für-Schritt-Checkliste von Besichtigung bis Zulassung                                | M       | Kostenlos       | baut auf Ratgeber und Checkliste auf, Fortschritt je gespeichertem Angebot    |
| 2.3  | Kaufvertrag-Generator (aus dem Inserat vorbefüllt, PDF)                                                      | M       | Pro             | ohne Anwalt, nach Recherche (Entscheidung vom 15.10.2026, siehe DECISIONS.md) |
| 2.4  | PDF-Export von Analyse und Checkliste                                                                        | S–M     | Pro             | zum Mitnehmen zur Besichtigung                                                |
| 2.5  | Verhandlungshilfe: Mängel aus der Besichtigung als Argumente                                                 | S       | Pro             | ohne Preisangaben, solange keine Marktdaten vorliegen                         |
| 2.6  | Preisänderung je gespeichertem Angebot: Preis bei jedem erneuten Einfügen festhalten und anzeigen            | S       | Kostenlos       | Wettbewerb W2; nur Nutzereingaben, kein automatischer Abruf                   |
| 2.7  | Standzeit: „online seit“ aus dem eingefügten Text oder eigener Angabe, Hinweis in der Verhandlungshilfe      | S       | Kostenlos / Pro | Wettbewerb W3                                                                 |
| 2.8  | Angebot oder Vergleich teilen (nur lesbarer Link)                                                            | S–M     | Kostenlos       | Wettbewerb W4; Datenschutz prüfen (keine Kontodaten im Link)                  |
| 2.9  | Betrugshinweise in der Prüfung (z. B. Vorkasse, Ausland), Hinweis aufs Melden, Link zur Polizei              | S       | Kostenlos       | Wettbewerb W5; zuerst prüfen, was die Prüfung schon abdeckt                   |
| 2.10 | Suche: Umkreis um PLZ und Länderseiten der Marktplätze als Deeplinks prüfen und ergänzen                     | S       | Kostenlos       | Wettbewerb W6; nur Deeplinks, keine Abrufe                                    |

## Etappe 3 – Nach dem Kauf: „Mein Auto“

| #       | Feature                                                                                                                                                                      | Aufwand | Plan                          | Anmerkung                                                         |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ----------------------------- | ----------------------------------------------------------------- |
| 3.1     | Mein Auto: gekauftes Angebot übernehmen (Modell, Generation, Erstzulassung, Kilometerstand)                                                                                  | M       | Kostenlos (1) / Pro (mehrere) | neues Datenmodell + Migration                                     |
| 3.2     | Erinnerungen an HU, Inspektion, Reifenwechsel, Bremsflüssigkeit (E-Mail, `.ics`)                                                                                             | M       | Pro (HU kostenlos)            | ohne Anwalt, nach gründlicher Recherche (Entscheidung 15.10.2026) |
| 3.3     | Digitales Serviceheft und Kostenbuch (optional Belege)                                                                                                                       | M–L     | Pro                           | ohne Belege gebaut; Belege brauchen Speicher, Kosten und AVV      |
| ~~3.4~~ | ~~„Darauf solltest du bei deinem Auto achten“ (Schwachstellen nach Laufleistung)~~                                                                                           | –       | –                             | gestrichen (15.10.2026)                                           |
| 3.5     | Wiederverkauf: Inseratstext-Generator, Verkaufs-Checkliste, Ab-/Ummeldung                                                                                                    | M       | Pro                           | Regeln zuerst, KI optional                                        |
| 3.6     | Inserat übergeben: Links zu den Inserieren-Seiten der Marktplätze, Text zum Kopieren                                                                                         | S       | Pro                           | Wettbewerb W7; nur Deeplinks, kein Datenaustausch                 |
| 3.7     | Erinnerungen ausbauen: Inspektion nach km oder Intervall, Fortschreiben nach Kostenbuch-Eintrag, Vorlauf wählbar, Hinweis bei überfälligem Termin, Status auf der Auto-Karte | M       | Pro                           | aus dem Review von 3.2 (Vergleich mit Wartungs-Apps)              |
| 3.8     | Web-Push in der PWA für Erinnerungen                                                                                                                                         | M       | Pro                           | Wettbewerb W8; Einwilligung im Browser                            |

## Etappe 4 – Daten und Partner (abhängig von Dritten)

| #   | Feature                                                                           | Blocker                                                                | Nächster Schritt                              |
| --- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------- |
| 4.1 | Link-Abruf von Inseraten je Plattform                                             | schriftliche Zustimmung                                                | Betreiber verschickt die Anfragen             |
| 4.2 | Foto-Analyse (Pro) nutzbar                                                        | hängt an 4.1                                                           | –                                             |
| 4.3 | Echte Marktpreise / Preiseinschätzung                                             | lizenzierte Daten (z. B. DAT, Schwacke, Partner-API); Kosten unbekannt | Entscheidungsvorlage mit Anbietern und Kosten |
| 4.4 | Alerts für gespeicherte Suchen und Preisänderungen                                | lizenzierte Inseratsdaten                                              | wie 4.3                                       |
| 4.5 | Browser-Erweiterung: angesehenes Inserat übernehmen                               | Rechtsfrage, Store-Freigaben                                           | Entscheidung, ob gewollt                      |
| 4.6 | eBay Buy APIs                                                                     | eBay-Partner-Network-Freigabe                                          | später                                        |
| 4.7 | Marktwert des eigenen Autos (täglich), Preistrend je Modell, Wertverlust-Prognose | lizenzierte Daten wie 4.3                                              | Wettbewerb W9; nach 4.3                       |

## Etappe 5 – Reichweite und Einnahmen

| #   | Feature                                                                                                   | Aufwand       | Anmerkung                                                                  |
| --- | --------------------------------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------- |
| 5.1 | AdSense aktivieren                                                                                        | –             | Google-Prüfung, dann `ADSENSE_CLIENT`/`ADSENSE_SLOT`                       |
| 5.2 | Datenschutzfreundliches Werbenetz hinter `AdSlot`                                                         | M             | Alternative zu AdSense                                                     |
| 5.3 | Affiliate (Gebrauchtwagencheck, Versicherungs-/Kreditvergleich)                                           | S–M           | ohne Anwalt, nach gründlicher Recherche zu § 34d / § 34c GewO (15.10.2026) |
| 5.4 | SEO: weitere Ratgeber und interne Links (Teil 1 erledigt: Ummelden, Rückrufe, Autokosten; Verkauf in #30) | M             | passt zu Etappe 1–3                                                        |
| 5.5 | PWA (installierbar, Checkliste offline)                                                                   | S–M           | native App erst bei Bedarf                                                 |
| 5.6 | Übersichtsseiten aus dem Modellwissen („Gute Gebrauchte bis 10.000 €“, Familienauto, Stadtauto, Elektro)  | S–M           | Wettbewerb W10; ohne Inserate, mit Berater und Deeplinks                   |
| 5.7 | Weitere Ratgeber: Gewährleistung beim Händler, Unfallwagen, Import, Versicherung                          | S je Ratgeber | Wettbewerb W11; Teil von 5.4                                               |
| 5.8 | Partner für „Was ist mein Auto wert?“, Verkauf an Händler, Leasing                                        | S             | Wettbewerb W12; als Affiliate-Link nach 5.3                                |

## Etappe 6 – Weitere Kategorien

Verträge und Datenbank sind für weitere Kategorien vorbereitet. Der Betreiber hat weitere Kategorien am
15.10.2026 freigegeben; sie kommen nach Etappe 1–3. Naheliegend sind Motorräder, Wohnmobile/Wohnwagen und
Transporter (Wettbewerb W13). Seit der Neuausrichtung (17.12.2026) erst, wenn der Kern Nutzer hat.

## Wettbewerbsabgleich (16.10.2026)

Abgleich mit AutoUncle (deutscher App-Store-Text und autouncle.ch/llms.txt), 12Gebrauchtwagen.de, Automarkt.de und Das Parking – nur öffentliche Info-Seiten,
App-Store-Texte und Presseberichte, keine Such- oder Inseratsseiten. autouncle.de blockt direkte Abrufe. Die Kernfunktionen der Wettbewerber (Marktpreis-Bewertung,
Preisverlauf, Suchaufträge für neue Inserate) brauchen Marktplatz- oder lizenzierte Daten und bleiben in
Etappe 4 (4.3, 4.4, 4.7).

| #   | Funktion beim Wettbewerb                         | Quelle                                                                                                         |
| --- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| W1  | Finanzierung und Leasing                         | https://www.12gebrauchtwagen.de/                                                                               |
| W2  | Preisentwicklung je Inserat                      | https://apps.apple.com/de/app/autouncle-gebrauchtwagen/id533433816, https://www.dasparking.de/pro-bereich.html |
| W3  | Standzeit („Days on Market“)                     | https://autouncle.ch/llms.txt                                                                                  |
| W4  | Favoriten teilen                                 | https://apps.apple.com/de/app/autouncle-gebrauchtwagen/id533433816                                             |
| W5  | Inserat melden (Betrug, verkauft)                | https://www.dasparking.de/                                                                                     |
| W6  | Umkreissuche, EU-weite Suche                     | https://www.automarkt.de/, https://www.dasparking.de/uber-uns.html                                             |
| W7  | Inserieren über einen Partner-Marktplatz         | https://www.automarkt.de/gebrauchtwagen/auto-kostenlos-inserieren/, https://www.dasparking.de/pro-bereich.html |
| W8  | Push-Benachrichtigungen in der App               | https://apps.apple.com/de/app/autouncle-gebrauchtwagen/id533433816                                             |
| W9  | Marktwert, Preistrends je Modell                 | https://autouncle.ch/llms.txt, https://www.dasparking.de/uber-uns.html                                         |
| W10 | Übersichtsseiten nach Budget und Fahrzeugart     | https://www.12gebrauchtwagen.de/                                                                               |
| W11 | Ratgeber (Import, Gewährleistung, Unfallwagen …) | https://www.12gebrauchtwagen.de/ratgeber                                                                       |
| W12 | Autobewertung und Verkauf über Partner           | https://www.12gebrauchtwagen.de/autoverkauf, https://www.automarkt.de/                                         |
| W13 | Motorräder, Wohnmobile, Nutzfahrzeuge            | https://www.automarkt.de/                                                                                      |

## Querschnitt

- Rechtstexte: keine anwaltliche Prüfung; 2.3, 3.2 und 5.3 nach gründlicher Recherche (Entscheidungen vom
  15.10.2026).
- Jedes Feature: Tests (Unit, Integration, E2E, axe), Datenschutzerklärung und FAQ anpassen.
- Nutzung mit der vorhandenen First-Party-Analytik messen und danach priorisieren.

## Reihenfolge

Seit 17.12.2026: Phase 0 → Schwelle 1 → Phase 1 → Schwelle 2 → Phase 2 → Schwelle 3 → Phase 3. Gebaut wird
nur, was Schwelle 1 erreicht; erreichen beide Testseiten sie und hat die Akku-Seite die höhere Klickrate, kommt
Phase 2 vor Phase 1 (die Reihenfolge danach entscheidet der Betreiber). Verfehlen beide Testseiten Schwelle 1:
Kanäle und Partner statt neuer Funktionen.

Bis 16.12.2026: 0 → 2.1 + 2.4 → 1.1/1.2 → 2.2 → 3.1/3.2 → Rest; 0.3 läuft im Hintergrund mit. Neue
Features gehen vor mehr Modellwissen.
