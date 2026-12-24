# Privatkauf-Begleiter: Freigabe der Rechtstexte

Stand: 24. Dezember 2026. Entwurf, nicht anwaltlich geprüft.

## Worum es geht

Der Privatkauf-Begleiter (gemeinsamer Kauf unter `/kauf`) ist in Produktion ausgeschaltet
(`PRIVATE_SALE_ENABLED`). Er geht erst live, wenn du die Texte unten gelesen (oder prüfen lassen)
und freigegeben hast (DECISIONS.md, „Privatkauf-Begleiter: Freigabe“). Mit dem Schalter erscheinen
in Produktion:

- der gemeinsame Kauf selbst (`/kauf`, `/kauf/einladung`, `/kauf/<id>`);
- die Nutzungsbedingungen unter `/kauf/bedingungen`;
- in der Datenschutzerklärung der Abschnitt „Gemeinsamer Kauf (Privatkauf-Begleiter)“ und bei den
  Cookies der Eintrag `kc_sale`;
- vor „Kauf anlegen und Link erhalten“ und vor „Einladung annehmen“ je ein Hinweis mit Links auf
  beide Texte.

Die AGB für KaufCheck Pro bleiben unverändert. Sie gelten nach ihrem § 1 Abs. 4 nicht für die
kostenlose Nutzung; deshalb hat der gemeinsame Kauf eigene Nutzungsbedingungen.

## Offene Punkte zum Prüfen

Diese Punkte sind so gebaut wie beschrieben, rechtlich aber nicht geprüft:

1. **Haftung (§ 8):** wie in den Pro-AGB übernommen. Ob für einen kostenlosen Dienst eine andere
   Regel besser passt, ist offen.
2. **Änderung und Einstellung (§ 7):** Ob der Vorbehalt so wirksam ist, ist offen. Die Regeln für
   digitale Produkte (§§ 327 ff. BGB) gelten nicht, wenn wir die Daten nur für den Dienst selbst
   verarbeiten (§ 327 Abs. 3 mit § 312 Abs. 1a Satz 2 BGB); so ist es gebaut.
3. **Einbeziehung:** Die Bedingungen werden mit einem Hinweis direkt vor dem Knopf einbezogen, ohne
   Haken zum Ankreuzen. Welche Fassung bei einem Kauf galt, speichern wir nicht.
4. **Weitere Personen:** Der Verkäufer kann den eingetragenen Halter angeben, jede Seite einen
   Vertreter. Wir können diese Personen nicht selbst informieren; die Erklärung stützt sich auf Art.
   14 Abs. 5 lit. b DSGVO.
5. **Nachweis nach dem Verlassen:** Ist die Übergabe abgeschlossen, bleibt sie bis zur Löschung des
   Kaufs (30 Tage nach der Übergabe), auch wenn die eingeladene Seite geht. Grundlage ist das
   berechtigte Interesse beider Seiten. Einen Widerspruch (Art. 21 DSGVO) müsstest du von Hand
   bearbeiten.
6. **Sperren bei Verstoß (§ 5 Abs. 3):** Dafür gibt es keinen Knopf; du müsstest den Kauf in der
   Datenbank löschen.
7. **Volljährigkeit (§ 1 Abs. 4):** wird nicht technisch geprüft.
8. **Streitbeilegung (§ 10):** Satz aus den Pro-AGB übernommen.
9. **Backups:** Ob Sicherungen der Datenbank gelöschte Käufe noch eine Zeit lang enthalten, sagt die
   Datenschutzerklärung nicht – wie bisher für alle Daten.

## So schaltest du den Begleiter frei

1. Im Render-Dashboard den Web-Dienst von KaufCheck öffnen und den Reiter „Environment“ wählen.
2. `PRIVATE_SALE_ENABLED` mit dem Wert `true` anlegen und speichern. Render stellt den Dienst danach
   neu bereit; ein neuer Build ist nicht nötig, weil die Seite den Schalter beim Laden vom Server
   abfragt.
3. Mir Bescheid geben: Ich mache dann den Live-Check.

Zurück geht es genauso: Wert auf `false` setzen oder die Variable löschen. Angelegte Käufe bleiben
dann in der Datenbank, sind nicht mehr erreichbar und werden weiter nach ihren Fristen gelöscht.

## Wortlaut zum Lesen

Maßgeblich ist der Code (`packages/shared/src/legal/private-sale-terms.ts` und
`apps/web/src/pages/legal/LegalPages.tsx`); dies ist ein Auszug vom 24. Dezember 2026. Name,
Anschrift und E-Mail kommen aus dem Impressum.

### Nutzungsbedingungen für den gemeinsamen Kauf

Stand: 24. Dezember 2026

#### § 1 Geltungsbereich und Anbieter

(1) Diese Nutzungsbedingungen gelten für den gemeinsamen Kauf (Privatkauf-Begleiter) unter
https://kaufcheck-app.de/kauf – für die Seite, die einen Kauf anlegt, und für die Seite, die sie
dazu einlädt.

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

(2) Wir nehmen nie Geld an, leiten keines weiter, arbeiten mit keinem Treuhanddienst zusammen und
fragen nie nach Bank- oder Kartendaten. Verlangt jemand in unserem Namen eine Zahlung oder schickt
einen Link zu einer Zahlungsseite, ist das Betrug.

#### § 4 Zugang

(1) Wer einen Kauf anlegt, braucht ein KaufCheck-Konto und lädt die andere Seite mit einem Link ein.
Der Link gilt 14 Tage und für eine Person. Die eingeladene Seite braucht kein Konto: Ihr Browser
erhält beim Beitritt einen Schlüssel, der nur für diesen Kauf gilt.

(2) Wer den Link hat, kann beitreten. Gib ihn deshalb nur der anderen Seite des Kaufs. Echte Links
zu einem Kauf beginnen immer mit https://kaufcheck-app.de/kauf/.

(3) Die eingeladene Seite kann den Kauf jederzeit verlassen. Bis zur Übergabe kann die Seite, die
den Kauf angelegt hat, sie auch entfernen und dann jemand anderen einladen. Den ganzen Kauf löschen
kann nur, wer ihn angelegt hat.

#### § 5 Deine Angaben

(1) Trag nur ein, was stimmt. Angaben zu anderen Personen, etwa zum eingetragenen Halter oder zu
einem Vertreter, trägst du nur ein, soweit du das darfst.

(2) Was du einträgst, sieht die andere Seite. Nutze den gemeinsamen Kauf nur für diesen Kauf:

- keine Links zu anderen Seiten, keine Werbung und keine Zahlungsaufforderungen in den Textfeldern,
- nichts, womit du jemanden täuschen, unter Druck setzen oder von KaufCheck weglocken willst.

(3) Verstößt jemand dagegen, dürfen wir den Kauf sperren oder löschen.

(4) Auch Antworten auf die Fragen des Käufers und Einträge zur Übergabe können rechtlich zählen,
wenn sie nicht im Vertrag stehen. Der gemeinsame Kauf weist an diesen Stellen darauf hin.

#### § 6 Speicherdauer

(1) Wir löschen jeden Kauf mit allem, was darin steht, 30 Tage nach dem Abschluss der Übergabe,
spätestens aber 90 Tage nach der letzten Änderung durch eine Seite. Wer den Kauf angelegt hat, kann
ihn vorher löschen; mit seinem Konto wird der Kauf ebenfalls gelöscht.

(2) Bewahre das PDF des Vertrags und deine Unterlagen selbst auf. Nach der Löschung können wir
nichts davon wiederherstellen.

(3) Was wir speichern, wer was sieht und was beim Verlassen eines Kaufs gelöscht wird, steht in der
Datenschutzerklärung unter https://kaufcheck-app.de/datenschutz.

#### § 7 Verfügbarkeit und Änderungen

(1) Wir bemühen uns, den gemeinsamen Kauf ohne Unterbrechung bereitzustellen; einen Anspruch darauf
gibt es nicht. Wartungsarbeiten oder Störungen können ihn vorübergehend unterbrechen.

(2) Wir dürfen den gemeinsamen Kauf ändern oder einstellen. Stellen wir ihn ein, kündigen wir das
rechtzeitig vorher im gemeinsamen Kauf an, damit ihr eure Unterlagen sichern könnt.

(3) Diese Nutzungsbedingungen ändern wir für einen laufenden Kauf nur, wenn du der Änderung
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
  der Kauf angelegt wurde, bis wann die Einladung gilt und wann die andere Seite beigetreten ist,
  zuletzt etwas geändert und die Übergabe abgeschlossen wurde;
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
Browser erstellt. Nach Bank- oder Kartendaten fragen wir nie. Die Einträge liegen in unserer
Datenbank (siehe „Hosting“).

Beide Seiten sehen den Vertrag, die Fragen und Antworten und die Übergabe. Von den abgehakten
Schritten sieht die andere Seite nur die, auf die sie wartet – etwa die Meldung an die
Zulassungsbehörde, nicht die Erstattung der Kfz-Steuer oder „Mein Auto“. Wer den Einladungslink hat,
sieht vor dem Beitritt nur den Namen des Kaufs und als welche Seite er eingeladen ist. Eine
Einladung gilt 14 Tage und für eine Person; von ihrem Link speichern wir nur einen Hash.

Den ganzen Kauf mit allen Einträgen löschen wir 30 Tage nach dem Abschluss der Übergabe, spätestens
aber 90 Tage nach der letzten Änderung durch eine Seite; unser Server prüft das alle sechs Stunden.
Wer den Kauf angelegt hat, kann ihn jederzeit löschen; mit seinem Konto wird der Kauf ebenfalls
gelöscht.

Verlässt die eingeladene Seite den Kauf oder entfernt die anlegende Seite sie (das geht nur bis zur
Übergabe), löschen wir, was die eingeladene Seite eingetragen hat: ihren Teil des Vertrags, ihre
Fragen oder Antworten und ihre Häkchen. Vor dem Abschluss der Übergabe löschen wir dann auch die
Antworten des Verkäufers und die Einträge zur Übergabe. Nach dem Abschluss bleibt die Übergabe – die
Einträge des Verkäufers mit seinen Bemerkungen und die Bestätigung des Käufers mit seiner Anmerkung
– bis zur Löschung des Kaufs, ebenso die Antworten des Verkäufers, wenn er den Kauf angelegt hat. So
können beide Seiten nachweisen, was sie bei der Übergabe festgehalten und bestätigt haben.

Rechtsgrundlage ist die Bereitstellung des gemeinsamen Kaufs, den du nutzt; dazu gehört, dass die
andere Seite deine Einträge sieht (Art. 6 Abs. 1 lit. b DSGVO). Für die Übergabe nach dem Verlassen
des Kaufs ist es das berechtigte Interesse beider Seiten an diesem Nachweis, für Angaben zu weiteren
Personen wie dem eingetragenen Halter oder einem Vertreter das berechtigte Interesse der Seiten an
einem vollständigen Vertrag (Art. 6 Abs. 1 lit. f DSGVO). Diese Personen können wir nicht selbst
informieren, weil wir keine Kontaktdaten von ihnen haben (Art. 14 Abs. 5 lit. b DSGVO); wer ihre
Angaben einträgt, sagt ihnen am besten, dass sie hier stehen.

### Datenschutzerklärung: Eintrag bei den Cookies

- **kc_sale** – nur wenn du einer Einladung zu einem gemeinsamen Kauf folgst: dein Schlüssel zu
  genau diesem Kauf, eine zufällige Zeichenfolge, von der wir nur einen Hash speichern. Dein Browser
  sendet es nur bei Anfragen zu diesem Kauf mit. Es läuft einen Tag nach der Löschfrist des Kaufs
  ab, die sich mit jeder Änderung verschiebt, und wir löschen es, wenn du den Kauf verlässt. Im
  lokalen Speicher merkt sich dein Browser dazu die Kennungen der Käufe, denen du beigetreten bist
  (höchstens 20), damit du sie ohne Konto wiederfindest; verlässt du einen Kauf, entfernen wir seine
  Kennung dort.
