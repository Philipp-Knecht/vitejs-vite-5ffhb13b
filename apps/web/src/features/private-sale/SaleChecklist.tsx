import { otherSide, sharedSteps, type PrivateSaleDetail, type SaleSide } from '@kaufcheck/shared';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ApiRequestError } from '../../api/client';
import { useSavePrivateSaleChecklist } from '../../api/queries';
import { Alert } from '../../components/ui/Alert';
import { formatDate, formatIsoDay } from '../../lib/format';
import { SIDE_LABEL } from './sale-text';

const FZV_15 = 'https://www.gesetze-im-internet.de/fzv_2023/__15.html';
const VVG_97 = 'https://www.gesetze-im-internet.de/vvg_2008/__97.html';
const ZOLL_TAX =
  'https://www.zoll.de/DE/Privatpersonen/Kraftfahrzeugsteuer/Beginn-und-Ende-der-Steuerpflicht/beginn-und-ende-der-steuerpflicht_node.html';

/** A source on another website, opened in a new tab. */
function Source({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="visually-hidden"> (öffnet in neuem Tab)</span>
    </a>
  );
}

interface Step {
  key: string;
  title: string;
  /** The title as the other side reads it, if it differs. */
  theirs?: string;
  text: ReactNode;
}

const TAX_REFUND = (
  <>
    Zu viel Gezahltes zahlt der Zoll zurück – automatisch, wenn du per Lastschrift zahlst; sonst
    teilst du dem Hauptzollamt deine Bankverbindung mit (<Source href={ZOLL_TAX}>Zoll</Source>).
  </>
);

/** Whether the contract says the car was deregistered at the handover. */
const deregisteredIn = (sale: PrivateSaleDetail) =>
  sale.parts.seller?.values.registration === 'deregistered';

/**
 * Each side's steps after the handover, as the contract has it: for a car that was
 * deregistered there is nothing to tell the registration authority (§ 15 Abs. 6 FZV); the
 * buyer registers it anew if they want to drive it.
 */
function stepsOf(side: SaleSide, sale: PrivateSaleDetail): Step[] {
  const terms = sale.parts.seller?.values;
  const deregistered = deregisteredIn(sale);
  // Contract § 7: re-registered or deregistered by the buyer, with a copy for the seller.
  const agreed = terms?.registration === 'registered';
  const by = agreed && terms?.reRegisterBy ? formatIsoDay(terms.reRegisterBy) : '';
  if (side === 'seller') {
    const done = sale.checklist.buyer?.values.registration;
    return [
      ...(deregistered
        ? []
        : [
            {
              key: 'notice',
              title: 'Verkauf der Zulassungsbehörde melden',
              text: (
                <>
                  Hat der Käufer das Auto noch nicht umgemeldet, meldest du den Verkauf
                  unverzüglich: mit Kennzeichen, Name und Anschrift des Käufers und seiner
                  Bestätigung, dass er die Zulassungsbescheinigung bekommen hat (
                  <Source href={FZV_15}>§ 15 Abs. 5 FZV</Source>) – zum Beispiel einer Kopie des
                  unterschriebenen Übergabeprotokolls.
                  {agreed &&
                    ` Laut Vertrag meldet der Käufer das Auto unverzüglich${by ? `, spätestens am ${by},` : ''} auf sich um oder meldet es ab und schickt dir sofort eine Kopie der neuen Zulassungsbescheinigung Teil I oder der Abmeldebestätigung.`}
                  {done &&
                    ` Der Käufer hat am ${formatDate(done)} abgehakt, dass er das Auto umgemeldet oder abgemeldet hat. Hat er umgemeldet, braucht die Behörde deine Meldung nicht mehr – verlass dich aber erst darauf, wenn du die neue Zulassungsbescheinigung Teil I gesehen hast. Im Zweifel meldest du trotzdem.`}
                </>
              ),
            },
          ]),
      {
        key: 'insurance',
        title: 'Verkauf der Versicherung melden',
        text: (
          <>
            Melde den Verkauf unverzüglich deiner Kfz-Versicherung; das darf auch der Käufer (
            <Source href={VVG_97}>§ 97 VVG</Source>). Die Versicherung geht mit dem Verkauf auf ihn
            über.
          </>
        ),
      },
      {
        key: 'tax',
        title: 'Erstattung der Kfz-Steuer sicherstellen',
        text: deregistered ? (
          <>Mit der Abmeldung endete deine Kfz-Steuer. {TAX_REFUND}</>
        ) : (
          <>
            Die Kfz-Steuer endet mit der Ummeldung auf den Käufer oder seiner Abmeldung, nicht schon
            mit deiner Meldung. {TAX_REFUND}
          </>
        ),
      },
      {
        key: 'app',
        title: 'Auto aus deinen Konten entfernen',
        theirs: 'Auto aus seinen Konten entfernen',
        text: (
          <>
            Laut Vertrag (§ 6) löst du das Auto schon vor der Übergabe aus deinen Hersteller-Apps
            und Online-Diensten und löschst deine Daten im Auto. Ist noch etwas verknüpft, hol das
            jetzt nach, und nimm das Auto aus <Link to="/mein-auto">„Mein Auto“</Link>. Hast du
            Daten im Auto vergessen, etwa gekoppelte Handys oder Ziele im Navi, bitte den Käufer,
            sie zu löschen.
          </>
        ),
      },
    ];
  }
  return [
    {
      key: 'insurance',
      title: 'Eigene Versicherung abschließen',
      text: deregistered
        ? 'Für die Zulassung brauchst du die eVB-Nummer deiner eigenen Kfz-Versicherung.'
        : 'Für die Ummeldung brauchst du die eVB-Nummer deiner eigenen Kfz-Versicherung. Bis du ummeldest, gilt die Versicherung des Verkäufers für dich weiter; ein Unfall in der Zeit kann ihn trotzdem seinen Schadenfreiheitsrabatt kosten.',
    },
    deregistered
      ? {
          key: 'registration',
          title: 'Auto auf dich zulassen',
          text: 'Das Auto ist abgemeldet: Willst du es fahren, lässt du es bei der Zulassungsbehörde deines Wohnorts auf dich zu; eine Frist dafür gibt es nicht. Fahren kannst du es bis dahin zum Beispiel mit einem Kurzzeitkennzeichen.',
        }
      : {
          key: 'registration',
          title: 'Auto auf dich ummelden oder abmelden',
          theirs: 'Auto auf sich ummelden oder abmelden',
          text: (
            <>
              Melde das Auto unverzüglich bei der Zulassungsbehörde deines Wohnorts auf dich um (
              <Source href={FZV_15}>§ 15 Abs. 5 FZV</Source>)
              {by ? `, laut Vertrag spätestens am ${by}` : ''}; oft geht das auch online. Willst du
              es nicht fahren, meldest du es stattdessen ab.{' '}
              {agreed
                ? 'Schick dem Verkäufer danach sofort, wie im Vertrag vereinbart, eine Kopie der neuen Zulassungsbescheinigung Teil I oder der Abmeldebestätigung.'
                : 'Sag dem Verkäufer danach Bescheid.'}{' '}
              Dein Häkchen hier sieht er auch.
            </>
          ),
        },
    {
      key: 'myCar',
      title: 'Auto in „Mein Auto“ eintragen (freiwillig)',
      text: (
        <>
          In <Link to="/mein-auto">„Mein Auto“</Link> siehst du die nächste HU, bekannte
          Schwachstellen, Rückrufe und Kosten. Dafür brauchst du ein Konto.
        </>
      ),
    },
  ];
}

const GUIDE: Record<SaleSide, ReactNode> = {
  seller: (
    <>
      Mehr dazu im Ratgeber <Link to="/auto-verkaufen#nach-dem-verkauf">Auto privat verkaufen</Link>
      .
    </>
  ),
  buyer: (
    <>
      Mehr dazu im Ratgeber <Link to="/auto-ummelden">Auto ummelden</Link>.
    </>
  ),
};

/**
 * After the handover: what each side still does, ticked off here; each sees the other's ticks
 * on the steps it waits for.
 */
export function SaleChecklistSection({ sale }: { sale: PrivateSaleDetail }) {
  const save = useSavePrivateSaleChecklist(sale.id);
  // A box changes the moment it is clicked; once the sale shows the click, the sale counts.
  const [clicked, setClicked] = useState<Record<string, boolean>>({});
  // After an error the sale is read again: what it says then counts.
  const [failed, setFailed] = useState<unknown>(null);
  if (save.error !== failed) {
    setFailed(save.error);
    if (save.error) setClicked({});
  }
  const mine = sale.checklist[sale.you]?.values ?? {};
  const shown = Object.keys(clicked).filter((step) => clicked[step] === Boolean(mine[step]));
  if (shown.length > 0)
    setClicked(
      Object.fromEntries(Object.entries(clicked).filter(([step]) => !shown.includes(step))),
    );
  if (!sale.completedAt) return null;
  const other = otherSide(sale.you);
  const theirs = sale.checklist[other]?.values ?? {};
  const together = sale.counterpart === 'joined' || sale.access === 'guest';
  const steps = stepsOf(sale.you, sale);
  const theirSteps = stepsOf(other, sale).filter((step) =>
    sharedSteps(other, deregisteredIn(sale)).includes(step.key),
  );
  const error =
    save.error instanceof ApiRequestError
      ? save.error.message
      : save.error
        ? 'Das hat nicht geklappt. Bitte versuch es noch einmal.'
        : null;
  const failedStep = steps.find((step) => step.key === save.variables?.step);
  return (
    <section id="danach" className="sale-checklist" aria-labelledby="sale-checklist-title">
      <h2 id="sale-checklist-title">Nach der Übergabe</h2>
      <p>
        Hak ab, was erledigt ist.{' '}
        {together
          ? `Der ${SIDE_LABEL[other]} sieht deine Häkchen bei den Schritten, die ihn betreffen, du seine – bis wir den Kauf am ${formatDate(sale.deleteAt)} löschen.`
          : `Die Liste bleibt, bis wir den Kauf am ${formatDate(sale.deleteAt)} löschen.`}
      </p>
      {error && (
        <Alert
          tone="error"
          title={
            failedStep
              ? `„${failedStep.title}“ ist nicht gespeichert`
              : 'Das Häkchen ist nicht gespeichert'
          }
        >
          <p>{error}</p>
        </Alert>
      )}
      <fieldset className="sale-checklist__list">
        <legend>Für dich</legend>
        {steps.map((step) => (
          <div className="sale-checklist__step" key={step.key}>
            <label className="consent">
              <input
                type="checkbox"
                className="checkbox"
                checked={clicked[step.key] ?? Boolean(mine[step.key])}
                aria-describedby={`sale-step-${step.key}`}
                onChange={(event) => {
                  const done = event.target.checked;
                  setClicked({ ...clicked, [step.key]: done });
                  save.mutate({ step: step.key, done });
                }}
              />
              <span>
                <strong>{step.title}</strong>
                {mine[step.key] && (
                  <span className="muted"> – erledigt am {formatDate(mine[step.key]!)}</span>
                )}
              </span>
            </label>
            <p id={`sale-step-${step.key}`} className="sale-checklist__text">
              {step.text}
            </p>
          </div>
        ))}
        <p className="muted">{GUIDE[sale.you]}</p>
      </fieldset>
      {together && (
        <div className="sale-checklist__list">
          <h3>Beim {SIDE_LABEL[other]}</h3>
          <ul className="sale-checklist__theirs">
            {theirSteps.map((step) => (
              <li key={step.key}>
                {step.theirs ?? step.title}:{' '}
                {theirs[step.key] ? (
                  <strong>erledigt am {formatDate(theirs[step.key]!)}</strong>
                ) : (
                  <span className="muted">noch offen</span>
                )}
              </li>
            ))}
          </ul>
          {other === 'seller' && !theirs.app && (
            <p className="muted">
              Laut Vertrag (§ 6) löst der Verkäufer das Auto schon vor der Übergabe aus seinen
              Hersteller-Apps und Online-Diensten. Ist das noch offen, frag nach: Solange es dort
              verknüpft ist, kann er womöglich noch sehen, wo es steht.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
