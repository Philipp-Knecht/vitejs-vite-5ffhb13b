import {
  batteryModel,
  batteryModelsByMake,
  batterySellerQuestions,
  GENERAL_WARRANTY,
  parseYearMonth,
  RENTED_BATTERY,
  sohVerdict,
  toYearMonth,
  WARRANTY_CONDITIONS,
  WARRANTY_TRANSFER,
  warrantiesNewestFirst,
  warrantyState,
  type BatterySource,
  type BatteryWarranty,
  type WarrantyState,
  type YearMonth,
} from '@kaufcheck/catalog/battery';
import { Copy } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { SelectField, TextField } from '../../components/ui/Field';
import { useToast } from '../../components/ui/toast-context';
import { track } from '../../lib/analytics';
import { copyText } from '../../lib/clipboard';
import { cn, formatNumber } from '../../lib/format';
import { toDecimal, toNumber } from '../tax/numbers';

const GROUPS = batteryModelsByMake();
/** The choice for a model we have no statement on. */
const OTHER = 'anderes';

const month = ({ year, month: m }: YearMonth) => `${String(m).padStart(2, '0')}/${year}`;
const asOfMonth = (asOf: string) => `${asOf.slice(5, 7)}/${asOf.slice(0, 4)}`;
const km = (value: number) => `${formatNumber(value)} km`;

/** A source on another website, named by its publisher, opened in a new tab. */
function SourceLink({ source }: { source: BatterySource }) {
  return (
    <a href={source.url} target="_blank" rel="noopener noreferrer" title={source.label}>
      {source.label.split(':')[0]}
      <span className="visually-hidden"> (öffnet in neuem Tab)</span>
    </a>
  );
}

function terms(warranty: BatteryWarranty): string {
  const limit =
    warranty.minCapacity !== null
      ? `, mindestens ${warranty.minCapacity} % nutzbare Kapazität`
      : warranty.minCapacityNote
        ? `, Grenze: ${warranty.minCapacityNote}`
        : '';
  return `${warranty.years} Jahre oder ${km(warranty.km)}${limit}`;
}

function stateText(state: WarrantyState): string {
  switch (state.kind) {
    case 'not-applicable':
      return `Gilt nur für Autos mit Erstzulassung ab ${month(state.from)}.`;
    case 'expired':
      return state.reason === 'km'
        ? 'Nach dieser Angabe wäre die Kilometergrenze erreicht.'
        : `Nach dieser Angabe wäre sie, ab der Erstzulassung gerechnet, seit ${month(state.until)} abgelaufen.`;
    case 'running':
      return `Nach dieser Angabe liefe sie, ab der Erstzulassung gerechnet, bis ${month(state.until)}${
        state.kmLeft === null ? '.' : ` – noch ${km(state.kmLeft)} bis zur Kilometergrenze.`
      }`;
  }
}

function WarrantyItem({
  warranty,
  state,
}: {
  warranty: BatteryWarranty;
  state: WarrantyState | null;
}) {
  return (
    <li className="battery-warranty">
      <p className="battery-warranty__terms">
        <strong>{terms(warranty)}</strong>
        {warranty.scope && ` (${warranty.scope})`}
      </p>
      <p className="battery-warranty__meta">
        {warranty.variant && <>{warranty.variant} · </>}
        {warranty.asOfNote ?? `Stand ${asOfMonth(warranty.asOf)}`} ·{' '}
        <SourceLink source={warranty.source} />
        {warranty.fromWebsite && ' · laut ADAC von der Website des Herstellers'}
      </p>
      {warranty.exclusions && (
        <p className="battery-warranty__meta">
          Mögliche Ausschlüsse laut Quelle: {warranty.exclusions}
        </p>
      )}
      {state && (
        <p className={cn('battery-state', `battery-state--${state.kind}`)}>{stateText(state)}</p>
      )}
    </li>
  );
}

interface Statement {
  warranty: BatteryWarranty;
  state: WarrantyState | null;
}

interface Limits {
  lowest: number;
  highest: number;
}

/**
 * The guaranteed minimums of the statements that may still apply: running ones,
 * or, without a first registration, those whose kilometres are not used up.
 */
function warrantyLimits(statements: readonly Statement[], mileage: number | null): Limits | null {
  const limits = statements
    .filter(({ warranty, state }) =>
      state === null ? mileage === null || mileage < warranty.km : state.kind === 'running',
    )
    .map(({ warranty }) => warranty.minCapacity)
    .filter((value): value is number => value !== null);
  return limits.length > 0 ? { lowest: Math.min(...limits), highest: Math.max(...limits) } : null;
}

function LimitWarning({ health, limits }: { health: number; limits: Limits | null }) {
  if (limits === null || health >= limits.highest) return null;
  return (
    <p className="battery-state battery-state--expired">
      {limits.lowest === limits.highest
        ? `${formatNumber(health)} % liegt unter der Garantiegrenze von ${limits.highest} %.`
        : `${formatNumber(health)} % liegt unter mindestens einer der Garantiegrenzen oben (${limits.lowest} bis ${limits.highest} %).`}{' '}
      Gilt die Garantie für dieses Auto noch, kann das ein Garantiefall sein – lass den Akku vor dem
      Kauf prüfen.
    </p>
  );
}

function HealthVerdict({ mileage, health }: { mileage: number; health: number }) {
  const verdict = sohVerdict(mileage, health);
  const value = `${formatNumber(health)} %`;
  return (
    <>
      {verdict.kind === 'above' && (
        <p className="battery-state battery-state--running">
          {value} liegt auf oder über dem Richtwert des ADAC für {km(verdict.point.km)} (
          {verdict.point.soh} %).
        </p>
      )}
      {verdict.kind === 'between' && (
        <p className="battery-state">
          {value} liegt zwischen den Richtwerten des ADAC für {km(verdict.lower.km)} (
          {verdict.lower.soh} %) und {km(verdict.upper.km)} ({verdict.upper.soh} %).
        </p>
      )}
      {verdict.kind === 'below' && (
        <p className="battery-state battery-state--expired">
          {value} liegt unter dem Richtwert des ADAC für {km(verdict.point.km)} ({verdict.point.soh}{' '}
          %). Frag nach dem Grund und lass den Akku testen.
        </p>
      )}
    </>
  );
}

/**
 * The battery guide: warranty of the manufacturer with sources, a stated state
 * of health against the ADAC's guide values, and the questions for the seller.
 * Everything is worked out in the browser; nothing is sent.
 */
export function BatteryGuide() {
  const toast = useToast();
  const [modelId, setModelId] = useState('');
  const [registration, setRegistration] = useState('');
  // The date is checked once the field is left, not while it is typed.
  const [registrationLeft, setRegistrationLeft] = useState(false);
  const [mileageText, setMileageText] = useState('');
  const [healthText, setHealthText] = useState('');
  const counted = useRef(false);

  const model = batteryModel(modelId);
  const other = modelId === OTHER;
  const today = toYearMonth(new Date());
  const parsedRegistration = parseYearMonth(registration);
  const futureRegistration =
    parsedRegistration !== null &&
    parsedRegistration.year * 12 + parsedRegistration.month > today.year * 12 + today.month;
  const firstRegistration = futureRegistration ? null : parsedRegistration;
  const mileage = toNumber(mileageText);
  // „87 %“ is fine too.
  const parsedHealth = toDecimal(healthText.replace(/\s*%\s*$/, ''));
  const health =
    parsedHealth !== null && parsedHealth >= 1 && parsedHealth <= 100 ? parsedHealth : null;

  const choose = (id: string) => {
    setModelId(id);
    if (id && !counted.current) {
      counted.current = true;
      track('battery_guide_used');
    }
  };

  const statements: Statement[] = model
    ? warrantiesNewestFirst(model).map((warranty) => ({
        warranty,
        state: firstRegistration
          ? warrantyState(warranty, firstRegistration, mileage, today)
          : null,
      }))
    : [];
  // A model whose statements are all for other registrations gets the general hint too.
  const noneApplies =
    statements.length > 0 && statements.every(({ state }) => state?.kind === 'not-applicable');
  const makeName = GROUPS.find((group) => group.makeId === model?.makeId)?.makeName ?? '';
  const questions = batterySellerQuestions(firstRegistration);
  const mayBeRented =
    firstRegistration === null || firstRegistration.year <= RENTED_BATTERY.untilYear;

  const copyQuestions = async () => {
    const ok = await copyText(questions.map((text, index) => `${index + 1}. ${text}`).join('\n'));
    toast.show(ok ? 'Fragen kopiert' : 'Kopieren nicht möglich');
    if (ok) track('seller_questions_copied', { count: questions.length, placement: 'battery' });
  };

  return (
    <section className="battery-guide" aria-labelledby="akku-lotse">
      <h2 id="akku-lotse">Akku-Lotse</h2>
      <p>
        Wähl das Modell. Mit Erstzulassung, Kilometerstand und dem genannten Akkuzustand ordnet der
        Akku-Lotse ein, ob die Garantie auf den Akku noch läuft und wie der Wert zu den Richtwerten
        passt. Gerechnet wird nur in deinem Browser.
      </p>
      <div className="battery-guide__form">
        <SelectField
          label="Modell"
          value={modelId}
          onChange={(event) => choose(event.target.value)}
        >
          <option value="">Bitte wählen</option>
          {GROUPS.map((group) => (
            <optgroup key={group.makeId} label={group.makeName}>
              {group.models.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {group.makeName} {entry.name}
                </option>
              ))}
            </optgroup>
          ))}
          <option value={OTHER}>Anderes Modell</option>
        </SelectField>
        {/* No numeric keypad: on iPhones it has no slash. */}
        <TextField
          label="Erstzulassung"
          hint="Monat/Jahr, etwa 05/2021"
          autoComplete="off"
          value={registration}
          onChange={(event) => {
            setRegistration(event.target.value);
            setRegistrationLeft(false);
          }}
          onBlur={() => setRegistrationLeft(true)}
          error={
            !registrationLeft || !registration.trim()
              ? null
              : futureRegistration
                ? 'Die Erstzulassung kann nicht in der Zukunft liegen.'
                : !firstRegistration
                  ? 'Bitte als Monat/Jahr eingeben, etwa 05/2021.'
                  : null
          }
        />
        <TextField
          label="Kilometerstand"
          inputMode="numeric"
          autoComplete="off"
          value={mileageText}
          onChange={(event) => setMileageText(event.target.value)}
          error={
            mileageText.trim() && mileage === null ? 'Bitte eine Zahl eingeben, etwa 45.000.' : null
          }
        />
        <TextField
          label="Akkuzustand (SoH) in %"
          hint="Aus dem Batteriezertifikat oder vom Verkäufer"
          inputMode="decimal"
          autoComplete="off"
          value={healthText}
          onChange={(event) => setHealthText(event.target.value)}
          error={
            healthText.trim() && health === null
              ? 'Bitte einen Wert zwischen 1 und 100 eingeben.'
              : null
          }
        />
      </div>

      {(model || other) && (
        <div className="battery-guide__result">
          <h3>Garantie auf den Akku{model && `: ${makeName} ${model.name}`}</h3>
          {statements.length > 0 ? (
            <>
              <p>
                Welche Angabe für das Auto gilt, hängt davon ab, wann es neu verkauft wurde.
                Verbindlich sind seine Garantiebedingungen, auch für den Beginn der Garantie – frag
                danach.
              </p>
              <ul className="battery-warranties">
                {statements.map(({ warranty, state }, index) => (
                  <WarrantyItem key={index} warranty={warranty} state={state} />
                ))}
              </ul>
              {noneApplies && (
                <p>
                  Für dieses Auto gilt keine der Angaben oben. {GENERAL_WARRANTY.text} (
                  <SourceLink source={GENERAL_WARRANTY.source} />)
                </p>
              )}
            </>
          ) : (
            <p>
              {model
                ? 'Zu diesem Modell haben wir keine Angaben mit Quelle.'
                : 'Zu anderen Modellen haben wir keine Angaben mit Quelle.'}{' '}
              {GENERAL_WARRANTY.text} (<SourceLink source={GENERAL_WARRANTY.source} />) Frag nach
              den Garantiebedingungen des Autos.
            </p>
          )}
          <p>
            {WARRANTY_CONDITIONS.text} (<SourceLink source={WARRANTY_CONDITIONS.source} />)
          </p>
          <p>
            {WARRANTY_TRANSFER.text} (<SourceLink source={WARRANTY_TRANSFER.source} />)
          </p>
          {model?.notes.map((note) => (
            <p key={note.text}>
              {note.text} (<SourceLink source={note.source} />)
            </p>
          ))}
          {mayBeRented && (
            <p>
              {RENTED_BATTERY.text} (<SourceLink source={RENTED_BATTERY.source} />)
            </p>
          )}

          <h3>Akkuzustand einordnen</h3>
          {health === null ? (
            <p className="muted">
              Trag den Akkuzustand aus dem Batteriezertifikat oder vom Verkäufer ein, dann ordnen
              wir ihn ein.
            </p>
          ) : (
            <>
              {mileage === null ? (
                <p className="muted">
                  Trag noch den Kilometerstand ein, dann vergleichen wir mit den Richtwerten.
                </p>
              ) : (
                <HealthVerdict mileage={mileage} health={health} />
              )}
              <LimitWarning health={health} limits={warrantyLimits(statements, mileage)} />
            </>
          )}

          <h3>Fragen an den Verkäufer</h3>
          <ol className="battery-questions">
            {questions.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ol>
          <Button variant="secondary" icon={<Copy size={16} aria-hidden />} onClick={copyQuestions}>
            Fragen kopieren
          </Button>
          <p className="battery-guide__note">
            Den Akku messen kann der Akku-Lotse nicht, und er ersetzt kein Batteriezertifikat.
          </p>
        </div>
      )}
    </section>
  );
}
