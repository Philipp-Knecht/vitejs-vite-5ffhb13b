import {
  CHAT_PHOTO,
  PRIVATE_SALE_DAYS_AFTER_ACTIVITY,
  PRIVATE_SALE_DAYS_AFTER_COMPLETION,
  PRIVATE_SALE_INVITE_DAYS,
  PRIVATE_SALE_TERMS_PATH,
} from '@kaufcheck/shared';
import { Link } from 'react-router';
import { useConfig } from '../../api/queries';
import { Alert } from '../../components/ui/Alert';
import { CHAT_RETENTION_DAYS, MAX_CHATS } from '../../features/chat/chat-store';
import { STATIC_PAGE_META } from '../../seo/pages';
import { usePageMeta } from '../../seo/use-page-meta';
import { IMPRINT, IMPRINT_COMPLETE } from './site-info';

function Operator() {
  if (!IMPRINT_COMPLETE) {
    return (
      <Alert tone="warning" title="Angaben zum Betreiber fehlen">
        <p>
          Hier müssen Name, Anschrift und Kontakt des Betreibers stehen. Sie werden über die
          Umgebungsvariablen VITE_IMPRINT_NAME, VITE_IMPRINT_ADDRESS und VITE_CONTACT_EMAIL
          eingetragen.
        </p>
      </Alert>
    );
  }
  return (
    <address className="imprint">
      {IMPRINT.name}
      {IMPRINT.address.map((line) => (
        <span key={line}>
          <br />
          {line}
        </span>
      ))}
      <br />
      E-Mail: <a href={`mailto:${IMPRINT.email}`}>{IMPRINT.email}</a>
      {IMPRINT.phone && (
        <>
          <br />
          Telefon: <a href={`tel:${IMPRINT.phone.replace(/[^\d+]/g, '')}`}>{IMPRINT.phone}</a>
        </>
      )}
    </address>
  );
}

export function ImprintPage() {
  usePageMeta(
    STATIC_PAGE_META['/impressum'] ?? { title: 'Impressum', description: '', noindex: true },
  );
  return (
    <div className="container page page--narrow prose">
      <h1>Impressum</h1>
      <h2>Angaben gemäß § 5 DDG</h2>
      <Operator />
      <h2>Verantwortlich für den Inhalt</h2>
      <p>Verantwortlich für die redaktionellen Inhalte (Ratgeber) ist die oben genannte Person.</p>
      <h2>Hinweis zu den Plattformen</h2>
      <p>
        KaufCheck ist ein unabhängiges Angebot und steht in keiner Verbindung zu den Plattformen,
        deren Inserate du prüfen kannst, etwa mobile.de, AutoScout24, Kleinanzeigen, eBay, Autohero,
        pkw.de oder Facebook Marketplace. Die Namen nennen wir nur, um zu beschreiben, woher ein
        Inserat stammt; sie sind Marken ihrer jeweiligen Inhaber.
      </p>
      <h2>Haftung für Inhalte</h2>
      <p>
        Die Auswertungen von KaufCheck beruhen auf den Angaben in den jeweiligen Inseraten und
        werden automatisch erstellt. Sie ersetzen weder eine Besichtigung noch eine technische
        Prüfung des Fahrzeugs. Für die Richtigkeit der Angaben in Inseraten sind die jeweiligen
        Verkäufer verantwortlich.
      </p>
    </div>
  );
}

const PRIVACY_POLICY_DATE = '24. Dezember 2026';
/** With the shared sale on, the policy changed later: its counting for Schwelle 2. */
const PRIVACY_POLICY_DATE_PRIVATE_SALE = '29. Dezember 2026';
// For customers in the EEA, Anthropic's contracting party is Anthropic Ireland, Limited
// (https://www.anthropic.com/legal/commercial-terms).
const ANTHROPIC = 'Anthropic (Anthropic Ireland, Limited)';
const AI_PROVIDER_NAMES = { anthropic: ANTHROPIC, openai: 'OpenAI' } as const;

/** The shared private sale (Privatkauf-Begleiter); shown once it is switched on. */
function PrivateSalePrivacy() {
  return (
    <>
      <h2 id="gemeinsamer-kauf">Gemeinsamer Kauf (Privatkauf-Begleiter)</h2>
      <p>
        Im gemeinsamen Kauf gehen Verkäufer und Käufer einen privaten Autokauf zusammen durch. Eine
        Seite legt den Kauf mit ihrem Konto an und lädt die andere mit einem Link ein; die andere
        Seite braucht kein Konto. Es gelten die{' '}
        <Link to={PRIVATE_SALE_TERMS_PATH}>Nutzungsbedingungen für den gemeinsamen Kauf</Link>. Zu
        einem Kauf speichern wir:
      </p>
      <ul>
        <li>
          den Namen, den die anlegende Seite dem Kauf gibt (etwa „VW Golf 7“), welche Seite wer ist,
          wann der Kauf angelegt wurde, bis wann die Einladung gilt, wann die andere Seite
          beigetreten ist und ob schon einmal jemand beigetreten war, wann zuletzt etwas geändert
          und wann die Übergabe abgeschlossen wurde;
        </li>
        <li>
          den Teil des Kaufvertrags, den jede Seite selbst ausfüllt: Name, Anschrift, Telefonnummer,
          E-Mail-Adresse und gegebenenfalls einen Vertreter; der Verkäufer dazu die Fahrzeugdaten
          (unter anderem Fahrzeug-Identifizierungsnummer, Kennzeichen, die Nummer der
          Zulassungsbescheinigung Teil II und gegebenenfalls den eingetragenen Halter), seine
          Angaben zu Zustand und Mängeln, Preis und Zahlungsart, Termin und Ort der Übergabe sowie
          weitere Vereinbarungen;
        </li>
        <li>
          die Fragen, die der Käufer aus unserer festen Liste auswählt, und die Antworten des
          Verkäufers mit seinen Anmerkungen;
        </li>
        <li>
          die Übergabe: die Einträge des Verkäufers (Zeitpunkt, Kilometerstand, Schlüssel, Papiere,
          Bemerkungen und seine Bestätigung, dass der Kaufpreis da ist) und die Bestätigung des
          Käufers mit seiner Anmerkung;
        </li>
        <li>nach der Übergabe, welche Schritte jede Seite abgehakt hat und wann.</li>
      </ul>
      <p>
        Geburtsdatum und Ausweisnummer speichern wir nicht: Sie kommen nur in das PDF des Vertrags,
        das dein Browser erstellt. Nach Bank- oder Kartendaten fragen wir im gemeinsamen Kauf nie.
        Die Einträge liegen in unserer Datenbank (siehe „Hosting“). Bis auf den Namen des Kaufs ist
        freiwillig, was du einträgst; was leer bleibt, sieht die andere Seite nicht, und im Vertrag
        bleibt die Stelle frei. Nur die Übergabe lässt sich ohne bestimmte Angaben nicht festhalten,
        etwa Datum, Uhrzeit, Kilometerstand und Schlüssel.
      </p>
      <p>
        Beide Seiten sehen den Vertrag, die Fragen und Antworten und die Übergabe. Von den
        abgehakten Schritten sieht die andere Seite nur die, auf die sie wartet – etwa die Meldung
        an die Zulassungsbehörde, nicht die Erstattung der Kfz-Steuer oder „Mein Auto“. Wer den
        Einladungslink hat, sieht vor dem Beitritt nur den Namen des Kaufs, als welche Seite er
        eingeladen ist und bis wann die Einladung gilt. Eine Einladung gilt{' '}
        {PRIVATE_SALE_INVITE_DAYS} Tage und für eine Person; von ihrem Link speichern wir nur einen
        Hash.
      </p>
      <p>
        Den ganzen Kauf mit allen Einträgen löschen wir {PRIVATE_SALE_DAYS_AFTER_COMPLETION} Tage
        nach dem Abschluss der Übergabe, spätestens aber {PRIVATE_SALE_DAYS_AFTER_ACTIVITY} Tage
        nach der letzten Änderung durch eine Seite. Ab dann ist er nicht mehr abrufbar; aus der
        Datenbank entfernt ihn unser Server kurz nach jedem Start und danach alle sechs Stunden. Wer
        den Kauf angelegt hat, kann ihn jederzeit löschen; mit seinem Konto wird der Kauf ebenfalls
        gelöscht.
      </p>
      <p>
        Verlässt die eingeladene Seite den Kauf oder entfernt die anlegende Seite sie (das geht nur
        bis zum Abschluss der Übergabe), löschen wir, was die eingeladene Seite eingetragen hat:
        ihren Teil des Vertrags, ihre Fragen oder Antworten und ihre Häkchen. Vor dem Abschluss der
        Übergabe löschen wir dann auch die Antworten des Verkäufers und die Einträge zur Übergabe.
        Nach dem Abschluss bleibt die Übergabe – die Einträge des Verkäufers mit seinen Bemerkungen
        und die Bestätigung des Käufers mit seiner Anmerkung – bis zur Löschung des Kaufs, ebenso
        die Antworten des Verkäufers, wenn er den Kauf angelegt hat. So können beide Seiten
        nachweisen, was sie bei der Übergabe festgehalten und bestätigt haben.
      </p>
      <p>
        Rechtsgrundlage ist die Bereitstellung des gemeinsamen Kaufs, den du nutzt; dazu gehört,
        dass die andere Seite deine Einträge sieht (Art. 6 Abs. 1 lit. b DSGVO). Für die Übergabe
        nach dem Verlassen des Kaufs ist es das berechtigte Interesse beider Seiten an diesem
        Nachweis, für Angaben zu weiteren Personen wie dem eingetragenen Halter oder einem Vertreter
        das berechtigte Interesse der Seiten an einem vollständigen Vertrag (Art. 6 Abs. 1 lit. f
        DSGVO). Diese Personen können wir nicht selbst informieren, weil wir keine Kontaktdaten von
        ihnen haben (Art. 14 Abs. 5 lit. b DSGVO); wer ihre Angaben einträgt, sagt ihnen am besten,
        dass sie hier stehen.
      </p>
    </>
  );
}

/**
 * The privacy policy follows the server configuration (`/api/config`):
 * sections for optional features appear only when they are active. Before
 * the configuration has loaded (prerendered HTML), optional features that
 * are off by default are left out and the analytics section is shown.
 */
export function PrivacyPage() {
  usePageMeta(
    STATIC_PAGE_META['/datenschutz'] ?? { title: 'Datenschutz', description: '', noindex: true },
  );
  const config = useConfig().data;
  const features = config?.features;
  const hosting = config?.privacy.hosting ?? null;
  const retentionDays = config?.privacy.anonymousRetentionDays ?? 90;
  const aiProvider = features?.aiProvider ? AI_PROVIDER_NAMES[features.aiProvider] : null;
  const chat = features?.chat ?? null;
  const emailProvider = config?.privacy.emailProvider ?? null;
  const ads = config?.ads ?? null;
  // A configuration cached before these fields existed (HTTP cache, offline copy) lacks them.
  const insurancePartner = config?.affiliates?.carInsurance ?? null;
  const historyPartner = config?.affiliates?.vehicleHistory ?? null;
  const affiliates = insurancePartner !== null || historyPartner !== null;
  const sponsorAds = config?.sponsors?.configured ?? false;
  // Only once the operator has approved the texts (PRIVATE_SALE_ENABLED).
  const privateSale = features?.privateSale === true;

  return (
    <div className="container page page--narrow prose">
      <h1>Datenschutzerklärung</h1>
      <p className="page__lead">
        Stand: {privateSale ? PRIVACY_POLICY_DATE_PRIVATE_SALE : PRIVACY_POLICY_DATE}
      </p>

      <h2>Verantwortlicher</h2>
      <Operator />

      <h2>Grundsatz</h2>
      <p>
        KaufCheck verarbeitet nur die Daten, die für die Prüfung von Inseraten
        {privateSale ? ', für dein Konto und für den gemeinsamen Kauf' : ' und für dein Konto'}{' '}
        nötig sind.{' '}
        {ads
          ? 'Werbung von Google zeigen wir nur, wenn du einwilligst (siehe „Werbung“); wir selbst bilden keine Profile und verkaufen keine Daten.'
          : 'Es gibt keine Werbe-Tracker, keine Profilbildung und keinen Verkauf von Daten.'}
        {affiliates &&
          ' Was nach dem Klick auf einen Affiliate-Link geschieht, steht unter „Affiliate-Links“.'}{' '}
        Du musst keine Angaben zu deiner Person machen, um Inserate zu prüfen.
      </p>

      <h2>Hosting</h2>
      {hosting === 'render' ? (
        <>
          <p>
            KaufCheck wird bei Render Services, Inc. (San Francisco, USA) betrieben. Server und
            Datenbank stehen in einem Rechenzentrum in Frankfurt am Main; in der Datenbank speichert
            Render in unserem Auftrag auch deine Kontodaten, etwa gespeicherte Angebote, „Mein Auto“
            und das Kostenbuch. Render setzt dafür weitere Dienstleister ein, darunter Amazon Web
            Services, Google Cloud und Cloudflare; über das Netzwerk von Cloudflare wird die Seite
            ausgeliefert und vor Angriffen geschützt.
          </p>
          <p>
            Beim Aufruf der Seite verarbeiten Render und diese Dienstleister technisch notwendige
            Verbindungsdaten wie deine IP-Adresse, den Zeitpunkt und die aufgerufene Adresse, um die
            Seite auszuliefern und vor Angriffen zu schützen. Mit Render besteht ein Vertrag zur
            Auftragsverarbeitung (Art. 28 DSGVO). Render ist nach dem EU-US Data Privacy Framework
            zertifiziert; Übermittlungen in die USA stützen sich auf den Angemessenheitsbeschluss
            der EU-Kommission (Art. 45 DSGVO), ergänzend auf die EU-Standardvertragsklauseln (Art.
            46 Abs. 2 lit. c DSGVO). Rechtsgrundlage ist unser berechtigtes Interesse an einer
            sicheren und zuverlässigen Bereitstellung (Art. 6 Abs. 1 lit. f DSGVO).
          </p>
        </>
      ) : (
        <p>
          Beim Aufruf der Seite verarbeitet der Server technisch notwendige Verbindungsdaten wie
          deine IP-Adresse, den Zeitpunkt und die aufgerufene Adresse, um die Seite auszuliefern und
          vor Angriffen zu schützen. Rechtsgrundlage ist unser berechtigtes Interesse an einer
          sicheren und zuverlässigen Bereitstellung (Art. 6 Abs. 1 lit. f DSGVO).
        </p>
      )}

      <h2>Schutz vor Missbrauch</h2>
      <p>
        Damit niemand den Dienst überlastet, begrenzt unser Server die Zahl der Anfragen je
        IP-Adresse, zum Beispiel Prüfungen pro Minute und Anmeldeversuche. Dafür hält er deine
        IP-Adresse höchstens eine Stunde im Arbeitsspeicher; sie wird nicht gespeichert.
        Rechtsgrundlage ist unser berechtigtes Interesse an einem sicheren Betrieb (Art. 6 Abs. 1
        lit. f DSGVO).
      </p>

      <h2>Geprüfte Inserate</h2>
      <p>
        Wenn du ein Inserat prüfst, verarbeiten wir die Angaben daraus, zum Beispiel Titel, Preis,
        Standort, Fahrzeugdaten und Beschreibung. Einen Link zum Inserat speichern wir zur
        Zuordnung.
        {features?.urlRetrieval === true && (
          <>
            {' '}
            Fügst du nur einen Link ein, ruft KaufCheck die öffentliche Seite dieses einen Inserats
            ab (mehr dazu unter <Link to="/bot">KaufCheckBot</Link>).
          </>
        )}
        {features?.urlRetrieval === false && ' KaufCheck ruft den Link nicht ab.'}
      </p>
      <p>
        Telefonnummern, E-Mail-Adressen und Bankverbindungen werden vor dem Speichern automatisch
        entfernt. Aus den Angaben zum Anbieter übernehmen wir nur, ob privat oder gewerblich
        verkauft wird und seit wann das Konto besteht, nicht den Namen.
      </p>
      <p>
        Für den Preis-Check vergleichen wir den Preis mit ähnlichen Inseraten, die in den letzten 90
        Tagen bei KaufCheck geprüft wurden – auch mit Inseraten, die vor Einführung des Preis-Checks
        am 23. Oktober 2026 geprüft wurden. Dafür nutzen wir aus diesen Inseraten Preis und
        Preisart, Marke, Modell, Erstzulassung, Kilometerstand, Kraftstoff, Leistung, Zustand und
        Unfallangaben, die Postleitzahl (damit jedes Auto nur einmal zählt), Zeitpunkt und Ergebnis
        der Prüfung (um Autos mit schweren Mängeln auszulassen) und die Kennung des Kontos oder
        Browsers (damit aus einem Browser oder Konto höchstens drei Inserate zählen und niemand den
        Vergleich allein bestimmt). Angezeigt werden nur zusammengefasste Werte wie der übliche
        Preis und die Zahl der Inserate, nie ein einzelnes Inserat. Ein Inserat fällt aus dem
        Vergleich, wenn die Prüfung gelöscht wird: ohne Konto nach Ablauf der Aufbewahrungsfrist
        unten, mit Konto mit dessen Löschung. Rechtsgrundlage ist unser berechtigtes Interesse,
        Preise nachvollziehbar einzuordnen (Art. 6 Abs. 1 lit. f DSGVO); dieser Zweck ist mit dem
        ursprünglichen, der Prüfung eines Angebots, vereinbar (Art. 6 Abs. 4 DSGVO), weil nur
        zusammengefasste Werte entstehen.
      </p>
      <p>
        Prüfungen ohne Konto löschen wir nach {retentionDays} Tagen, Prüfungen mit Konto bewahren
        wir bis zur Löschung des Kontos auf. Eine Ergebnisseite kann öffnen, wer ihren Link kennt;
        für Suchmaschinen sind Ergebnisseiten gesperrt.
      </p>
      <p>
        Rechtsgrundlage ist die Bereitstellung des von dir angefragten Dienstes (Art. 6 Abs. 1 lit.
        b DSGVO). Soweit ein Inserat Angaben zum Verkäufer enthält, etwa den Standort, ist
        Rechtsgrundlage das berechtigte Interesse, ein öffentlich angebotenes Fahrzeug vor dem Kauf
        zu prüfen (Art. 6 Abs. 1 lit. f DSGVO).
      </p>

      <h2>Konto</h2>
      <p>
        Ein Konto ist freiwillig. Dafür speichern wir deine E-Mail-Adresse und einen Hash deines
        Passworts (nicht das Passwort selbst), dazu deine gespeicherten Angebote, Prüfungen und –
        mit KaufCheck Pro – gespeicherten Suchen (nur deine Suchangaben wie Marke, Preis und PLZ).
        Unter „Mein Auto“ speichern wir, was du zu deinem Auto einträgst (Name, Marke, Modell und
        Generation, Kraftstoff, Erstzulassung, Kilometerstand und HU-Monat – keine FIN und kein
        Kennzeichen), damit wir dir den HU-Termin und das Wissen zu deinem Modell zeigen können. Mit
        KaufCheck Pro kommt das Kostenbuch dazu, damit du Kosten und Wartung festhalten, auswerten
        und exportieren kannst: Datum, Art, Kilometerstand, Betrag, Menge, bei Tankungen, ob
        vollgetankt wurde und ob eine Tankung fehlt, Werkstatt, Notiz und ob eine Rechnung vorliegt
        – Belege selbst laden wir nicht hoch. Die Einträge löschen wir, wenn du einen Eintrag, das
        Auto oder dein Konto löschst; endet Pro, bleiben sie lesbar, bis du sie löschst. Den
        CSV-Export und das Serviceheft als PDF erstellt dein Browser. Ohne E-Mail-Adresse und
        Passwort kann kein Konto angelegt werden. Du kannst dein Konto jederzeit selbst in den
        Kontoeinstellungen löschen; dabei werden alle zugehörigen Daten entfernt.
        {features?.passwordReset === true &&
          ' Wenn du dein Passwort zurücksetzt, schicken wir dir eine E-Mail (siehe „E-Mails“).'}{' '}
        Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.
      </p>

      {privateSale && <PrivateSalePrivacy />}

      <h2>Cookies und lokaler Speicher</h2>
      <ul>
        <li>
          <strong>kc_anon</strong> – eine zufällige Kennung ohne Bezug zu Name oder Kontaktdaten.
          Sie wird erst gesetzt, wenn du eine Prüfung startest oder dem Assistenten schreibst, und
          dient dazu, die kostenlosen Kontingente einzuhalten: Wir zählen, wie viele Prüfungen im
          Monat und wie viele Nachrichten an den Assistenten am Tag mit dieser Kennung gestartet
          wurden. Speicherdauer bis zu 400 Tage.
        </li>
        <li>
          <strong>kc_session</strong> – hält dich nach der Anmeldung angemeldet. Speicherdauer 30
          Tage, verlängert sich bei Nutzung.
        </li>
        {privateSale && (
          <li>
            <strong>kc_sale</strong> – nur wenn du eine Einladung zu einem gemeinsamen Kauf
            annimmst: dein Schlüssel zu genau diesem Kauf, eine zufällige Zeichenfolge, von der wir
            nur einen Hash speichern. Dein Browser sendet es nur bei Anfragen zu diesem Kauf mit. Es
            läuft einen Tag nach der Löschfrist des Kaufs ab, die sich mit jeder Änderung
            verschiebt, und wir löschen es, wenn du den Kauf verlässt. Im lokalen Speicher merkt
            sich dein Browser dazu die Kennungen der Käufe, denen du beigetreten bist (höchstens
            20), damit du sie ohne Konto wiederfindest; verlässt du einen Kauf, entfernen wir seine
            Kennung dort. Für beides ist nach § 25 Abs. 2 Nr. 2 TDDDG keine Einwilligung nötig, weil
            es für den Kauf, dem du beitrittst, unbedingt erforderlich ist.
          </li>
        )}
        <li>
          Im lokalen Speicher deines Browsers merkt sich KaufCheck den Fortschritt deiner
          Checklisten, deine Notizen für die Preisverhandlung, deine Annahmen für die Kosten pro
          Monat im Vergleich (Pro), die gewählte Anrede (Sie/du), deine Chats mit dem Assistenten
          (mit einer kleinen Vorschau deiner Fotos darin), die Zahl deiner Nachrichten an ihn heute
          und ob du die Hinweise zur Spracheingabe und zu Fotos schon gesehen hast; welcher Chat in
          einem Tab offen ist, merkt sich nur dieser Tab (Session Storage). Diese Daten verlassen
          deinen Browser nicht – außer dem Chat, dem du gerade schreibst (siehe „Assistent auf der
          Startseite“). Die Annahmen für die Kosten speichert er je Konto; sie bleiben, bis du dich
          in diesem Browser bei KaufCheck abmeldest, dich mit einem anderen Konto anmeldest, hier
          dein Konto löschst oder die Websitedaten deines Browsers löschst – auch wenn deine
          Anmeldung vorher abläuft. Für diese Speicherung in deinem Browser ist nach § 25 Abs. 2 Nr.
          2 TDDDG keine Einwilligung nötig, weil sie für die Funktionen, die du nutzt, unbedingt
          erforderlich ist.
        </li>
        <li>
          Nur wenn du bei einer Prüfung „Offline verfügbar machen“ wählst, speichert dein Browser
          diese Prüfung, die Angaben, mit denen sie angezeigt wird (mit Konto auch deine
          E-Mail-Adresse, deinen Tarif, deine Nutzung im laufenden Monat und die Eckdaten deines
          Pro-Vertrags), und die Programmdateien von KaufCheck, damit die Prüfung auch ohne Empfang
          funktioniert. Die Kopie verlässt dein Gerät nicht und gilt nur in diesem Browser. Sie
          bleibt, bis du sie mit „Offline-Kopie löschen“ entfernst, dich abmeldest, mit einem
          anderen Konto anmeldest, deine Anmeldung abläuft, dein Konto löschst oder die Websitedaten
          in deinem Browser löschst; Safari kann sie auch von selbst löschen, wenn du Safari sieben
          Tage lang nutzt, ohne KaufCheck aufzurufen. Ist keine Prüfung mehr gespeichert, löscht
          KaufCheck auch die Programmdateien. Eine Einwilligung ist nach § 25 Abs. 2 Nr. 2 TDDDG
          nicht nötig, weil du die Funktion ausdrücklich wählst; Rechtsgrundlage für die
          Verarbeitung ist Art. 6 Abs. 1 lit. b DSGVO.
        </li>
        <li>
          Was du auf der Seite „Kaufvertrag für den privaten Autokauf“ einträgst, bleibt im
          geöffneten Browser-Tab: KaufCheck speichert es weder in deinem Browser noch auf unseren
          Servern und sendet es nirgendwohin; auch das PDF entsteht auf deinem Gerät. Schließt du
          den Tab, ist alles weg.
          {privateSale &&
            ' Im gemeinsamen Kauf speichern wir den Vertrag dagegen auf unseren Servern (siehe „Gemeinsamer Kauf“).'}
        </li>
        <li>
          Ebenso bleibt, was du für einen Inseratstext zum Verkauf deines Autos einträgst, im
          geöffneten Browser-Tab; der Text entsteht auf deinem Gerät. Kommst du von „Mein Auto“,
          lädt die Seite dafür deine Autos, die dort schon gespeichert sind.
        </li>
      </ul>
      <p>
        {privateSale ? 'Diese Cookies' : 'Beide Cookies'} sind für den von dir angefragten Dienst
        unbedingt erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG); eine Einwilligung ist dafür nicht nötig.
        Die Monatszähler löschen wir nach spätestens 400 Tagen.
        {ads &&
          ' Cookies und ähnliche Techniken von Google und seinen Werbepartnern kommen nur mit deiner Einwilligung zum Einsatz (siehe „Werbung“).'}
      </p>

      {features?.analytics !== false && (
        <>
          <h2>Nutzungsstatistik</h2>
          <p>
            Um KaufCheck zu verbessern, zählen wir einzelne Ereignisse, etwa „Prüfung gestartet“
            oder „Fragen kopiert“. Gespeichert werden nur der Name des Ereignisses, wenige feste
            Merkmale (zum Beispiel die Art der Eingabe) und der Zeitpunkt – ohne Kennungen,
            IP-Adressen oder Cookies.{' '}
            {privateSale
              ? 'Auf der Seite „Auto privat kaufen oder verkaufen“ haben wir so, solange sie eine Testseite war, den Aufruf und den Klick auf „Starten“ gezählt'
              : 'Auf der Testseite für eine geplante Funktion („Auto privat kaufen oder verkaufen“) zählen wir so den Aufruf und den Klick auf „Starten“'}
            , mit der Seite und dem Kanal, den der Link nennt (etwa „forum“; ohne Angabe „direkt“).
            Beim Akku-Lotsen zählen wir nur, dass er genutzt wurde und ob du die Fragen kopierst;
            was du dort eingibst, bleibt in deinem Browser.
            {privateSale &&
              ' Im gemeinsamen Kauf zählen wir nur, dass ein Kauf angelegt wurde, dass zum ersten Mal eine andere Seite beigetreten ist und dass die Übergabe abgeschlossen wurde; was ihr eintragt, zählen wir nicht. Ob wir dabei zählen, richtet sich nach dem Browser der Seite, die gerade handelt.'}{' '}
            Sendet dein Browser „Do Not Track“ oder „Global Privacy Control“, zählen wir nichts. Die
            Ereignisse löschen wir nach spätestens 400 Tagen. Rechtsgrundlage ist unser berechtigtes
            Interesse an einem funktionierenden Angebot und daran, es nach dem Bedarf
            weiterzuentwickeln (Art. 6 Abs. 1 lit. f DSGVO).
          </p>
        </>
      )}

      <h2>Modell-Wunschliste</h2>
      <p>
        {chat
          ? 'Geht es im Assistenten um ein Modell, zu dem KaufCheck noch kein recherchiertes Modellwissen hat, oder prüfst du ein Inserat eines solchen Modells'
          : 'Prüfst du ein Inserat eines Modells, zu dem KaufCheck noch kein recherchiertes Modellwissen hat'}
        , zählt unser Server das Modell. Gespeichert werden nur Marke und Modell
        {chat && ' (ein Modell außerhalb unseres Katalogs so, wie es im Gespräch genannt wurde)'},
        wie oft danach gefragt, gesucht oder ein Inserat geprüft wurde, und der erste und letzte Tag
        – ohne Kennungen, IP-Adressen, Cookies und ohne sonstige Inhalte von Gesprächen oder
        Inseraten. Wer gefragt hat, lässt sich daraus nicht ablesen. Diese Zählung läuft auch bei
        „Do Not Track“ oder „Global Privacy Control“, weil sie nichts über dich festhält. So sehen
        wir, welche Modelle wir als Nächstes recherchieren. Ein Eintrag bleibt, bis wir das Modell
        recherchiert haben oder ihn als unbrauchbar löschen. Rechtsgrundlage ist, soweit überhaupt
        personenbezogene Daten betroffen sind, unser berechtigtes Interesse an einem vollständigen
        Angebot (Art. 6 Abs. 1 lit. f DSGVO).
      </p>

      {features?.urlRetrieval === true && features.listingPhotos && (
        <>
          <h2>Fotos aus Inseraten</h2>
          <p>
            Fotos werden direkt von den Bildservern von Kleinanzeigen in deinen Browser geladen.
            Dabei erhält der Bildserver technisch bedingt deine IP-Adresse; die Adresse der
            KaufCheck-Seite wird nicht übermittelt.
          </p>
        </>
      )}

      {aiProvider && (
        <>
          <h2>KI-Einschätzung</h2>
          <p>
            Für die KI-Einschätzung übermitteln wir den Inseratstext ohne Kontaktdaten
            {features?.photoAnalysis
              ? ' und – bei der Fotoanalyse – einige Fotos des Inserats'
              : ''}{' '}
            an den KI-Anbieter {aiProvider}. Angaben zu deiner Person werden dabei nicht
            übermittelt. Der Anbieter kann die Daten außerhalb der EU verarbeiten; die Übermittlung
            erfolgt auf Grundlage geeigneter Garantien wie der EU-Standardvertragsklauseln (Art. 46
            Abs. 2 lit. c DSGVO). Rechtsgrundlage ist die Bereitstellung des angefragten Dienstes
            (Art. 6 Abs. 1 lit. b DSGVO).
          </p>
        </>
      )}

      {chat && (
        <>
          <h2 id="assistent">Assistent auf der Startseite</h2>
          <p>
            Wenn du dem Assistenten schreibst, schicken wir deine Nachricht zusammen mit dem
            bisherigen Gespräch an den KI-Anbieter{' '}
            {chat.isMock ? 'KaufCheck (Testbetrieb ohne KI)' : (aiProvider ?? ANTHROPIC)}, damit er
            antworten kann. Telefonnummern, E-Mail-Adressen und IBANs entfernen wir vorher
            automatisch, soweit wir sie erkennen, auch aus eingefügten Inseraten. Andere Angaben
            eines eingefügten Inserats gehen mit, etwa der Name und der Ort des Verkäufers; für
            diese Angaben Dritter ist Rechtsgrundlage unser und dein berechtigtes Interesse, ein
            Angebot vor dem Kauf zu prüfen (Art. 6 Abs. 1 lit. f DSGVO). Schreib bitte nichts über
            dich, was der Assistent nicht braucht, etwa Name oder Anschrift. Deine Chats speichert
            nur dein Browser auf diesem Gerät (Local Storage), damit du sie im Menü wieder öffnen
            kannst: höchstens die {MAX_CHATS} neuesten; ein eingefügtes Inserat darin gekürzt. Ein
            Chat, der {CHAT_RETENTION_DAYS} Tage lang keine neue Nachricht bekommt, wird gelöscht,
            sobald du KaufCheck danach wieder öffnest. Im Menü kannst du einzelne Chats oder alle
            löschen; beim Abmelden löschen wir sie auf dem Gerät. Auf unserem Server speichern wir
            vom Gespräch nichts; wir zählen, wie viele Nachrichten dein Browser (Kennung kc_anon)
            oder dein Konto am Tag schickt. Damit niemand das Tageslimit umgeht, indem er die
            Kennung löscht oder neue Konten anlegt, zählen wir ohne Pro außerdem die Nachrichten je
            Internetanschluss (bei IPv6 auch je Adressbereich): Dafür speichern wir keine
            IP-Adresse, sondern nur mit einem geheimen Schlüssel gebildete Prüfwerte, die jeden Tag
            wechseln (Rechtsgrundlage: unser berechtigtes Interesse, Missbrauch und Kosten zu
            begrenzen, Art. 6 Abs. 1 lit. f DSGVO). Diese Zähler löschen wir nach sieben Tagen.
            {features?.analytics !== false &&
              ' Außerdem zählt die Nutzungsstatistik (siehe oben, Rechtsgrundlage dort) jede Nachricht als Ereignis, ohne ihren Inhalt und ohne Kennung.'}{' '}
            Fügst du den Text eines Inserats ein, prüft KaufCheck ihn automatisch: Das ist eine
            Prüfung wie unter „Geprüfte Inserate“ beschrieben und zählt als eine deiner Prüfungen im
            Monat.
            {!chat.isMock &&
              ' Der Anbieter kann die Daten außerhalb der EU verarbeiten; die Übermittlung erfolgt auf Grundlage geeigneter Garantien wie der EU-Standardvertragsklauseln (Art. 46 Abs. 2 lit. c DSGVO).'}{' '}
            Rechtsgrundlage ist die Bereitstellung des angefragten Dienstes (Art. 6 Abs. 1 lit. b
            DSGVO).
          </p>
          <p>
            <strong>Spracheingabe:</strong> Nutzt du das Mikrofon im Assistenten, erkennt dein
            Browser die Sprache mit seiner eigenen Spracherkennung (Web Speech API); KaufCheck
            bekommt nur den erkannten Text, keine Aufnahme. Viele Browser schicken die Aufnahme
            dafür an einen Dienst ihres Herstellers, Chrome etwa an Google. Dafür ist der Hersteller
            deines Browsers verantwortlich, es gelten seine Datenschutzhinweise. Das Mikrofon läuft
            nur, wenn du die Taste drückst und es im Browser erlaubst; du kannst stattdessen auch
            die Diktierfunktion deiner Tastatur nutzen.
          </p>
          <p>
            <strong>Fotos:</strong> Hängst du an eine Nachricht ein Foto an, etwa von einem Schaden
            oder vom Fahrzeugschein, verkleinert dein Browser es zuerst und zeichnet es neu; dabei
            fallen die Metadaten der Kamera weg, etwa der Aufnahmeort. Das Foto geht nur mit dieser
            einen Nachricht an den KI-Anbieter{' '}
            {chat.isMock ? 'KaufCheck (Testbetrieb ohne KI)' : (aiProvider ?? ANTHROPIC)}, damit er
            es auswerten kann; auf unserem Server speichern wir es nicht. Im Chat auf deinem Gerät
            bleibt davon nur eine kleine Vorschau, im Gespräch nur der Vermerk, dass dort ein Foto
            war, und was der Assistent daraus übernommen hat. Deck auf einem Fahrzeugschein oder
            einem anderen Dokument bitte Name und Anschrift ab; der Assistent ist angewiesen, Namen,
            Anschriften und Kennzeichen von Fotos nicht zu wiederholen. Zeigt das Foto einen
            Fahrzeugschein, übernimmt der Assistent die Werte, die er sicher lesen kann (etwa FIN,
            Erstzulassung, Hubraum und Leistung), in eine Karte im Chat – Name, Anschrift und
            Kennzeichen nicht. Diese Werte bleiben Teil des Chats auf deinem Gerät und gehen wie das
            übrige Gespräch mit deinen nächsten Nachrichten an den KI-Anbieter. Zeigt ein Foto
            Angaben zu anderen Menschen, etwa Name und Anschrift auf einem fremden Fahrzeugschein,
            andere Menschen oder ein fremdes Kennzeichen, ist dafür Rechtsgrundlage unser und dein
            berechtigtes Interesse, ein Auto vor dem Kauf zu prüfen (Art. 6 Abs. 1 lit. f DSGVO);
            sonst wie oben die Bereitstellung des angefragten Dienstes. Eine Nachricht mit Foto
            zählt wie {CHAT_PHOTO.units} Nachrichten.
          </p>
          {chat.webSearch && (
            <p>
              <strong>Websuche:</strong> Fragen, die KaufCheck mit eigenen Daten nicht beantworten
              kann (etwa welche Modelle sportlich aussehen), darf der Assistent im Internet
              nachschlagen. Die Suchbegriffe bildet die KI aus dem Gespräch; sie ist angewiesen,
              keine Namen von Personen, Anschriften, Telefonnummern, FIN oder Kennzeichen
              hineinzuschreiben und nicht nach Personen zu suchen. Die Suche führt {ANTHROPIC} aus
              und nutzt dafür Suchdienste in den USA (laut Anthropics{' '}
              <a href="https://trust.anthropic.com/subprocessors">
                Liste der Unterauftragsverarbeiter
              </a>{' '}
              vom 09.12.2026 Brave Search, TurboPuffer und Parallel Web Systems); für die
              Übermittlung gilt dasselbe wie oben für den KI-Anbieter. Unser Server reicht
              Suchbegriffe und Ergebnisse nur durch und speichert sie nicht; von der Suche schreibt
              er nur die Anzahl ins Protokoll. Im Chat auf deinem Gerät bleiben Titel und Links der
              Seiten, auf die sich eine Antwort stützt; Titel und Website gehen wie das übrige
              Gespräch mit deinen nächsten Nachrichten an den KI-Anbieter. Erst wenn du einen Link
              öffnest, ruft dein Browser die fremde Seite auf, und es gelten deren
              Datenschutzhinweise. Rechtsgrundlage ist wie oben die Bereitstellung des angefragten
              Dienstes (Art. 6 Abs. 1 lit. b DSGVO).
            </p>
          )}
        </>
      )}

      <h2>E-Mail-Erinnerungen</h2>
      <p>
        Mit deinem Konto kannst du dich für jedes Auto in „Mein Auto“ an die HU erinnern lassen, mit
        KaufCheck Pro auch an Inspektion, Wechsel der Bremsflüssigkeit und Reifenwechsel. Das ist
        freiwillig und für jede Erinnerung einzeln ausgeschaltet, bis du sie einschaltest. Vor der
        ersten Erinnerung bestätigst du deine E-Mail-Adresse über einen Link, der 48 Stunden gilt.
        Dafür speichern wir, welche Erinnerung du wann eingeschaltet hast, die Monate, die du dazu
        einträgst (nächste Inspektion, letzter Wechsel der Bremsflüssigkeit), wann du deine Adresse
        bestätigt hast und welche Erinnerung wir zuletzt wann verschickt haben, damit jede nur
        einmal kommt. Die E-Mails gehen an die Adresse deines Kontos und nennen das Auto, die Frist,
        kurze sachliche Hinweise dazu und wie du die Erinnerung abbestellst; sie enthalten keine
        Werbung, keine Zählpixel und keine nachverfolgten Links. Abbestellen kannst du jede
        Erinnerung über den Link in der E-Mail oder unter „Mein Auto“. Die Angaben löschen wir mit
        dem Auto oder deinem Konto. Endet Pro, schicken wir nur noch die Erinnerungen an die HU, die
        du eingeschaltet hast; deine übrigen Einstellungen bleiben gespeichert, bis du das Auto oder
        dein Konto löschst. Buchst du Pro wieder, kommen die eingeschalteten Erinnerungen wieder.
        Ist der E-Mail-Versand nicht verfügbar, speichern wir nur die Monate, die du einträgst.
        Bestätigungslinks schicken wir höchstens dreimal am Tag. Rechtsgrundlage ist Art. 6 Abs. 1
        lit. b DSGVO.
      </p>

      {emailProvider && (
        <>
          <h2>E-Mails</h2>
          <p>
            E-Mails – etwa zum Zurücksetzen des Passworts, die Erinnerungen für dein Auto und die
            Bestätigungen zu Bestellungen, Verträgen, Kündigungen und Widerrufen – verschicken wir
            über{' '}
            {emailProvider === 'brevo' &&
              'die Brevo GmbH, Köpenicker Str. 126, 10179 Berlin, die in unserem Auftrag handelt (Auftragsverarbeitung nach Art. 28 DSGVO).'}
            {emailProvider === 'gmail' &&
              'Gmail, einen Dienst der Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland. Google LLC (USA) ist nach dem EU-U.S. Data Privacy Framework zertifiziert; Übermittlungen in die USA stützen sich auf den Angemessenheitsbeschluss der EU-Kommission (Art. 45 DSGVO).'}
            {emailProvider === 'other' && 'einen E-Mail-Dienstleister.'} Dabei erhält der Dienst
            deine E-Mail-Adresse und den Inhalt der E-Mail. Rechtsgrundlage ist die Durchführung des
            Vertrags bzw. deiner Anfrage (Art. 6 Abs. 1 lit. b DSGVO) und, bei den Bestätigungen,
            unsere gesetzliche Pflicht dazu (Art. 6 Abs. 1 lit. c DSGVO).
          </p>
        </>
      )}

      {features?.billing === true && (
        <>
          <h2>Bestellung und Bezahlung von KaufCheck Pro</h2>
          <p>
            Bestellst du KaufCheck Pro, speichern wir die Bestellung: Bestellnummer, die
            E-Mail-Adresse deines Kontos, Preis, die Zeitpunkte von Bestellung und Vertragsschluss,
            die Fassung der AGB und deine beiden Erklärungen bei der Bestellung (AGB akzeptiert,
            sofortiger Beginn verlangt). Dazu schicken wir dir eine Eingangsbestätigung und die
            Vertragsbestätigung per E-Mail.
          </p>
          <p>
            Die Zahlung wickelt der Zahlungsdienstleister Stripe ab. Deine Zahlungsdaten gibst du
            direkt bei Stripe ein; wir erhalten sie nicht. Wir übermitteln Stripe deine
            E-Mail-Adresse, eine interne Kennung deines Kontos und die Bestellnummer und erfahren
            von Stripe den Status deiner Zahlung und deines Abos. Stripe verarbeitet Zahlungsdaten
            auch in eigener Verantwortung, etwa zur Betrugsvorbeugung und für gesetzliche Pflichten;
            Einzelheiten stehen in den Datenschutzhinweisen von Stripe unter{' '}
            <a href="https://stripe.com/de/privacy">stripe.com/de/privacy</a>. Stripe hält sich an
            das EU-U.S. Data Privacy Framework; Übermittlungen in die USA stützen sich auf den
            Angemessenheitsbeschluss der EU-Kommission (Art. 45 DSGVO).
          </p>
          <p>
            Rechtsgrundlage ist die Erfüllung des Vertrags (Art. 6 Abs. 1 lit. b DSGVO) sowie unsere
            gesetzlichen Pflichten, etwa zur Aufbewahrung (Art. 6 Abs. 1 lit. c DSGVO).
            Bestellungen, die nicht bezahlt werden, löschen wir nach 30 Tagen. Unterlagen zu
            geschlossenen Verträgen bewahren wir auf, solange Ansprüche aus dem Vertrag möglich sind
            und gesetzliche Aufbewahrungsfristen laufen, höchstens zehn Jahre – auch dann, wenn du
            dein Konto löschst.
          </p>
        </>
      )}

      <h2>Kündigung und Widerruf über die Website</h2>
      <p>
        Kündigst oder widerrufst du einen Vertrag über unsere Website, speichern wir deine Angaben –
        Name, E-Mail-Adresse, Vertrag und Bestellnummer, bei einer Kündigung auch deren Art, den
        Grund und den gewünschten Zeitpunkt – mit Datum und Uhrzeit des Eingangs. Wir ordnen sie
        deinem Konto zu, setzen sie um und bestätigen dir den Eingang per E-Mail; wenn nötig, geht
        eine Kopie zur Bearbeitung an uns. Diese Funktionen und Bestätigungen schreibt das Gesetz
        vor (§§ 312k, 356a BGB). Rechtsgrundlage ist Art. 6 Abs. 1 lit. b und c DSGVO. Die Angaben
        bewahren wir wie Vertragsunterlagen auf, höchstens zehn Jahre.
      </p>

      <h2>Server-Protokolle</h2>
      <p>
        Unser Server protokolliert technische Abläufe wie aufgerufene Pfade, Statuscodes und Fehler,
        ohne IP-Adressen, Cookies und Inhalte von Inseraten.
        {hosting === 'render' &&
          ' Die Protokolle liegen bei Render und werden je nach Tarif nach 7 bis 30 Tagen gelöscht.'}
      </p>

      {sponsorAds && (
        <>
          <h2>Anzeigen von Werbepartnern</h2>
          <p>
            Nutzt du KaufCheck ohne Pro, siehst du auf Ergebnisseiten und in einigen Ratgebern auch
            Anzeigen, die wir selbst an Werbepartner verkaufen; wer wirbt, steht an der Anzeige.
            Welche Anzeige du siehst, hängt nicht von deinem Inserat oder deinen Angaben ab. Text
            und Bild kommen von unserem Server: Beim Anzeigen lädt dein Browser nichts vom
            Werbepartner, und wir geben keine Daten über dich weiter.
          </p>
          <p>
            Klickst du auf eine Anzeige, leitet dich unser Server zur Website des Werbepartners
            weiter; wie bei jedem Seitenaufruf erhält der Werbepartner dabei technisch deine
            IP-Adresse und erfährt, dass du von KaufCheck kommst. Für seine Seiten ist er selbst
            verantwortlich.
          </p>
          <p>
            Wie oft eine Anzeige ausgeliefert und angeklickt wurde, zählen wir auf unserem Server je
            Anzeige und Tag – ohne IP-Adresse, Kennung oder Cookie und ohne Messung in deinem
            Browser. Sendet dein Browser „Do Not Track“ oder „Global Privacy Control“, zählen wir
            nicht mit. Werbepartner erhalten von uns nur Gesamtzahlen je Anzeige und Zeitraum.
            Rechtsgrundlage ist unser berechtigtes Interesse, Anzeigen zu verkaufen und abzurechnen
            (Art. 6 Abs. 1 lit. f DSGVO).
          </p>
        </>
      )}

      {ads && (
        <>
          <h2>Werbung (Google AdSense)</h2>
          <p>
            Auf Ergebnisseiten und in den Ratgebern zeigen wir Werbung über Google AdSense, einen
            Dienst der Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland
            („Google“). Mit KaufCheck Pro siehst du diese Anzeigen nicht. Sendet dein Browser „Do
            Not Track“ oder „Global Privacy Control“, laden wir Google AdSense gar nicht.
          </p>
          <p>
            Auf einer Seite mit Werbung lädt dein Browser Programmcode von Google; dabei erhält
            Google technisch bedingt deine IP-Adresse, die Adresse der Seite und Angaben zu deinem
            Browser. Zuerst zeigt Google einen Einwilligungsdialog – eine nach dem Transparency and
            Consent Framework (TCF) des IAB zertifizierte Plattform. Rechtsgrundlage dafür ist unser
            berechtigtes Interesse, die gesetzlich nötige Einwilligung einzuholen (Art. 6 Abs. 1
            lit. f DSGVO).
          </p>
          <p>
            Im Dialog entscheidest du, ob Google und die dort genannten Werbepartner Cookies und
            ähnliche Techniken auf deinem Gerät nutzen dürfen, um Anzeigen auszuliefern, ihre
            Wirkung zu messen und – wenn du auch dem zustimmst – Anzeigen nach deinen Interessen
            auszuwählen. Die Partner und ihre Zwecke sind im Dialog aufgeführt. Rechtsgrundlage ist
            deine Einwilligung (§ 25 Abs. 1 TDDDG, Art. 6 Abs. 1 lit. a DSGVO). Ohne Einwilligung
            zeigen wir keine Anzeigen von Google. Deine Entscheidung speichert Google in einem
            Cookie auf deinem Gerät.
          </p>
          <p>
            Deine Einwilligung kannst du jederzeit mit Wirkung für die Zukunft ändern oder
            widerrufen: über „Datenschutz- und Cookie-Einstellungen“ im Menü oben links auf jeder
            Seite.
          </p>
          <p>
            Google verarbeitet die Daten in eigener Verantwortung. Google LLC (USA) ist nach dem
            EU-U.S. Data Privacy Framework zertifiziert; Übermittlungen in die USA stützen sich auf
            den Angemessenheitsbeschluss der EU-Kommission (Art. 45 DSGVO). Wie Google Daten auf
            Websites von Partnern verwendet, erklärt Google unter{' '}
            <a href="https://policies.google.com/technologies/partner-sites">
              policies.google.com/technologies/partner-sites
            </a>
            ; Informationen zu den Werbediensten von Google stehen unter{' '}
            <a href="https://business.safety.google/privacy/">business.safety.google/privacy</a>.
          </p>
        </>
      )}

      {affiliates && (
        <>
          <h2>Affiliate-Links</h2>
          <p>Gekennzeichnet als Werbung zeigen wir:</p>
          <ul>
            {insurancePartner && (
              <li>
                in einigen Ratgebern einen Link zum Vergleich von Kfz-Versicherungen bei{' '}
                {insurancePartner.name} (nicht mit KaufCheck Pro)
              </li>
            )}
            {historyPartner && (
              <li>
                in der Inseratsprüfung, im Ratgeber „Gebrauchtwagen-Checkliste“
                {chat &&
                  ' und im Assistenten unter einer Antwort mit den Werten aus einem Fahrzeugschein mit FIN'}{' '}
                einen Link zu kostenpflichtigen Berichten über die Fahrzeughistorie bei{' '}
                {historyPartner.name} (auch mit KaufCheck Pro)
              </li>
            )}
          </ul>
          <p>
            Es sind einfache Links mit unserer Partnerkennung: Beim Aufruf unserer Seiten lädt dein
            Browser nichts vom Partner, und wir geben keine Daten über dich weiter.
            {historyPartner?.vinUrl
              ? ` Über das Auto geben wir nur eines weiter: Nennt ein geprüftes Inserat eine Fahrzeug-Identifizierungsnummer (FIN), enthält der Link zu ${historyPartner.name} in der Prüfung diese FIN, damit du sie dort nicht abtippen musst; der Hinweis am Link sagt das.${chat ? ' Ebenso enthält der Link im Assistenten die FIN, die der Assistent aus dem Foto eines Fahrzeugscheins gelesen hat.' : ''} Sie geht erst mit deinem Klick an ${historyPartner.name}. Die FIN hat der Verkäufer im Inserat veröffentlicht${chat ? ' oder du selbst mit dem Foto geschickt' : ''}; Rechtsgrundlage ist unser und dein berechtigtes Interesse, den Bericht für dieses Auto ohne Abtippen abzurufen (Art. 6 Abs. 1 lit. f DSGVO).`
              : ' Auch über das Auto geben wir nichts weiter.'}{' '}
            Erst wenn du einen solchen Link anklickst, öffnet sich die Seite des Partners. Wie bei
            jedem Seitenaufruf erhält der Partner dabei technisch deine IP-Adresse und erfährt, dass
            du von KaufCheck kommst; mit Cookies oder ähnlichen Techniken kann er erfassen, ob über
            den Link ein Vertrag oder Kauf zustande kommt. Für alles, was auf den Seiten des
            Partners geschieht, ist der Partner selbst verantwortlich, nicht wir; es gelten die
            Datenschutzhinweise, die dort genannt sind.
            {features?.analytics !== false &&
              ' Klicks auf diese Links zählen wir ohne Angaben zur Person in der Nutzungsstatistik.'}
          </p>
        </>
      )}

      <h2>Abfrage niederländischer Kennzeichen</h2>
      <p>
        Gibst du auf der Seite „Auto aus den Niederlanden“ ein niederländisches Kennzeichen ein,
        fragt unser Server damit die offenen Daten der niederländischen Zulassungsbehörde RDW
        (Dienst Wegverkeer, opendata.rdw.nl) ab. An die RDW geht nur das Kennzeichen, nicht deine
        IP-Adresse. Das Ergebnis halten wir bis zu einer Stunde im Arbeitsspeicher des Servers,
        damit dieselbe Abfrage nicht erneut an die RDW geht; in der Datenbank speichern wir es
        nicht, und das Kennzeichen steht nicht in unseren Protokollen. Die RDW veröffentlicht keine
        Angaben zu Haltern. Rechtsgrundlage ist die Erbringung der von dir angefragten Abfrage (Art.
        6 Abs. 1 lit. b DSGVO).
      </p>

      <h2>Keine automatisierten Entscheidungen</h2>
      <p>
        KaufCheck wertet Inserate automatisch aus. Das betrifft Fahrzeuge und Angebote, nicht dich:
        Wir selbst betreiben weder Profiling noch treffen wir automatisierte Entscheidungen im Sinne
        von Art. 22 DSGVO.
        {ads && ' Zur Auswahl von Anzeigen durch Google siehe „Werbung“.'}
      </p>

      <h2>Deine Rechte</h2>
      <p>
        Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16 DSGVO), Löschung (Art.
        17 DSGVO), Einschränkung der Verarbeitung (Art. 18 DSGVO) und Datenübertragbarkeit (Art. 20
        DSGVO). Verarbeitungen, die auf unserem berechtigten Interesse beruhen, kannst du
        widersprechen (Art. 21 DSGVO). Außerdem kannst du dich bei einer
        Datenschutz-Aufsichtsbehörde beschweren, zum Beispiel an deinem Wohnort. Für Anfragen
        erreichst du uns über die Angaben im <Link to="/impressum">Impressum</Link>.
      </p>

      <h2>Änderungen</h2>
      <p>
        Wir passen diese Erklärung an, wenn sich KaufCheck oder die Rechtslage ändert. Es gilt die
        hier veröffentlichte Fassung.
      </p>
    </div>
  );
}

export function BotPage() {
  usePageMeta(
    STATIC_PAGE_META['/bot'] ?? { title: 'KaufCheckBot', description: '', noindex: true },
  );
  return (
    <div className="container page page--narrow prose">
      <h1>KaufCheckBot</h1>
      <p className="page__lead">
        Informationen für Betreiber von Websites, deren Seiten KaufCheck abruft.
      </p>

      <h2>Was der Bot tut</h2>
      <ul>
        <li>
          Er ruft ausschließlich einzelne Inseratsseiten ab, deren Link eine Person bei KaufCheck
          ausdrücklich eingegeben hat, und nur bei Plattformen, die dem zugestimmt haben. Er folgt
          keinen Links und durchsucht keine Websites.
        </li>
        <li>
          Er identifiziert sich mit dem User-Agent <code>KaufCheckBot/1.0</code> und einem Link auf
          diese Seite.
        </li>
        <li>
          Er beachtet die robots.txt. Ist sie nicht erreichbar, ruft er vorsorglich nichts ab.
        </li>
        <li>
          Er umgeht keine Schutzmaßnahmen: keine Anmeldung, keine CAPTCHA-Lösung, keine wechselnden
          IP-Adressen und keine Wiederholungen nach einer Sperre. Bei einer Sperre wird die Person
          gebeten, den Inseratstext selbst einzufügen.
        </li>
        <li>
          Abrufe werden begrenzt und kurzzeitig zwischengespeichert, damit dieselbe Seite nicht
          mehrfach geladen wird.
        </li>
      </ul>

      <h2>Bot ausschließen</h2>
      <p>
        Wenn du nicht möchtest, dass KaufCheckBot deine Seiten abruft, ergänze deine robots.txt:
      </p>
      <pre className="code-block">
        <code>{'User-agent: KaufCheckBot\nDisallow: /'}</code>
      </pre>

      <h2>Kontakt</h2>
      {IMPRINT.email ? (
        <p>
          Fragen oder Probleme? Schreib uns an{' '}
          <a href={`mailto:${IMPRINT.email}`}>{IMPRINT.email}</a>.
        </p>
      ) : (
        <p>
          Die Kontaktdaten findest du im <Link to="/impressum">Impressum</Link>.
        </p>
      )}
    </div>
  );
}
