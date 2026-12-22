# Phase 0: Besucher für die Testseiten

Phase 0 misst, ob zwei geplante Funktionen gebraucht werden, bevor wir sie bauen. Dafür gibt es zwei
Testseiten – kurze Ratgeber mit einem Kasten „In Arbeit“ und einem Knopf „Starten“, der nur „Kommt
bald“ sagt:

| Seite                                                                                        | Geplante Funktion     |
| -------------------------------------------------------------------------------------------- | --------------------- |
| [kaufcheck-app.de/privat-kaufen-verkaufen](https://kaufcheck-app.de/privat-kaufen-verkaufen) | gemeinsamer Kauf-Raum |
| [kaufcheck-app.de/e-auto-akku](https://kaufcheck-app.de/e-auto-akku)                         | Akku-Lotse (gebaut)   |

**Stand 22.12.2026, später am Tag:** Du lässt beide Funktionen ohne das Ziel unten bauen, zuerst den
Akku-Lotsen, danach den Privatkauf-Begleiter. Die Akku-Seite ist damit keine Testseite mehr: Dort
steht jetzt der Akku-Lotse, und weder Aufrufe noch Kanäle werden gezählt, nur „Akku-Lotse genutzt“
und kopierte Fragen (ohne Kanal). Die Privatkauf-Seite zählt weiter, bis der Begleiter steht.

**Stand 22.12.2026:** Du schaltest keine Anzeigen. Die Seiten sind deshalb öffentlich wie die
übrigen Ratgeber: Suchmaschinen dürfen sie aufnehmen, sie stehen in der Sitemap und sind in Menü,
Fußzeile und unter „Weitere Ratgeber“ verlinkt (vorher `noindex`). Ein gutes Ranking in
Suchmaschinen dauert Monate; schneller geht es mit Forenbeiträgen und sozialen Medien. Der Abschnitt zu Suchanzeigen
bleibt als Vorlage, falls du es dir anders überlegst. **Nichts ist gepostet** – ob und wo,
entscheidest du.

## Ziel und Messung

- **Ziel je Seite:** mindestens 300 Aufrufe und mindestens 10 % Klicks auf „Starten“ (gilt seit
  dem 22.12.2026 nur noch als Hinweis, siehe oben).
- **Verfehlen beide Seiten das Ziel,** arbeiten wir zuerst an Kanälen und Partnern statt an neuen
  Funktionen (siehe unten).
- **Wo du es siehst:** `/betreiber/zahlen`, Abschnitt „Testseiten“: Aufrufe, Klicks und Klickrate je
  Seite und Kanal, seit Beginn des Tests. „Zahlen kopieren“ gibt alles als Text.
- **Kanal im Link:** Hänge `?k=anzeige`, `?k=forum` oder `?k=social` an den Link, sonst zählt der
  Besuch als „Direkt“ – auch Besuche aus Suchmaschinen und von anderen KaufCheck-Seiten. Beispiel:
  `https://kaufcheck-app.de/privat-kaufen-verkaufen?k=forum`.
- **Was fehlt:** Browser mit „Do Not Track“ oder „Global Privacy Control“ und Crawler zählen nicht.
  Deine eigenen Besuche zählen mit, außer du öffnest die Seiten mit „Do Not Track“. Wer will, kann
  die Zähler fälschen.
- **Ende des Kastens:** Wird eine Funktion nicht gebaut, kommt der Kasten „In Arbeit“ von der Seite;
  der Ratgeber bleibt.

## Suchanzeigen (Google Ads)

> **Nicht verfolgt:** Du hast dich am 22.12.2026 gegen Anzeigen entschieden. Der Abschnitt bleibt
> als Vorlage.

### Was die Regeln verlangen

- Die Zielseite muss Nutzern einen eigenen Wert bieten: „ad destinations must offer unique value to
  users“. Abgelehnt werden unter anderem „Destinations that display a message of the destination not
  providing any services“ ([Google: Destination requirements](https://support.google.com/adspolicy/answer/6368661)).
  Deshalb sind beide Testseiten echte Ratgeber und nicht nur „Kommt bald“.
- Eine Anzeige darf nichts versprechen, was es nicht gibt: „Promising products, services, or
  promotional offers in the ad that are unavailable“ ist nicht erlaubt
  ([Google: Unavailable offers](https://support.google.com/adspolicy/answer/15937063)). **Die
  Anzeigen werben deshalb nur für den Ratgeber**, nie für „Akku-Lotse“ oder „Kauf-Raum“.
- Wir nennen in den Anzeigen keine fremden Marken (ADAC, Aviloo), auch wenn die Ratgeber sie als
  Quelle zitieren.

### Format

Responsive Suchanzeigen: 3 bis 15 Anzeigentitel mit höchstens 30 Zeichen, 2 bis 4 Beschreibungen mit
höchstens 90 Zeichen, zwei Pfadfelder mit höchstens 15 Zeichen
([Google: About responsive search ads](https://support.google.com/google-ads/answer/7684791)). Die
Entwürfe unten halten das ein (Zeichen gezählt).

### Entwurf: Akku-Ratgeber

- **Finale URL:** `https://kaufcheck-app.de/e-auto-akku?k=anzeige`
- **Pfad:** `kaufcheck-app.de/E-Auto/Akku`
- **Anzeigentitel:** „E-Auto gebraucht: Akku-Tipps“ · „Akku-Garantie beim E-Auto“ · „Akkuzustand
  (SoH) einordnen“ · „Richtwerte zum Akkuzustand“ · „Akku-Tests kurz erklärt“ · „Fragen an den
  Verkäufer“ · „Kostenloser Ratgeber“ · „Ratgeber: gebrauchtes E-Auto“
- **Beschreibungen:**
  - „Akku-Garantie, Richtwerte zum Akkuzustand und Akku-Tests – kurz erklärt, mit Quellen.“
  - „Was du den Verkäufer zum Akku fragst und was in den Kaufvertrag gehört.“
- **Suchbegriffe (Vorschlag, Wortgruppe):** gebrauchtes e-auto akku · e-auto akku zustand prüfen ·
  soh e-auto · batteriezertifikat e-auto · akku garantie elektroauto gebraucht · e-auto gebraucht
  kaufen worauf achten
- **Ausschließende Begriffe (Vorschlag):** neuwagen · leasing · akku kaufen · akku tauschen

### Entwurf: Privatkauf-Ratgeber

- **Finale URL:** `https://kaufcheck-app.de/privat-kaufen-verkaufen?k=anzeige`
- **Pfad:** `kaufcheck-app.de/Privatkauf/Ratgeber`
- **Anzeigentitel:** „Ratgeber: Auto privat kaufen“ · „Auto privat verkaufen: Tipps“ · „Tipps zur sicheren
  Bezahlung“ · „Betrugsmaschen erkennen“ · „Übergabe mit Protokoll“ · „Sicher bis zur Ummeldung“
  · „Kostenloser Ratgeber“ · „Privatkauf in sechs Schritten“
- **Beschreibungen:**
  - „Inserat, Vertrag, Bezahlung, Übergabe, Ummeldung: worauf Käufer und Verkäufer achten.“
  - „Typische Betrugsmaschen erkennen und das Geld sicher übergeben – mit Quellen.“
- **Suchbegriffe (Vorschlag, Wortgruppe):** auto privat verkaufen sicher · auto privat kaufen worauf
  achten · auto privat verkaufen bezahlung · auto privat verkaufen betrug · übergabe auto privat
- **Ausschließende Begriffe (Vorschlag):** händler · ankauf · wir kaufen dein auto · leasing

### Budget

Klickpreise und Suchvolumen kenne ich nicht und rate sie nicht. Der Keyword-Planer in Google Ads
zeigt beides: „View estimates on the number of searches a keyword gets each month“ und „View the
average cost for your ad to show on searches for a keyword“; dafür muss das Konto mit
Zahlungsdaten eingerichtet sein
([Google: Use Keyword Planner](https://support.google.com/google-ads/answer/7337243)).

So rechnest du:

1. **Klicks je Seite** = 300 ÷ Anteil der gezählten Besuche. Den Anteil kennen wir am Anfang nicht
   (Do Not Track, Blocker, Abbrüche vor dem Laden); rechne mit einem Puffer, zum Beispiel 300 ÷ 0,8 = 375. Nach zwei, drei Tagen kennst du ihn: Aufrufe in der Zeile „Anzeige“ ÷ Klicks in Google Ads.
   Dann rechne neu.
2. **Budget je Seite** = Klicks × durchschnittlicher Klickpreis aus dem Keyword-Planer.
3. **Tagesbudget** = Budget ÷ Laufzeit in Tagen (zum Beispiel 21 Tage).

Google darf an einem Tag bis zum Doppelten des Tagesbudgets ausgeben, im Monat aber höchstens das
30,4-Fache: „your campaign might spend up to twice your average daily budget“ und „no more than 30.4
times your average daily budget“
([Google: About overdelivery](https://support.google.com/google-ads/answer/2375423)). Pausiere die
Kampagne einer Seite, sobald diese Seite insgesamt 300 Aufrufe hat (Zeile „Gesamt“ in
`/betreiber/zahlen`).

### Einstellungen (beim Anlegen prüfen)

- **Je Seite eine eigene Kampagne** mit eigenem Tagesbudget. Teilen sich beide Seiten eine Kampagne,
  kann Google das Budget fast ganz auf eine Seite lenken.
- **Netzwerk:** nur die Google-Suche; Displaynetzwerk und Suchnetzwerk-Partner aus. Sonst landen
  Klicks von anderen Seiten in der Zeile „Anzeige“ und im Budget.
- **Standort und Sprache:** Deutschland, nur Personen, die sich dort aufhalten; Sprache Deutsch. Die
  Ratgeber gelten für deutsches Recht (Zulassung, Kfz-Steuer).

Die Standardwerte von Google habe ich nicht geprüft; schau sie beim Anlegen nach.

### Datenschutz und Technik

- Wir bauen kein Google-Tag und keine Conversion-Messung ein; gemessen wird nur mit der eigenen,
  cookielosen Statistik. Am Cookie-Hinweis ändert sich nichts.
- Google hängt bei aktivem Auto-Tagging einen Parameter an die Zielseite: „the final URL will look like
  `www.example.com/?gclid=123xyz`“; Auto-Tagging ist bei neuen Konten an
  ([Google: About auto-tagging](https://support.google.com/google-ads/answer/3095550)). Die Statistik
  und das Server-Log von KaufCheck speichern ihn nicht; gezählt werden nur Seite und Kanal.

## Foren und Communitys

Ein Beitrag in einem Forum erreicht genau die Leute, um die es geht, kostet nichts und bringt
ehrliche Antworten. Er ist aber Eigenwerbung, und viele Foren verbieten die. Deshalb: Regeln lesen,
im Zweifel die Moderation vorher fragen, offen schreiben, dass du KaufCheck entwickelst, und um
Rückmeldung bitten statt zu werben.

KaufCheck ist ein kommerzielles Angebot (KaufCheck Pro, Werbung, Partnerlinks). Ein Beitrag über die
eigene Seite ist deshalb eine geschäftliche Handlung, und deren Zweck muss erkennbar sein: „Unlauter
handelt auch, wer den kommerziellen Zweck einer geschäftlichen Handlung nicht kenntlich macht, sofern
sich dieser nicht unmittelbar aus den Umständen ergibt, …“ (§ 5a Abs. 4 UWG,
[buzer.de](https://www.buzer.de/5a_UWG.htm); die amtliche Seite gesetze-im-internet.de war nicht
erreichbar). Die Entwürfe sagen das deshalb offen. Im Zweifel lass es rechtlich prüfen.

### Was ich über die Regeln weiß

| Forum                                                                        | Stand                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Elektroauto-News](https://www.elektroauto-news.net/netiquette) (Kommentare) | Nicht geeignet. Die Netiquette verbietet die Nutzung „als Werbefläche für andere Webseiten, Dienste oder Kampagnen, für Marketing“.                                                                                                                                                                                  |
| [GoingElectric](https://www.goingelectric.de/forum/)                         | Auf der Übersicht fand ich keine Forenregeln. Im Bereich „Intern“ steht ein Thema „Frage an die Moderation: Darf ich als Entwickler zu meiner kostenlosen Ladeplanung fragen?“ ([Link](https://www.goingelectric.de/forum/viewtopic.php?p=2460763#p2460763), nicht gelesen). Dort also zuerst die Moderation fragen. |
| motor-talk, TFF-Forum, Reddit                                                | Die Regeln ließen sich nicht automatisch abrufen (gesperrt). Bitte vor dem Posten selbst lesen.                                                                                                                                                                                                                      |

### Entwurf A: E-Auto-Forum

Link: `https://kaufcheck-app.de/e-auto-akku` (seit dem 22.12.2026 ohne Kanal: die Seite zählt keine
Besuche mehr, nur wie oft der Akku-Lotse genutzt wird und Fragen kopiert werden)

> **Akku beim gebrauchten E-Auto: Garantie je Modell nachschlagen – Feedback gesucht**
>
> Hallo zusammen, ich entwickle KaufCheck, eine Seite rund um den Gebrauchtwagenkauf (Offenlegung:
> mein eigenes Angebot; vieles ist bis zu einer Monatsgrenze kostenlos, es gibt auch ein bezahltes
> Pro-Abo, Werbung und Partnerlinks). Für gebrauchte E-Autos gibt es jetzt einen kostenlosen
> „Akku-Lotsen“: Modell wählen, dann seht ihr die Akku-Garantie des Herstellers mit Quelle und
> Stand, ob sie ab der Erstzulassung gerechnet noch läuft, wie ein genannter Akkuzustand (SoH) zu
> den Richtwerten des ADAC passt, und Fragen an den Verkäufer – https://kaufcheck-app.de/e-auto-akku
>
> Zwei Fragen an euch:
>
> 1. Stimmt eine Angabe zu eurem Modell nicht, oder fehlt eine neuere Quelle?
> 2. Was müsste der Akku-Lotse noch können, damit er euch beim Gebrauchtkauf hilft?
>
> Danke für ehrliche Antworten, auch wenn sie „brauche ich nicht“ lauten.

### Entwurf B: allgemeines Auto-Forum

Link mit Kanal: `https://kaufcheck-app.de/privat-kaufen-verkaufen?k=forum`

> **Privatverkauf: Vertrag, Bezahlung und Übergabe gemeinsam an einem Ort – sinnvoll?**
>
> Hallo zusammen, ich entwickle KaufCheck, eine Seite rund um den Gebrauchtwagenkauf (Offenlegung:
> mein eigenes Angebot; vieles ist bis zu einer Monatsgrenze kostenlos, es gibt auch ein bezahltes
> Pro-Abo, Werbung und Partnerlinks). Für den privaten Kauf und Verkauf habe ich einen kurzen, kostenlosen
> Ratgeber geschrieben: Ablauf, sichere Bezahlung, typische Betrugsmaschen, Übergabe und Ummeldung –
> https://kaufcheck-app.de/privat-kaufen-verkaufen?k=forum
>
> Ich überlege, einen gemeinsamen „Kauf-Raum“ für Käufer und Verkäufer zu bauen: beide sehen
> dieselben Fahrzeugdaten und Fragen, füllen den Kaufvertrag zusammen aus und bestätigen die
> Übergabe in einem gemeinsamen Protokoll; die andere Seite braucht nur einen Link, kein Konto. KaufCheck würde
> dabei nie Geld annehmen oder weiterleiten. Den Kauf-Raum gibt es noch nicht.
>
> Meine Fragen:
>
> 1. Was ist für euch beim Privatverkauf am mühsamsten oder am riskantesten?
> 2. Würdet ihr so etwas nutzen, oder reichen Kaufvertrag auf Papier und Bargeld?
>
> Danke für ehrliche Antworten.

Für soziale Medien gelten dieselben Texte mit `?k=social` im Link, samt Offenlegung.

### Regeln für beide

- Ein Beitrag je Forum, im passenden Bereich; keine Wiederholungen in anderen Themen.
- Auf Antworten eingehen, auch auf kritische; nichts schönreden.
- Keine Fremdmarken als Köder, keine erfundenen Erfahrungen, keine zweiten Konten.

## Wenn beide Seiten das Ziel verfehlen

Dann liegt es eher an der Reichweite als am Bedarf, oder der Bedarf ist zu klein für eine eigene
Funktion. Statt neuer Funktionen prüfen wir dann Kanäle und Partner, zum Beispiel:

- Anbieter von Akku-Tests oder Prüfdiensten, die Käufer ohnehin erreichen;
- Ratgeber-Seiten und Vereine, die auf die KaufCheck-Ratgeber verlinken könnten;
- die bestehenden Partnerlinks (Versicherungsvergleich, Fahrzeughistorie) auf den meistbesuchten
  Seiten.

Das sind Ideen, keine geprüften Zusagen; jeder Partner braucht vorher eine eigene Recherche.

## Was du entscheidest

1. **Anzeigen:** entschieden am 22.12.2026 – keine.
2. **Texte für Anzeigen:** entfällt.
3. **Foren:** wo, und ob du die Moderation vorher fragst. Du postest selbst, mit der Offenlegung aus
   den Entwürfen (eigenes Angebot, Pro-Abo, Werbung, Partnerlinks); ob unter deinem Namen,
   entscheidest du.
4. **Knopf:** „Starten“ bleibt wie im Plan. Die Alternative „Das würde ich nutzen“ wäre noch
   eindeutiger, misst aber etwas anderes als vereinbart.
