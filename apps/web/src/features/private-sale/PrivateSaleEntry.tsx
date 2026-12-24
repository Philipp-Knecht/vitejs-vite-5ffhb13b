import {
  PRIVATE_SALE_DAYS_AFTER_ACTIVITY,
  PRIVATE_SALE_DAYS_AFTER_COMPLETION,
  PRIVATE_SALE_INVITE_DAYS,
  PRIVATE_SALE_TERMS_PATH,
} from '@kaufcheck/shared';
import { Link } from 'react-router';
import { ButtonLink } from '../../components/ui/Button';
import { PRIVATE_SALE_PATH } from './sale-text';

/** On the guide to the private sale, once the Privatkauf-Begleiter is on: in place of the test. */
export function PrivateSaleEntry() {
  return (
    <div className="concept-start">
      <div className="concept-start__plan">
        <p>
          Im <strong>gemeinsamen Kauf</strong> seht ihr beide denselben Stand: Ihr füllt den
          Kaufvertrag zusammen aus, klärt Fragen zum Auto, bestätigt die Übergabe und hakt ab, was
          danach noch zu tun ist. Das ist kostenlos; ein Konto braucht nur, wer den Kauf anlegt.
        </p>
      </div>
      <ButtonLink to={PRIVATE_SALE_PATH}>Gemeinsamen Kauf anlegen</ButtonLink>
    </div>
  );
}

/** The section about the shared sale, once it is on: what it does, step by step. */
export function PrivateSaleSteps() {
  return (
    <>
      <p>Im gemeinsamen Kauf geht ihr diese Schritte zusammen durch:</p>
      <ol>
        <li>
          Einladen: Wer den Kauf anlegt, schickt der anderen Seite einen Link. Er gilt{' '}
          {PRIVATE_SALE_INVITE_DAYS} Tage; die andere Seite braucht kein Konto.
        </li>
        <li>
          Kaufvertrag: Der Verkäufer trägt seine Angaben, das Auto, den Zustand und die Bedingungen
          ein, der Käufer seine Angaben. Beide sehen beide Teile; am Ende gibt es ein PDF zum
          Unterschreiben.
        </li>
        <li>
          Fragen: Der Käufer wählt Fragen zum Auto aus einer festen Liste, der Verkäufer antwortet
          mit Ja, Nein oder Weiß nicht.
        </li>
        <li>
          Bezahlung: Hinweise zu Bargeld und Überweisung; eine verdächtige Nachricht könnt ihr auf
          bekannte Maschen prüfen.
        </li>
        <li>
          Übergabe: Der Verkäufer hält Tachostand, Schlüssel und Unterlagen fest und bestätigt, dass
          er den Kaufpreis erhalten hat; der Käufer bestätigt den Empfang.
        </li>
        <li>
          Danach: Jede Seite hakt ab, was noch zu tun ist – etwa die Ummeldung und die Meldungen an
          Zulassungsbehörde und Versicherung.
        </li>
      </ol>
      <p>
        Den Kauf löschen wir {PRIVATE_SALE_DAYS_AFTER_COMPLETION} Tage nach dem Abschluss der
        Übergabe, spätestens {PRIVATE_SALE_DAYS_AFTER_ACTIVITY} Tage nach der letzten Änderung. Es
        gelten die{' '}
        <Link to={PRIVATE_SALE_TERMS_PATH}>Nutzungsbedingungen für den gemeinsamen Kauf</Link>.
      </p>
    </>
  );
}
