import { otherSide, type PrivateSaleDetail, type SaleSide } from '@kaufcheck/shared';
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
  /** Only in the side's own list: nothing the other side waits for. */
  own?: boolean;
}

/**
 * Each side's steps after the handover, as the contract has it: for a car that was
 * deregistered there is nothing to tell the registration authority (§ 15 Abs. 6 FZV) and no
 * tax to end; the buyer registers it anew.
 */
function stepsOf(side: SaleSide, sale: PrivateSaleDetail): Step[] {
  const terms = sale.parts.seller?.values;
  const deregistered = terms?.registration === 'deregistered';
  const agreed = terms?.registration === 'registered';
  const by = agreed && terms?.reRegisterBy ? formatIsoDay(terms.reRegisterBy) : '';
  if (side === 'seller') {
    const registered = sale.checklist.buyer?.values.registration;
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
                  <Source href={FZV_15}>§ 15 Abs. 5 FZV</Source>).
                  {agreed &&
                    ` Laut Vertrag meldet der Käufer unverzüglich${by ? `, spätestens am ${by},` : ''} um und schickt dir eine Kopie der neuen Zulassungsbescheinigung Teil I.`}
                  {registered &&
                    ` Der Käufer hat am ${formatDate(registered)} abgehakt, dass er umgemeldet hat. Dann ist deine Meldung nicht mehr nötig – verlass dich aber erst darauf, wenn du die neue Zulassungsbescheinigung Teil I gesehen hast.`}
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
      ...(deregistered
        ? []
        : [
            {
              key: 'tax',
              title: 'Erstattung der Kfz-Steuer sicherstellen',
              own: true,
              text: (
                <>
                  Die Kfz-Steuer endet mit der Ummeldung auf den Käufer, nicht schon mit deiner
                  Meldung. Zu viel Gezahltes zahlt der Zoll zurück – automatisch, wenn du per
                  Lastschrift zahlst; sonst teilst du dem Hauptzollamt deine Bankverbindung mit (
                  <Source href={ZOLL_TAX}>Zoll</Source>).
                </>
              ),
            },
          ]),
      {
        key: 'app',
        title: 'Auto aus deinen Konten entfernen',
        theirs: 'Auto aus seinen Konten entfernen',
        text: (
          <>
            Nimm das Auto aus deinem Konto in der App des Herstellers und aus{' '}
            <Link to="/mein-auto">„Mein Auto“</Link>. Sind noch Handys gekoppelt oder Ziele im Navi
            gespeichert, bitte den Käufer, sie zu löschen.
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
          theirs: 'Auto auf sich zulassen',
          text: 'Das Auto ist abgemeldet: Du lässt es bei der Zulassungsbehörde deines Wohnorts auf dich zu. Für Fahrten bis dahin brauchst du ein Kurzzeitkennzeichen.',
        }
      : {
          key: 'registration',
          title: 'Auto auf dich ummelden',
          theirs: 'Auto auf sich ummelden',
          text: (
            <>
              Unverzüglich bei der Zulassungsbehörde deines Wohnorts (
              <Source href={FZV_15}>§ 15 Abs. 5 FZV</Source>)
              {by ? `, laut Vertrag spätestens am ${by}` : ''}; oft geht das auch online.{' '}
              {agreed
                ? 'Schick dem Verkäufer danach, wie im Vertrag vereinbart, eine Kopie der neuen Zulassungsbescheinigung Teil I.'
                : 'Sag dem Verkäufer danach Bescheid.'}{' '}
              Dein Häkchen hier sieht er auch.
            </>
          ),
        },
    {
      key: 'myCar',
      title: 'Auto in „Mein Auto“ eintragen (freiwillig)',
      own: true,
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

/** After the handover: what each side still does, ticked off here; both see the other's ticks. */
export function SaleChecklistSection({ sale }: { sale: PrivateSaleDetail }) {
  const save = useSavePrivateSaleChecklist(sale.id);
  // A box changes the moment it is clicked; once the sale shows the click, the sale counts.
  const [clicked, setClicked] = useState<Record<string, boolean>>({});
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
  const error =
    save.error instanceof ApiRequestError
      ? save.error.message
      : save.error
        ? 'Das hat nicht geklappt. Bitte versuch es noch einmal.'
        : null;
  return (
    <section id="danach" className="sale-checklist" aria-labelledby="sale-checklist-title">
      <h2 id="sale-checklist-title">Nach der Übergabe</h2>
      <p>
        Hak ab, was erledigt ist.{' '}
        {together
          ? `Der ${SIDE_LABEL[other]} sieht deine Häkchen, du seine – bis wir den Kauf am ${formatDate(sale.deleteAt)} löschen.`
          : `Die Liste bleibt, bis wir den Kauf am ${formatDate(sale.deleteAt)} löschen.`}
      </p>
      {error && (
        <Alert tone="error" title="Das Häkchen ist nicht gespeichert">
          <p>{error}</p>
        </Alert>
      )}
      <fieldset className="sale-checklist__list">
        <legend>Für dich</legend>
        {stepsOf(sale.you, sale).map((step) => (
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
            {stepsOf(other, sale)
              .filter((step) => !step.own)
              .map((step) => (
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
        </div>
      )}
    </section>
  );
}
