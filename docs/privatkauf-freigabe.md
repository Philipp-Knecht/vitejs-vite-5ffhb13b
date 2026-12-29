# Privatkauf-Begleiter: Freigabe der Rechtstexte

Stand: 29. Dezember 2026. Entwurf, nicht anwaltlich geprüft.

## Worum es geht

Der Privatkauf-Begleiter (gemeinsamer Kauf unter `/kauf`) ist in Produktion standardmäßig aus,
solange `PRIVATE_SALE_ENABLED` nicht gesetzt ist. Er geht erst live, wenn du die Texte unten gelesen
(oder prüfen lassen) und freigegeben hast (DECISIONS.md, „Privatkauf-Begleiter: Freigabe“). Mit dem
Schalter erscheinen in Produktion:

- der gemeinsame Kauf selbst (`/kauf`, `/kauf/einladung`, `/kauf/<id>`);
- die Nutzungsbedingungen unter `/kauf/bedingungen`;
- in der Datenschutzerklärung der Abschnitt „Gemeinsamer Kauf (Privatkauf-Begleiter)“, bei den
  Cookies der Eintrag `kc_sale` und je ein Halbsatz unter „Grundsatz“ und beim Kaufvertrag;
- vor „Kauf anlegen und Link erhalten“ und vor „Einladung annehmen“ je ein Hinweis mit Links auf
  beide Texte;
- auf `/privat-kaufen-verkaufen` statt des Kastens „In Arbeit“ ein Einstieg in den gemeinsamen Kauf
  und statt „Was wir bauen“ ein Abschnitt „Der gemeinsame Kauf“; Aufrufe und Klicks zählt die Seite
  dann nicht mehr, und die Datenschutzerklärung beschreibt diese Zählung unter „Nutzungsstatistik“
  in der Vergangenheit. Die Zahlen der Testseite unter `/betreiber/zahlen` bleiben danach stehen.
  Die vorgerenderte Fassung der Seite, die etwa Link-Vorschauen ohne JavaScript zeigen, behält den
  Kasten „In Arbeit“; im Browser wechselt er, sobald die Seite geladen ist;
- unter „Nutzungsstatistik“ ein Satz dazu, was im gemeinsamen Kauf gezählt wird: dass ein Kauf
  angelegt wurde, dass zum ersten Mal eine andere Seite beigetreten ist und dass die Übergabe
  abgeschlossen wurde (für Schwelle 2 auf `/betreiber/zahlen`).

Die AGB für KaufCheck Pro bleiben unverändert. Sie gelten nach ihrem § 1 Abs. 4 nicht für die
kostenlose Nutzung; deshalb hat der gemeinsame Kauf eigene Nutzungsbedingungen.

## Offene Punkte zum Prüfen

Diese Punkte sind so gebaut oder formuliert wie beschrieben, rechtlich aber nicht geprüft:

1. **Haftung (§ 8):** wie in den Pro-AGB übernommen. Ob für einen kostenlosen Dienst eine andere
   Regel besser passt, ist offen.
2. **Änderungen (§ 7 Abs. 2):** nach dem Muster der Pro-AGB mit triftigem Grund und Zumutbarkeit; ob
   das für § 308 Nr. 4 BGB reicht, ist offen. Die Regeln für digitale Produkte (§§ 327 ff. BGB)
   gelten nicht, wenn wir die Daten nur für den Dienst selbst verarbeiten (§ 327 Abs. 3 mit § 312
   Abs. 1a Satz 2 BGB); so ist es gebaut.
3. **Einstellen (§ 7 Abs. 3):** Die Bedingungen versprechen eine Ankündigung mindestens 30 Tage
   vorher, in der Käufe weiter offen bleiben, außer ein wichtiger Grund wie eine Sicherheitslücke,
   Missbrauch oder eine behördliche Anordnung zwingt zu sofortigem Handeln. Die Ankündigung gibt es
   noch nicht; siehe „Ausschalten nach dem Start“.
4. **Einbeziehung:** Die Bedingungen werden mit einem Hinweis direkt vor dem Knopf einbezogen, ohne
   Haken zum Ankreuzen. Welche Fassung bei einem Kauf galt, speichern wir nicht.
5. **Weitere Personen:** Der Verkäufer kann den eingetragenen Halter angeben, jede Seite einen
   Vertreter. Wir können diese Personen nicht selbst informieren; die Erklärung stützt sich auf Art.
   14 Abs. 5 lit. b DSGVO.
6. **Nachweis nach dem Verlassen:** Ist die Übergabe abgeschlossen, bleibt sie bis zur Löschung des
   Kaufs (30 Tage nach der Übergabe), auch wenn die eingeladene Seite geht. Grundlage ist das
   berechtigte Interesse beider Seiten. Einen Widerspruch (Art. 21 DSGVO) müsstest du von Hand
   bearbeiten.
7. **Digital Services Act:** Im gemeinsamen Kauf speichern wir, was die Seiten eintragen, und zeigen
   es der anderen Seite; KaufCheck dürfte damit insoweit ein Hostingdienst sein (Art. 3 lit. g iii
   DSA). Die Bedingungen nennen dafür eine Kontaktstelle (§ 1 Abs. 2), die Regeln für Einträge samt
   der automatischen Prüfung des Namens (§ 5 Abs. 2), einen Meldeweg über die Kontaktdaten (§ 5 Abs. 3) und eine Begründung bei Maßnahmen (§ 5 Abs. 4), nach Art. 12, 14, 16 und 17 DSA. Ob das
   genügt, etwa ohne eigenes Meldeformular, ist offen.
8. **Maßnahmen bei Verstößen (§ 5 Abs. 4):** Dafür gibt es keinen Knopf; Einträge entfernen, eine
   Seite sperren oder den Kauf löschen müsstest du in der Datenbank.
9. **Volljährigkeit (§ 1 Abs. 4):** wird nicht technisch geprüft.
10. **Privat oder gewerblich (§ 2 Abs. 3):** Ob etwa eine selbständig tätige Person, die ihren
    Firmenwagen verkauft, als Unternehmer gilt, entscheidet der Einzelfall; die Bedingungen nennen
    nur Händler und Unternehmen.
11. **Rechtsdienstleistung:** Der Vertrag entsteht aus festen Bausteinen (BGH, 9.9.2021, I ZR
    113/20, siehe DECISIONS.md); dass auch die allgemeinen Hinweise im Kauf, etwa zu den Schritten
    nach der Übergabe, keine Rechtsdienstleistung sind, ist nicht geprüft.
12. **Streitbeilegung (§ 10):** Satz aus den Pro-AGB übernommen.
13. **Backups:** Ob Sicherungen der Datenbank gelöschte Käufe noch eine Zeit lang enthalten, sagt
    die Datenschutzerklärung nicht – wie bisher für alle Daten.

## So schaltest du den Begleiter frei

1. Im Render-Dashboard den Web-Dienst von KaufCheck öffnen und den Reiter „Environment“ wählen.
2. `PRIVATE_SALE_ENABLED` mit dem Wert `true` anlegen und mit „Save and deploy“ speichern. „Save
   only“ übernimmt den Wert erst beim nächsten Deploy; ein neuer Build ist nicht nötig, weil die
   Seite den Schalter beim Laden vom Server abfragt. Achte auf die Schreibweise: Ein Wert, den der
   Server nicht als ja oder nein versteht, hält ihn beim Start an.
3. Mir Bescheid geben: Ich mache dann den Live-Check, mit „Do Not Track“, damit er nicht für
   Schwelle 2 mitzählt. Eigene Testkäufe ohne „Do Not Track“ zählen mit.

## Ausschalten nach dem Start

Einfach `false` setzen geht technisch, hat nach dem Start aber Folgen:

- Laufende Käufe sind sofort nicht mehr erreichbar: kein PDF, kein Verlassen, kein Löschen.
  Gespeichert bleiben sie trotzdem, bis ihre Frist abläuft (höchstens 90 Tage).
- Der Abschnitt in der Datenschutzerklärung und die Nutzungsbedingungen verschwinden, solange diese
  Daten noch da sind.
- Offene Seiten zeigen die Käufe als gelöscht, und Gäste verlieren sie aus der Liste in ihrem
  Browser.
- Außer im Notfall widerspricht das § 7 Abs. 3 der Bedingungen (Ankündigung 30 Tage vorher).

Soll der Begleiter eingestellt werden, sag mir vorher Bescheid: Dann baue ich zuerst einen
Auslaufmodus mit Ankündigung im Kauf, ohne neue Käufe, mit lesbaren bestehenden Käufen und
sichtbaren Texten; ausgeschaltet wird frühestens 30 Tage später. Direkt ausschalten solltest du nur
im Notfall, etwa bei Missbrauch, mit den Folgen oben.

## Wortlaut zum Lesen

Maßgeblich ist der Code (`packages/shared/src/legal/private-sale-terms.ts` und
`apps/web/src/pages/legal/LegalPages.tsx`); dies ist ein Auszug vom 29. Dezember 2026. Name,
Anschrift und E-Mail kommen aus dem Impressum.

### Nutzungsbedingungen für den gemeinsamen Kauf

Stand: 24. Dezember 2026

#### § 1 Geltungsbereich und Anbieter

(1) Diese Nutzungsbedingungen gelten für den gemeinsamen Kauf (Privatkauf-Begleiter) unter
https://kaufcheck-app.de/kauf – für die Seite, die einen Kauf anlegt, und für die eingeladene Seite.

(2) Anbieter ist [Name aus dem Impressum], [Anschrift], E-Mail: [E-Mail] („wir“). Über diese
Kontaktdaten erreichst du uns auch mit Fragen und Beschwerden.

(3) Der gemeinsame Kauf ist kostenlos. Die Allgemeinen Geschäftsbedingungen für KaufCheck Pro gelten
für ihn nicht.

(4) Nutzen kann den gemeinsamen Kauf, wer volljährig ist.

#### § 2 Was der gemeinsame Kauf ist

(1) Verkäufer und Käufer gehen damit einen privaten Autokauf zusammen durch: Jede Seite füllt ihren
Teil eines Kaufvertrags aus, der Käufer stellt Fragen aus einer festen Liste und der Verkäufer
beantwortet sie, beide halten die Übergabe fest, und danach hakt jede Seite ihre Schritte ab. Den
Vertrag kann jede Seite als PDF erstellen, ausdrucken und unterschreiben.

(2) Den Kaufvertrag schließen allein Verkäufer und Käufer miteinander, zum Beispiel indem sie den
ausgedruckten Vertrag unterschreiben.

(3) Der gemeinsame Kauf ist für den Kauf eines gebrauchten Autos zwischen Privatleuten gedacht.
Verkauft ein Händler oder Unternehmen an eine Privatperson, passt der Vertrag nicht: Die
Gewährleistung darf dann nicht ausgeschlossen werden (§ 476 BGB).

(4) Der Vertrag entsteht aus festen Bausteinen und euren Angaben. Wir prüfen weder euren Einzelfall
noch eure Angaben, die Personen oder das Auto, und wir beraten nicht rechtlich. Hinweise im
gemeinsamen Kauf, etwa zu den Schritten nach der Übergabe, sind allgemein gehalten; ob sie auf euren
Fall passen, entscheidet ihr selbst.

#### § 3 Keine Vermittlung, keine Zahlung

(1) Wir sind nicht Partei des Kaufvertrags, vermitteln keine Käufe und handeln für keine Seite. Für
das Auto, die Angaben dazu und die Erfüllung des Kaufvertrags sind allein Verkäufer und Käufer
verantwortlich.

(2) Für einen Kauf zwischen euch nehmen wir nie Geld an, leiten keines weiter, arbeiten mit keinem
Treuhanddienst zusammen und fragen nie nach Bank- oder Kartendaten. Verlangt jemand im Zusammenhang
mit einem Kauf in unserem Namen eine Zahlung oder schickt einen Link zu einer Zahlungsseite, ist das
Betrug.

#### § 4 Zugang

(1) Wer einen Kauf anlegt, braucht ein KaufCheck-Konto und lädt die andere Seite mit einem Link ein.
Der Link gilt 14 Tage und für eine Person. Die eingeladene Seite braucht kein Konto: Ihr Browser
erhält beim Beitritt einen Schlüssel, der nur für diesen Kauf und nur in diesem Browser gilt.
Löschst du dort die Cookies oder wechselst du das Gerät, kommst du nicht mehr in den Kauf; bis zum
Abschluss der Übergabe kann dich die andere Seite neu einladen, danach nicht mehr. Dafür entfernt
sie dich zuerst; was du eingetragen hast, ist dann gelöscht. Bewahre das PDF des Vertrags deshalb
selbst auf.

(2) Wer den Link hat, kann beitreten. Gib ihn deshalb nur der anderen Seite des Kaufs. Echte Links
zu einem Kauf beginnen immer mit https://kaufcheck-app.de/kauf/.

(3) Die eingeladene Seite kann den Kauf jederzeit verlassen. Bis zum Abschluss der Übergabe kann die
Seite, die den Kauf angelegt hat, sie auch entfernen und dann jemand anderen einladen. Den ganzen
Kauf löschen kann nur, wer ihn angelegt hat.

#### § 5 Deine Angaben

(1) Trag nur ein, was stimmt. Angaben zu anderen Personen, etwa zum eingetragenen Halter oder zu
einem Vertreter, trägst du nur ein, soweit du das darfst.

(2) Was du einträgst, sieht die andere Seite. Nutze den gemeinsamen Kauf nur für diesen Kauf:

- keine Links zu anderen Seiten, keine Werbung und keine Zahlungsaufforderungen in den Textfeldern,
- nichts, womit du jemanden täuschen, unter Druck setzen oder von KaufCheck weglocken willst.

Den Namen des Kaufs sieht schon, wer nur den Einladungslink hat. Links, E-Mail-Adressen und
Telefonnummern darin lehnt unser Server deshalb automatisch ab.

(3) Verstößt ein Eintrag gegen diese Regeln oder gegen Gesetze, etwa ein Link zu einer gefälschten
Zahlungsseite, kannst du ihn uns über die Kontaktdaten in § 1 Abs. 2 melden, am besten mit dem Link
zum Kauf und einer kurzen Begründung. Wir prüfen jede Meldung und sagen dir, wie wir entschieden
haben.

(4) Verstößt jemand gegen diese Regeln oder gegen Gesetze, dürfen wir seine Einträge entfernen, den
Zugang seiner Seite sperren oder, wenn das nicht reicht, den Kauf löschen. Wen eine solche Maßnahme
trifft, dem nennen wir die Gründe, soweit wir ihn erreichen können.

(5) Auch Antworten auf die Fragen des Käufers und Einträge zur Übergabe können rechtlich zählen,
wenn sie nicht im Vertrag stehen. Der gemeinsame Kauf weist an diesen Stellen darauf hin.

#### § 6 Speicherdauer

(1) Wir löschen jeden Kauf mit allem, was darin steht, 30 Tage nach dem Abschluss der Übergabe,
spätestens aber 90 Tage nach der letzten Änderung durch eine Seite. Wer den Kauf angelegt hat, kann
ihn vorher löschen; mit seinem Konto wird der Kauf ebenfalls gelöscht.

(2) Bewahre das PDF des Vertrags und deine Unterlagen selbst auf. Nach der Löschung stellen wir
nichts davon wieder her.

(3) Was wir speichern, wer was sieht und was beim Verlassen eines Kaufs gelöscht wird, steht in der
Datenschutzerklärung unter https://kaufcheck-app.de/datenschutz.

#### § 7 Verfügbarkeit und Änderungen

(1) Wir bemühen uns, den gemeinsamen Kauf ohne Unterbrechung bereitzustellen; einen Anspruch darauf
gibt es nicht. Wartungsarbeiten oder Störungen können ihn vorübergehend unterbrechen.

(2) Wir dürfen den gemeinsamen Kauf ändern, wenn es dafür einen triftigen Grund gibt, etwa neue
technische Entwicklungen, eine geänderte Rechtslage oder geänderte Bedingungen von Dienstleistern,
die wir einsetzen, und wenn die Änderung für dich zumutbar ist. Was ihr schon eingetragen habt,
bleibt bis zur Löschung erhalten.

(3) Stellen wir den gemeinsamen Kauf ein, kündigen wir das mindestens 30 Tage vorher im gemeinsamen
Kauf an. Bis dahin könnt ihr eure Käufe weiter öffnen, das PDF erstellen und einen Kauf verlassen
oder löschen. Zwingt uns ein wichtiger Grund wie eine Sicherheitslücke, Missbrauch oder eine
behördliche Anordnung, sofort zu handeln, informieren wir euch, soweit wir können.

(4) Diese Nutzungsbedingungen ändern wir für einen laufenden Kauf nur, wenn du der Änderung
zustimmst. Ohne deine Zustimmung gelten geänderte Bedingungen nur für neue Käufe.

#### § 8 Haftung

(1) Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei Verletzung des Lebens, des
Körpers oder der Gesundheit, nach dem Produkthaftungsgesetz und soweit wir eine Garantie übernommen
haben.

(2) Verletzen wir leicht fahrlässig eine Pflicht, deren Erfüllung die ordnungsgemäße Nutzung des
gemeinsamen Kaufs überhaupt erst ermöglicht und auf deren Einhaltung du regelmäßig vertrauen darfst
(wesentliche Pflicht), haften wir nur für den vorhersehbaren, typischen Schaden.

(3) Im Übrigen ist unsere Haftung für leicht fahrlässig verursachte Schäden ausgeschlossen. Diese
Beschränkungen gelten auch zugunsten unserer Erfüllungsgehilfen.

(4) Die andere Seite des Kaufs handelt nicht für uns. Für ihre Angaben und ihr Verhalten sind wir
nicht verantwortlich.

#### § 9 Datenschutz

Wie wir die Daten im gemeinsamen Kauf verarbeiten, steht in der Datenschutzerklärung unter
https://kaufcheck-app.de/datenschutz im Abschnitt „Gemeinsamer Kauf“.

#### § 10 Streitbeilegung

Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer
Verbraucherschlichtungsstelle teilzunehmen.

#### § 11 Anwendbares Recht

Es gilt deutsches Recht. Bist du Verbraucherin oder Verbraucher, gilt diese Rechtswahl nur, soweit
dir dadurch nicht der Schutz entzogen wird, den dir die zwingenden Bestimmungen des Rechts des
Staates gewähren, in dem du deinen gewöhnlichen Aufenthalt hast.

### Datenschutzerklärung: Gemeinsamer Kauf (Privatkauf-Begleiter)

Im gemeinsamen Kauf gehen Verkäufer und Käufer einen privaten Autokauf zusammen durch. Eine Seite
legt den Kauf mit ihrem Konto an und lädt die andere mit einem Link ein; die andere Seite braucht
kein Konto. Es gelten die Nutzungsbedingungen für den gemeinsamen Kauf. Zu einem Kauf speichern wir:

- den Namen, den die anlegende Seite dem Kauf gibt (etwa „VW Golf 7“), welche Seite wer ist, wann
  der Kauf angelegt wurde, bis wann die Einladung gilt, wann die andere Seite beigetreten ist und ob
  schon einmal jemand beigetreten war, wann zuletzt etwas geändert und wann die Übergabe
  abgeschlossen wurde;
- den Teil des Kaufvertrags, den jede Seite selbst ausfüllt: Name, Anschrift, Telefonnummer,
  E-Mail-Adresse und gegebenenfalls einen Vertreter; der Verkäufer dazu die Fahrzeugdaten (unter
  anderem Fahrzeug-Identifizierungsnummer, Kennzeichen, die Nummer der Zulassungsbescheinigung Teil
  II und gegebenenfalls den eingetragenen Halter), seine Angaben zu Zustand und Mängeln, Preis und
  Zahlungsart, Termin und Ort der Übergabe sowie weitere Vereinbarungen;
- die Fragen, die der Käufer aus unserer festen Liste auswählt, und die Antworten des Verkäufers mit
  seinen Anmerkungen;
- die Übergabe: die Einträge des Verkäufers (Zeitpunkt, Kilometerstand, Schlüssel, Papiere,
  Bemerkungen und seine Bestätigung, dass der Kaufpreis da ist) und die Bestätigung des Käufers mit
  seiner Anmerkung;
- nach der Übergabe, welche Schritte jede Seite abgehakt hat und wann.

Geburtsdatum und Ausweisnummer speichern wir nicht: Sie kommen nur in das PDF des Vertrags, das dein
Browser erstellt. Nach Bank- oder Kartendaten fragen wir im gemeinsamen Kauf nie. Die Einträge
liegen in unserer Datenbank (siehe „Hosting“). Bis auf den Namen des Kaufs ist freiwillig, was du
einträgst; was leer bleibt, sieht die andere Seite nicht, und im Vertrag bleibt die Stelle frei. Nur
die Übergabe lässt sich ohne bestimmte Angaben nicht festhalten, etwa Datum, Uhrzeit, Kilometerstand
und Schlüssel.

Beide Seiten sehen den Vertrag, die Fragen und Antworten und die Übergabe. Von den abgehakten
Schritten sieht die andere Seite nur die, auf die sie wartet – etwa die Meldung an die
Zulassungsbehörde, nicht die Erstattung der Kfz-Steuer oder „Mein Auto“. Wer den Einladungslink hat,
sieht vor dem Beitritt nur den Namen des Kaufs, als welche Seite er eingeladen ist und bis wann die
Einladung gilt. Eine Einladung gilt 14 Tage und für eine Person; von ihrem Link speichern wir nur
einen Hash.

Den ganzen Kauf mit allen Einträgen löschen wir 30 Tage nach dem Abschluss der Übergabe, spätestens
aber 90 Tage nach der letzten Änderung durch eine Seite. Ab dann ist er nicht mehr abrufbar; aus der
Datenbank entfernt ihn unser Server kurz nach jedem Start und danach alle sechs Stunden. Wer den
Kauf angelegt hat, kann ihn jederzeit löschen; mit seinem Konto wird der Kauf ebenfalls gelöscht.

Verlässt die eingeladene Seite den Kauf oder entfernt die anlegende Seite sie (das geht nur bis zum
Abschluss der Übergabe), löschen wir, was die eingeladene Seite eingetragen hat: ihren Teil des
Vertrags, ihre Fragen oder Antworten und ihre Häkchen. Vor dem Abschluss der Übergabe löschen wir
dann auch die Antworten des Verkäufers und die Einträge zur Übergabe. Nach dem Abschluss bleibt die
Übergabe – die Einträge des Verkäufers mit seinen Bemerkungen und die Bestätigung des Käufers mit
seiner Anmerkung – bis zur Löschung des Kaufs, ebenso die Antworten des Verkäufers, wenn er den Kauf
angelegt hat. So können beide Seiten nachweisen, was sie bei der Übergabe festgehalten und bestätigt
haben.

Rechtsgrundlage ist die Bereitstellung des gemeinsamen Kaufs, den du nutzt; dazu gehört, dass die
andere Seite deine Einträge sieht (Art. 6 Abs. 1 lit. b DSGVO). Für die Übergabe nach dem Verlassen
des Kaufs ist es das berechtigte Interesse beider Seiten an diesem Nachweis, für Angaben zu weiteren
Personen wie dem eingetragenen Halter oder einem Vertreter das berechtigte Interesse der Seiten an
einem vollständigen Vertrag (Art. 6 Abs. 1 lit. f DSGVO). Diese Personen können wir nicht selbst
informieren, weil wir keine Kontaktdaten von ihnen haben (Art. 14 Abs. 5 lit. b DSGVO); wer ihre
Angaben einträgt, sagt ihnen am besten, dass sie hier stehen.

### Datenschutzerklärung: Eintrag bei den Cookies

- **kc_sale** – nur wenn du eine Einladung zu einem gemeinsamen Kauf annimmst: dein Schlüssel zu
  genau diesem Kauf, eine zufällige Zeichenfolge, von der wir nur einen Hash speichern. Dein Browser
  sendet es nur bei Anfragen zu diesem Kauf mit. Es läuft einen Tag nach der Löschfrist des Kaufs
  ab, die sich mit jeder Änderung verschiebt, und wir löschen es, wenn du den Kauf verlässt. Im
  lokalen Speicher merkt sich dein Browser dazu die Kennungen der Käufe, denen du beigetreten bist
  (höchstens 20), damit du sie ohne Konto wiederfindest; verlässt du einen Kauf, entfernen wir seine
  Kennung dort. Für beides ist nach § 25 Abs. 2 Nr. 2 TDDDG keine Einwilligung nötig, weil es für
  den Kauf, dem du beitrittst, unbedingt erforderlich ist.

### Datenschutzerklärung: geänderte Absätze

Mit dem Schalter lauten „Grundsatz“, der Eintrag zum Kaufvertrag unter „Cookies und lokaler
Speicher“ und „Nutzungsstatistik“ so (neu ist jeweils der Teil zum gemeinsamen Kauf; die übrigen
Sätze unter „Grundsatz“ hängen davon ab, ob Werbung und Affiliate-Links eingeschaltet sind,
„Nutzungsstatistik“ davon, ob die Statistik eingeschaltet ist):

- KaufCheck verarbeitet nur die Daten, die für die Prüfung von Inseraten, für dein Konto und für den
  gemeinsamen Kauf nötig sind. Es gibt keine Werbe-Tracker, keine Profilbildung und keinen Verkauf
  von Daten. Was nach dem Klick auf einen Affiliate-Link geschieht, steht unter „Affiliate-Links“.
  Du musst keine Angaben zu deiner Person machen, um Inserate zu prüfen.
- Was du auf der Seite „Kaufvertrag für den privaten Autokauf“ einträgst, bleibt im geöffneten
  Browser-Tab: KaufCheck speichert es weder in deinem Browser noch auf unseren Servern und sendet es
  nirgendwohin; auch das PDF entsteht auf deinem Gerät. Schließt du den Tab, ist alles weg. Im
  gemeinsamen Kauf speichern wir den Vertrag dagegen auf unseren Servern (siehe „Gemeinsamer Kauf“).
- Um KaufCheck zu verbessern, zählen wir einzelne Ereignisse, etwa „Prüfung gestartet“ oder „Fragen
  kopiert“. Gespeichert werden nur der Name des Ereignisses, wenige feste Merkmale (zum Beispiel die
  Art der Eingabe) und der Zeitpunkt – ohne Kennungen, IP-Adressen oder Cookies. Auf der Seite „Auto
  privat kaufen oder verkaufen“ haben wir so, solange sie eine Testseite war, den Aufruf und den
  Klick auf „Starten“ gezählt, mit der Seite und dem Kanal, den der Link nennt (etwa „forum“; ohne
  Angabe „direkt“). Beim Akku-Lotsen zählen wir nur, dass er genutzt wurde und ob du die Fragen
  kopierst; was du dort eingibst, bleibt in deinem Browser. Im gemeinsamen Kauf zählen wir nur, dass
  ein Kauf angelegt wurde, dass zum ersten Mal eine andere Seite beigetreten ist und dass die
  Übergabe abgeschlossen wurde; was ihr eintragt, zählen wir nicht. Ob wir dabei zählen, richtet
  sich nach dem Browser der Seite, die gerade handelt. Sendet dein Browser „Do Not Track“ oder
  „Global Privacy Control“, zählen wir nichts. Die Ereignisse löschen wir nach spätestens 400 Tagen.
  Rechtsgrundlage ist unser berechtigtes Interesse an einem funktionierenden Angebot und daran, es
  nach dem Bedarf weiterzuentwickeln (Art. 6 Abs. 1 lit. f DSGVO).
