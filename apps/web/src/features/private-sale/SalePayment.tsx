import {
  checkSaleMessage,
  MESSAGE_CHECK_LIMIT,
  type MessageSignal,
  type PrivateSaleDetail,
} from '@kaufcheck/shared';
import { useId, useState, type FormEvent } from 'react';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { TextAreaField } from '../../components/ui/Field';
import { Source } from '../../pages/concepts/Source';
import { REAL_LINK_START } from './sale-text';

const BUNDESBANK =
  'https://www.bundesbank.de/dynamic/action/de/aufgaben/unbarer-zahlungsverkehr/veroeffentlichungen/fragen-und-antworten-zu-echtzeitueberweisungen-und-empfaengerueberpruefung/963980/fragen-und-antworten-zu-echtzeitueberweisungen-und-empfaengerueberpruefung-';
const POLICE =
  'https://www.polizei-beratung.de/themen-und-tipps/sicherer-autokauf/hilfe-und-kontaktadressen/verdaechtiges-inserat/';
const POLICE_THIRD_PARTY =
  'https://www.polizei-beratung.de/themen-und-tipps/sicherer-autokauf/betrug-beim-autoverkauf/fahrzeuguebergabe-an-dritte/';
const POLICE_CHEQUE =
  'https://www.polizei-beratung.de/themen-und-tipps/sicherer-autokauf/betrug-beim-autoverkauf/scheckbetrug/';
const CONSUMER =
  'https://www.verbraucherzentrale.de/wissen/digitale-welt/onlinehandel/betrug-mit-kleinanzeigen-diese-maschen-sollten-sie-kennen-110389';
const ADAC =
  'https://www.adac.de/rund-ums-fahrzeug/auto-kaufen-verkaufen/kauftipps/auto-sicher-bezahlen/';
const OWN_HOST = new URL(REAL_LINK_START).host;

function Signal({ signal }: { signal: MessageSignal }) {
  return (
    <li className={`sale-signal sale-signal--${signal.severity}`}>
      <span className="tag">{signal.severity === 'warning' ? 'Achtung' : 'Hinweis'}</span>
      <h4>{signal.title}</h4>
      <blockquote>„{signal.quote}“</blockquote>
      <p>{signal.detail}</p>
      <p className="muted">
        Quelle:{' '}
        {signal.sources.map((source, index) => (
          <span key={source.href}>
            {index > 0 && ', '}
            <Source href={source.href}>{source.label}</Source>
          </span>
        ))}
      </p>
    </li>
  );
}

/** Checks a pasted message in this browser only: it is neither sent nor stored. */
function MessageCheck() {
  const titleId = useId();
  const fieldId = useId();
  const focusField = () => document.getElementById(fieldId)?.focus();
  const [message, setMessage] = useState('');
  const [signals, setSignals] = useState<MessageSignal[] | null>(null);
  const [empty, setEmpty] = useState(false);

  const check = (event: FormEvent) => {
    event.preventDefault();
    if (!message.trim()) {
      setEmpty(true);
      focusField();
      return;
    }
    setSignals(checkSaleMessage(message, OWN_HOST));
  };

  return (
    <form className="sale-check" aria-labelledby={titleId} onSubmit={check} noValidate>
      <h3 id={titleId}>Nachricht prüfen</h3>
      <p>
        Kopier eine Nachricht hier hinein, die dir komisch vorkommt – von der anderen Seite oder von
        jemandem, der sich als sie oder als KaufCheck ausgibt. Wir prüfen sie nach festen Regeln auf
        bekannte Maschen, nur in deinem Browser: Sie wird weder gesendet noch gespeichert.
      </p>
      <TextAreaField
        id={fieldId}
        label="Nachricht"
        rows={5}
        maxLength={MESSAGE_CHECK_LIMIT}
        value={message}
        error={empty ? 'Füg zuerst eine Nachricht ein.' : undefined}
        onChange={(event) => {
          setMessage(event.target.value);
          setEmpty(false);
          setSignals(null);
        }}
      />
      <div className="button-row">
        <Button type="submit" variant="primary">
          Prüfen
        </Button>
        {message && (
          <Button
            variant="secondary"
            onClick={() => {
              setMessage('');
              setSignals(null);
              // The button goes away with the message: keep the focus in the form.
              focusField();
            }}
          >
            Leeren
          </Button>
        )}
      </div>
      {/* Only the outcome is announced, not every finding. */}
      <div aria-live="polite">
        {signals && signals.length === 0 && (
          <Alert tone="info" title="Keine bekannte Masche gefunden">
            <p>
              Das heißt nicht, dass die Nachricht harmlos ist. Zahl nie im Voraus, gib nie Codes,
              Karten- oder Bankdaten weiter, und gib Auto, Schlüssel und Papiere erst heraus, wenn
              das Geld wirklich da ist.
            </p>
          </Alert>
        )}
        {signals && signals.length > 0 && (
          <p>
            <strong>
              {signals.length === 1
                ? 'Darauf solltest du achten:'
                : `${signals.length} Punkte, auf die du achten solltest:`}
            </strong>{' '}
            Das ist kein Beweis für Betrug, aber jeder Punkt gehört zu einer bekannten Masche.
          </p>
        )}
      </div>
      {signals && signals.length > 0 && (
        <>
          <ul className="sale-signals">
            {signals.map((signal) => (
              <Signal key={signal.kind} signal={signal} />
            ))}
          </ul>
          <p className="muted">
            Kommt dir etwas faul vor, brich den Kontakt ab und melde es der Plattform, auf der ihr
            euch gefunden habt. Ist schon Geld oder ein Auto weg, zeig es bei der Polizei an.
          </p>
        </>
      )}
    </form>
  );
}

/** How to pay safely: KaufCheck never takes money, and the two sides pay each other. */
export function SalePaymentSection({ sale }: { sale: PrivateSaleDetail }) {
  const payment = sale.parts.seller?.values.payment ?? '';
  const seller = sale.you === 'seller';
  return (
    <section className="sale-payment" aria-labelledby="sale-payment-title">
      <h2 id="sale-payment-title">Bezahlung</h2>
      <p>
        Ihr bezahlt direkt miteinander, am besten bei der Übergabe. KaufCheck nimmt bei einem Kauf
        nie Geld an, arbeitet mit keinem Treuhanddienst zusammen und fragt nie nach Bank- oder
        Kartendaten.
      </p>
      <p className="muted">
        {payment === 'cash'
          ? 'Der Verkäufer schlägt im Kaufvertrag vor: bar bei der Übergabe.'
          : payment === 'transfer'
            ? 'Der Verkäufer schlägt im Kaufvertrag vor: per Überweisung, das Geld muss vor der Übergabe eingegangen sein.'
            : 'Wie bezahlt wird, schlägt der Verkäufer im Kaufvertrag vor.'}
      </p>

      {payment !== 'transfer' && (
        <>
          <h3>Bar</h3>
          <ul>
            <li>
              Trefft euch für die Übergabe an einem belebten Ort oder in einer Bankfiliale, wo das
              Geld gleich geprüft und eingezahlt werden kann.
            </li>
            <li>
              {seller
                ? 'Zähl das Geld nach, bevor du Auto, Schlüssel und Fahrzeugbrief herausgibst.'
                : 'Zahl erst, wenn Auto, Schlüssel und Papiere vor dir liegen und ihr den Vertrag unterschreibt.'}{' '}
              Den Empfang bestätigt der Verkäufer im Vertrag unter „Übergabeprotokoll und Quittung“.
            </li>
          </ul>
        </>
      )}
      {payment !== 'cash' && (
        <>
          <h3>Per Überweisung</h3>
          <ul>
            <li>
              Eine Echtzeitüberweisung kommt in Sekunden an und ist wie jede Überweisung
              grundsätzlich nicht widerruflich (
              <Source href={BUNDESBANK}>Deutsche Bundesbank</Source>).
            </li>
            <li>
              Vor dem Absenden zeigt die Bank, ob der Name zur IBAN passt (Empfängerüberprüfung,
              ebenda).{' '}
              {seller
                ? 'Nenn deshalb deinen Namen so, wie er bei deiner Bank steht.'
                : 'Passt er nicht zum Verkäufer im Vertrag, überweis nicht.'}
            </li>
            <li>
              {seller
                ? 'Gib Auto, Schlüssel und Papiere erst heraus, wenn das Geld in deinem eigenen Onlinebanking gutgeschrieben ist. Ein Screenshot oder eine E-Mail mit „Zahlungsbestätigung“ beweist nichts.'
                : 'Überweis erst, wenn ihr euch zur Übergabe trefft und Auto, Schlüssel und Papiere vor dir liegen – per Echtzeitüberweisung ist das Geld da, bevor ihr sie übergebt. Prüf vorher, ob dein Limit für Echtzeitüberweisungen den Kaufpreis abdeckt. Zahl nie im Voraus für ein Auto, das du nicht gesehen hast.'}
            </li>
          </ul>
        </>
      )}

      <p>
        Typische Maschen sind Vorkasse, ein angeblicher Treuhanddienst oder eine Spedition, ein
        Scheck über mehr als den Kaufpreis und Links, über die man eine Zahlung „bestätigen“ soll
        (Polizei: <Source href={POLICE}>Verdächtiges Inserat</Source>,{' '}
        <Source href={POLICE_THIRD_PARTY}>Übergabe an Dritte</Source>,{' '}
        <Source href={POLICE_CHEQUE}>Scheckbetrug</Source>; <Source href={ADAC}>ADAC</Source>;{' '}
        <Source href={CONSUMER}>Verbraucherzentrale</Source>).
      </p>
      <MessageCheck />
    </section>
  );
}
