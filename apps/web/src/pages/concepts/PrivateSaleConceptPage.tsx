import { Link } from 'react-router';
import { useConfig, useHydratedConfig } from '../../api/queries';
import { ConceptStart } from '../../features/concept/ConceptStart';
import { PrivateSaleEntry, PrivateSaleSteps } from '../../features/private-sale/PrivateSaleEntry';
import { GuideLayout, type TocEntry } from '../guides/GuideLayout';
import { Source } from './Source';

export const PRIVATE_SALE_CONCEPT_PATH = '/privat-kaufen-verkaufen';

const tocFor = (live: boolean): TocEntry[] => [
  { id: 'ablauf', title: 'Der Ablauf in sechs Schritten' },
  { id: 'bezahlen', title: 'Sicher bezahlen' },
  { id: 'uebergabe', title: 'Die Übergabe' },
  { id: 'danach', title: 'Nach der Übergabe' },
  { id: 'kauf-raum', title: live ? 'Der gemeinsame Kauf' : 'Was wir bauen' },
];

/**
 * A short guide to the private sale. Until the Privatkauf-Begleiter is on, also the Phase 0
 * test of the shared purchase room; once it is on, the way into it, and nothing is counted.
 */
export function PrivateSaleConceptPage() {
  // As prerendered (the test) until hydrated; the test counts the visit only once it is known
  // that it still runs.
  const live = useHydratedConfig()?.features.privateSale === true;
  const testRuns = useConfig().data?.features.privateSale === false;
  return (
    <GuideLayout
      path={PRIVATE_SALE_CONCEPT_PATH}
      eyebrow="Privat kaufen und verkaufen"
      title="Auto privat kaufen oder verkaufen – sicher bis zur Ummeldung"
      updated="Dezember 2026"
      toc={tocFor(live)}
      ads={false}
      intro={
        <>
          <p>
            Beim privaten Autokauf klären Käufer und Verkäufer alles selbst. Hier steht kurz, worauf
            ihr beide achten solltet – bis zur Ummeldung.
          </p>
          {live ? (
            <PrivateSaleEntry />
          ) : (
            <ConceptStart
              path={PRIVATE_SALE_CONCEPT_PATH}
              count={testRuns}
              missing="Den gemeinsamen Kauf-Raum"
              plan={
                <p>
                  Wir bauen einen <strong>gemeinsamen Kauf-Raum</strong>: Käufer und Verkäufer
                  sollen dort dieselben Fahrzeugdaten, Fragen und Antworten sehen, den Kaufvertrag
                  zusammen ausfüllen und die Übergabe bestätigen. Die andere Seite soll dafür nur
                  einen Link brauchen, kein Konto.
                </p>
              }
              alternatives={[
                { to: '/inserat-pruefen', title: 'Inserat prüfen' },
                { to: '/kaufvertrag', title: 'Kaufvertrag mit Übergabeprotokoll' },
                { to: '/auto-verkaufen', title: 'Ratgeber: Auto privat verkaufen' },
                { to: '/auto-ummelden', title: 'Ratgeber: Auto ummelden' },
              ]}
            />
          )}
        </>
      }
    >
      <h2 id="ablauf">Der Ablauf in sechs Schritten</h2>
      <ol>
        <li>
          <strong>Inserat:</strong> Der Verkäufer beschreibt das Auto ehrlich und vollständig; der
          Käufer prüft, was fehlt oder nicht zusammenpasst – etwa mit{' '}
          <Link to="/inserat-pruefen">Inserat prüfen</Link>.
        </li>
        <li>
          <strong>Besichtigung und Probefahrt:</strong> bei Tageslicht, mit Papieren und Ausweis
          (siehe <Link to="/auto-besichtigung-checkliste">Auto richtig besichtigen</Link>).
        </li>
        <li>
          <strong>Kaufvertrag:</strong> schriftlich, in zwei Exemplaren, mit Angaben zu Unfällen und
          Laufleistung (<Link to="/kaufvertrag">Kaufvertrag privat</Link>).
        </li>
        <li>
          <strong>Bezahlung:</strong> so, dass das Geld sicher da ist, bevor Auto und Papiere den
          Besitzer wechseln.
        </li>
        <li>
          <strong>Übergabe:</strong> Tachostand, Uhrzeit, Schlüssel und Papiere im Übergabeprotokoll
          festhalten.
        </li>
        <li>
          <strong>Ummeldung und Meldungen:</strong> Der Käufer meldet um, der Verkäufer meldet den
          Verkauf an Zulassungsbehörde und Versicherung.
        </li>
      </ol>

      <h2 id="bezahlen">Sicher bezahlen</h2>
      <ul>
        <li>
          Bargeld bei der Übergabe ist am einfachsten – an einem belebten Ort oder in einer
          Bankfiliale, wo das Geld gleich geprüft und eingezahlt werden kann.
        </li>
        <li>
          Eine Echtzeitüberweisung kommt in Sekunden an und ist wie jede Überweisung grundsätzlich
          nicht widerruflich (
          <Source href="https://www.bundesbank.de/dynamic/action/de/aufgaben/unbarer-zahlungsverkehr/veroeffentlichungen/fragen-und-antworten-zu-echtzeitueberweisungen-und-empfaengerueberpruefung/963980/fragen-und-antworten-zu-echtzeitueberweisungen-und-empfaengerueberpruefung-">
            Deutsche Bundesbank
          </Source>
          ). Ein Screenshot oder eine E-Mail mit „Zahlungsbestätigung“ beweist nichts – zählt, was
          auf dem Konto gutgeschrieben ist.
        </li>
        <li>
          Vorsicht bei einer Spedition statt Abholung, einem Scheck über mehr als den Kaufpreis oder
          einem Bargeldtransfer an eine angebliche „Treuhandperson“ – typische Maschen (Polizeiliche
          Kriminalprävention:{' '}
          <Source href="https://www.polizei-beratung.de/themen-und-tipps/sicherer-autokauf/betrug-beim-autoverkauf/fahrzeuguebergabe-an-dritte/">
            Übergabe an Dritte
          </Source>
          ,{' '}
          <Source href="https://www.polizei-beratung.de/themen-und-tipps/sicherer-autokauf/betrug-beim-autoverkauf/scheckbetrug/">
            Scheckbetrug
          </Source>
          ;{' '}
          <Source href="https://www.adac.de/rund-ums-fahrzeug/auto-kaufen-verkaufen/kauftipps/auto-sicher-bezahlen/">
            ADAC: Auto sicher bezahlen
          </Source>
          ).
        </li>
        <li>Als Käufer zahlst du nie im Voraus für ein Auto, das du nicht gesehen hast.</li>
      </ul>

      <h2 id="uebergabe">Die Übergabe</h2>
      <ul>
        <li>
          Auto, Schlüssel und Fahrzeugbrief wechseln erst den Besitzer, wenn der Kaufpreis
          vollständig bezahlt ist.
        </li>
        <li>Vergleicht die FIN im Vertrag und in den Papieren mit der Nummer am Auto.</li>
        <li>
          Lest den Tachostand gemeinsam ab und tragt ihn mit Uhrzeit ins Übergabeprotokoll ein.
        </li>
        <li>Der Empfang des Geldes wird im Vertrag oder mit einer Quittung bestätigt.</li>
      </ul>

      <h2 id="danach">Nach der Übergabe</h2>
      <ul>
        <li>
          <strong>Käufer:</strong> meldet das Auto unverzüglich auf sich um (
          <Source href="https://www.gesetze-im-internet.de/fzv_2023/__15.html">
            § 15 Abs. 5 FZV
          </Source>
          ) – mit eVB-Nummer der neuen Versicherung (<Link to="/auto-ummelden">Auto ummelden</Link>
          ).
        </li>
        <li>
          <strong>Verkäufer:</strong> zeigt den Verkauf der Zulassungsbehörde an, wenn das Auto noch
          nicht umgemeldet ist, und meldet ihn unverzüglich seiner Versicherung (
          <Link to="/auto-verkaufen">Auto privat verkaufen</Link>).
        </li>
      </ul>

      <h2 id="kauf-raum">{live ? 'Der gemeinsame Kauf' : 'Was wir bauen'}</h2>
      {live ? (
        <PrivateSaleSteps />
      ) : (
        <>
          <p>
            Der gemeinsame Kauf-Raum soll beide Seiten durch diese Schritte führen. So stellen wir
            ihn uns vor:
          </p>
          <ol>
            <li>
              Fahrzeug: Daten aus dem Inserat oder dem Verkaufstext; beide sehen denselben Stand.
            </li>
            <li>Fragen: Der Käufer fragt, der Verkäufer antwortet – alles an einem Ort.</li>
            <li>
              Vertrag: Jede Seite füllt ihren Teil aus und bestätigt ihn; am Ende gibt es ein PDF.
            </li>
            <li>Bezahlung: ein Leitfaden und Hinweise auf bekannte Betrugsmaschen.</li>
            <li>Übergabe: ein Protokoll, das beide bestätigen.</li>
            <li>Danach: Erinnerungen an Ummeldung und Meldungen.</li>
          </ol>
        </>
      )}
      <p>
        KaufCheck nimmt dabei nie Geld an, leitet keines weiter und fragt nie nach Bank- oder
        Kartendaten.
      </p>
    </GuideLayout>
  );
}
